import { Hono } from "hono";
import { and, desc, eq, gt, lt, or, sql } from "drizzle-orm";
import {
  createDb, users, follows, blocks,
  userKeys, conversations, dmMessages,
} from "@vb/db";
import { KeyBundleUpload, MessageSend, MessagesRead } from "@vb/schema";
import type { AppContext } from "../env";
import { requireAuth } from "../auth";
import { conversationId, id, now, signWsToken } from "../util";
import { notifyUser } from "../notify";

const r = new Hono<AppContext>();

// Gate: sender → recipient is allowed iff recipient follows sender AND no block in either direction.
async function canDM(db: ReturnType<typeof createDb>, senderId: string, recipientId: string): Promise<boolean> {
  if (senderId === recipientId) return false;
  const blk = await db.select().from(blocks).where(
    or(
      and(eq(blocks.blockerId, senderId), eq(blocks.blockeeId, recipientId)),
      and(eq(blocks.blockerId, recipientId), eq(blocks.blockeeId, senderId)),
    )
  ).get();
  if (blk) return false;
  const f = await db.select().from(follows).where(
    and(eq(follows.followerId, recipientId), eq(follows.followeeId, senderId))
  ).get();
  return !!f;
}

// ----- key bundle -----

r.post("/dm/keys", requireAuth, async (c) => {
  const parsed = KeyBundleUpload.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "invalid" }, 400);
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;
  const existing = await db.select().from(userKeys).where(eq(userKeys.userId, me)).get();
  if (existing) return c.json({ error: "key bundle already exists" }, 409);
  await db.insert(userKeys).values({
    userId: me,
    publicKey: parsed.data.publicKey,
    wrappedPrivKey: parsed.data.wrappedPrivKey,
    kdfSalt: parsed.data.kdfSalt,
    kdfParams: parsed.data.kdfParams,
    createdAt: now(),
  });
  return c.json({ ok: true });
});

r.get("/dm/keys/me", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const k = await db.select().from(userKeys).where(eq(userKeys.userId, c.get("userId")!)).get();
  if (!k) return c.json({ error: "no key bundle" }, 404);
  return c.json({
    publicKey: k.publicKey,
    wrappedPrivKey: k.wrappedPrivKey,
    kdfSalt: k.kdfSalt,
    kdfParams: k.kdfParams,
  });
});

r.get("/dm/keys/:handle", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const peer = await db.select().from(users).where(eq(users.handle, c.req.param("handle"))).get();
  if (!peer) return c.json({ error: "not found" }, 404);
  const k = await db.select().from(userKeys).where(eq(userKeys.userId, peer.id)).get();
  if (!k) return c.json({ error: "peer has no key" }, 404);
  return c.json({ userId: peer.id, handle: peer.handle, publicKey: k.publicKey });
});

// ----- conversations -----

r.get("/dm/unread-count", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;
  const row = await db.select({ n: sql<number>`count(*)` })
    .from(dmMessages)
    .innerJoin(conversations, eq(conversations.id, dmMessages.conversationId))
    .where(and(
      or(eq(conversations.userAId, me), eq(conversations.userBId, me)),
      sql`${dmMessages.senderId} != ${me}`,
      sql`${dmMessages.readAt} IS NULL`,
    )).get();
  return c.json({ count: Number(row?.n ?? 0) });
});

r.get("/dm", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;
  const rows = await db.select().from(conversations)
    .where(or(eq(conversations.userAId, me), eq(conversations.userBId, me)))
    .orderBy(desc(conversations.lastMessageAt))
    .all();

  const items = await Promise.all(rows.map(async (conv) => {
    const peerId = conv.userAId === me ? conv.userBId : conv.userAId;
    const peer = await db.select({
      id: users.id, handle: users.handle, displayName: users.displayName, avatarKey: users.avatarKey,
    }).from(users).where(eq(users.id, peerId)).get();
    const peerKey = await db.select({ pk: userKeys.publicKey }).from(userKeys).where(eq(userKeys.userId, peerId)).get();
    const last = await db.select().from(dmMessages)
      .where(eq(dmMessages.conversationId, conv.id))
      .orderBy(desc(dmMessages.createdAt)).limit(1).get();
    const unreadRow = await db.select({ n: sql<number>`count(*)` }).from(dmMessages)
      .where(and(
        eq(dmMessages.conversationId, conv.id),
        sql`sender_id != ${me}`,
        sql`read_at IS NULL`,
      )).get();
    return {
      id: conv.id,
      peer: peer ? {
        id: peer.id,
        handle: peer.handle,
        displayName: peer.displayName,
        avatarUrl: peer.avatarKey ? `${c.env.MEDIA_PUBLIC_BASE}/${peer.avatarKey}` : null,
        publicKey: peerKey?.pk ?? null,
      } : null,
      lastMessage: last ?? null,
      unreadCount: Number(unreadRow?.n ?? 0),
    };
  }));
  return c.json({ items });
});

r.get("/dm/:handle", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;
  const peer = await db.select().from(users).where(eq(users.handle, c.req.param("handle"))).get();
  if (!peer) return c.json({ error: "not found" }, 404);
  const { id: convId } = conversationId(me, peer.id);

  const cursor = c.req.query("cursor");
  const before = cursor ? Number(cursor) : null;
  const where = before !== null
    ? and(eq(dmMessages.conversationId, convId), lt(dmMessages.createdAt, before))
    : eq(dmMessages.conversationId, convId);
  const rows = await db.select().from(dmMessages)
    .where(where).orderBy(desc(dmMessages.createdAt)).limit(51).all();
  const page = rows.slice(0, 50);
  const nextCursor = rows.length > 50 ? String(page[page.length - 1]!.createdAt) : null;

  const peerKey = await db.select({ pk: userKeys.publicKey }).from(userKeys).where(eq(userKeys.userId, peer.id)).get();

  return c.json({
    conversationId: convId,
    peer: {
      id: peer.id,
      handle: peer.handle,
      displayName: peer.displayName,
      avatarUrl: peer.avatarKey ? `${c.env.MEDIA_PUBLIC_BASE}/${peer.avatarKey}` : null,
      publicKey: peerKey?.pk ?? null,
    },
    items: page.reverse(),
    cursor: nextCursor,
  });
});

r.post("/dm/:handle", requireAuth, async (c) => {
  const parsed = MessageSend.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "invalid" }, 400);
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;
  const peer = await db.select().from(users).where(eq(users.handle, c.req.param("handle"))).get();
  if (!peer) return c.json({ error: "not found" }, 404);
  if (!(await canDM(db, me, peer.id))) return c.json({ error: "forbidden" }, 403);

  const { id: convId, userAId, userBId } = conversationId(me, peer.id);
  const ts = now();
  const existing = await db.select().from(conversations).where(eq(conversations.id, convId)).get();
  if (!existing) {
    await db.insert(conversations).values({
      id: convId, userAId, userBId, lastMessageAt: ts, createdAt: ts,
    });
  } else {
    await db.update(conversations).set({ lastMessageAt: ts }).where(eq(conversations.id, convId));
  }

  const msgId = id("m");
  await db.insert(dmMessages).values({
    id: msgId,
    conversationId: convId,
    senderId: me,
    ciphertext: parsed.data.ciphertext,
    ciphertextSelf: parsed.data.ciphertextSelf ?? null,
    createdAt: ts,
    readAt: null,
  });

  const message = {
    id: msgId,
    conversationId: convId,
    senderId: me,
    ciphertext: parsed.data.ciphertext,
    ciphertextSelf: parsed.data.ciphertextSelf ?? null,
    createdAt: ts,
    readAt: null,
  };

  // Fan out via DO
  try {
    const stub = c.env.CONVERSATION.get(c.env.CONVERSATION.idFromName(convId));
    await stub.fetch("https://do/broadcast", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ type: "message", message }),
    });
  } catch (e) {
    console.error("DO broadcast failed", e);
  }

  // Push real-time event to recipient (badge bump etc.)
  await notifyUser(c.env, peer.id, { type: "dm", from: me });

  return c.json({ message });
});

r.post("/dm/:handle/read", requireAuth, async (c) => {
  const parsed = MessagesRead.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "invalid" }, 400);
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;
  const peer = await db.select().from(users).where(eq(users.handle, c.req.param("handle"))).get();
  if (!peer) return c.json({ error: "not found" }, 404);
  const { id: convId } = conversationId(me, peer.id);
  await db.update(dmMessages)
    .set({ readAt: now() })
    .where(and(
      eq(dmMessages.conversationId, convId),
      sql`sender_id != ${me}`,
      sql`read_at IS NULL`,
      sql`created_at <= ${parsed.data.upTo}`,
    ));
  return c.json({ ok: true });
});

// Issue short-lived signed token; client uses it as `?t=` on WS upgrade.
r.get("/dm/:handle/ws-token", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;
  const peer = await db.select().from(users).where(eq(users.handle, c.req.param("handle"))).get();
  if (!peer) return c.json({ error: "not found" }, 404);
  const { id: convId } = conversationId(me, peer.id);
  const t = await signWsToken(c.env.SESSION_SECRET, me, convId);
  return c.json({ token: t, conversationId: convId });
});

// WS upgrade endpoint — auth via signed token, then forward to DO.
r.get("/dm/:handle/ws", async (c) => {
  if (c.req.header("upgrade") !== "websocket") return c.json({ error: "expected websocket" }, 426);
  const t = c.req.query("t");
  if (!t) return c.json({ error: "missing token" }, 401);
  const { verifyWsToken } = await import("../util");
  const v = await verifyWsToken(c.env.SESSION_SECRET, t);
  if (!v) return c.json({ error: "invalid token" }, 401);

  const db = createDb(c.env.DB);
  const peer = await db.select().from(users).where(eq(users.handle, c.req.param("handle"))).get();
  if (!peer) return c.json({ error: "not found" }, 404);
  const { id: convId } = conversationId(v.userId, peer.id);
  if (convId !== v.conversationId) return c.json({ error: "token mismatch" }, 401);

  const stub = c.env.CONVERSATION.get(c.env.CONVERSATION.idFromName(convId));
  return stub.fetch(c.req.raw);
});

export default r;
