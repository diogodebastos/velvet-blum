import { Hono } from "hono";
import { and, desc, eq, gt, isNull, lt, ne, or, sql } from "drizzle-orm";
import {
  createDb, users, follows, blocks,
  userKeys, conversations, conversationMembers, dmMessages, dmEnvelopes,
} from "@vb/db";
import {
  KeyBundleUpload, MessageSendV2, MessagesRead, GroupCreate, MemberAdd, GroupRename,
} from "@vb/schema";
import type { AppContext } from "../env";
import { requireAuth } from "../auth";
import { conversationId, id, now, signWsToken } from "../util";
import { notifyUser } from "../notify";

const r = new Hono<AppContext>();

// Sender → recipient is allowed iff recipient follows sender AND no block in either direction.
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

async function activeMemberIds(db: ReturnType<typeof createDb>, convId: string): Promise<string[]> {
  const rows = await db.select({ userId: conversationMembers.userId })
    .from(conversationMembers)
    .where(and(eq(conversationMembers.conversationId, convId), isNull(conversationMembers.leftAt)))
    .all();
  return rows.map((x) => x.userId);
}

async function getMembership(db: ReturnType<typeof createDb>, convId: string, userId: string) {
  return db.select().from(conversationMembers)
    .where(and(eq(conversationMembers.conversationId, convId), eq(conversationMembers.userId, userId)))
    .get();
}

async function loadMembers(
  db: ReturnType<typeof createDb>,
  convId: string,
  mediaBase: string,
) {
  const rows = await db.select({
    id: users.id,
    handle: users.handle,
    displayName: users.displayName,
    avatarKey: users.avatarKey,
    publicKey: userKeys.publicKey,
    joinedAt: conversationMembers.joinedAt,
    leftAt: conversationMembers.leftAt,
  })
    .from(conversationMembers)
    .innerJoin(users, eq(users.id, conversationMembers.userId))
    .leftJoin(userKeys, eq(userKeys.userId, conversationMembers.userId))
    .where(eq(conversationMembers.conversationId, convId))
    .all();
  return rows.map((m) => ({
    id: m.id,
    handle: m.handle,
    displayName: m.displayName,
    avatarUrl: m.avatarKey ? `${mediaBase}/${m.avatarKey}` : null,
    publicKey: m.publicKey ?? null,
    left: m.leftAt !== null,
    joinedAt: m.joinedAt,
  }));
}

async function broadcast(env: AppContext["Bindings"], convId: string, payload: unknown) {
  try {
    const stub = env.CONVERSATION.get(env.CONVERSATION.idFromName(convId));
    await stub.fetch("https://do/broadcast", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch (e) {
    console.error("DO broadcast failed", e);
  }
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

// ----- direct-conversation lookup (handle → conversation id) -----

r.get("/dm/direct/:handle", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;
  const peer = await db.select().from(users).where(eq(users.handle, c.req.param("handle"))).get();
  if (!peer) return c.json({ error: "not found" }, 404);
  const { id: convId, userAId, userBId } = conversationId(me, peer.id);
  const ts = now();
  const existing = await db.select().from(conversations).where(eq(conversations.id, convId)).get();
  if (!existing) {
    if (!(await canDM(db, me, peer.id))) return c.json({ error: "forbidden" }, 403);
    await db.insert(conversations).values({
      id: convId, kind: "direct", title: null, creatorId: me,
      userAId, userBId, lastMessageAt: null, createdAt: ts,
    });
    await db.insert(conversationMembers).values([
      { conversationId: convId, userId: userAId, joinedAt: ts, leftAt: null, lastReadAt: 0 },
      { conversationId: convId, userId: userBId, joinedAt: ts, leftAt: null, lastReadAt: 0 },
    ]);
  }
  return c.json({ conversationId: convId });
});

// ----- unread count (across all conversations) -----

r.get("/dm/unread-count", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;
  const myMemberships = await db.select({
    conversationId: conversationMembers.conversationId,
    lastReadAt: conversationMembers.lastReadAt,
  }).from(conversationMembers)
    .where(and(eq(conversationMembers.userId, me), isNull(conversationMembers.leftAt)))
    .all();
  let count = 0;
  for (const mm of myMemberships) {
    const row = await db.select({ n: sql<number>`count(*)` })
      .from(dmMessages)
      .where(and(
        eq(dmMessages.conversationId, mm.conversationId),
        ne(dmMessages.senderId, me),
        gt(dmMessages.createdAt, mm.lastReadAt),
      )).get();
    count += Number(row?.n ?? 0);
  }
  return c.json({ count });
});

// ----- list conversations -----

r.get("/dm/conversations", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;

  const myMemberships = await db.select({
    conversationId: conversationMembers.conversationId,
    lastReadAt: conversationMembers.lastReadAt,
  }).from(conversationMembers)
    .where(and(eq(conversationMembers.userId, me), isNull(conversationMembers.leftAt)))
    .all();

  const items = await Promise.all(myMemberships.map(async (mm) => {
    const conv = await db.select().from(conversations).where(eq(conversations.id, mm.conversationId)).get();
    if (!conv) return null;
    const members = await loadMembers(db, conv.id, c.env.MEDIA_PUBLIC_BASE);

    const lastMsg = await db.select({
      id: dmMessages.id,
      conversationId: dmMessages.conversationId,
      senderId: dmMessages.senderId,
      createdAt: dmMessages.createdAt,
      ciphertext: dmEnvelopes.ciphertext,
    })
      .from(dmMessages)
      .leftJoin(dmEnvelopes, and(eq(dmEnvelopes.messageId, dmMessages.id), eq(dmEnvelopes.recipientId, me)))
      .where(eq(dmMessages.conversationId, conv.id))
      .orderBy(desc(dmMessages.createdAt))
      .limit(1)
      .get();

    const unreadRow = await db.select({ n: sql<number>`count(*)` })
      .from(dmMessages)
      .where(and(
        eq(dmMessages.conversationId, conv.id),
        ne(dmMessages.senderId, me),
        gt(dmMessages.createdAt, mm.lastReadAt),
      )).get();

    return {
      id: conv.id,
      kind: conv.kind,
      title: conv.title,
      members,
      lastMessage: lastMsg ? {
        id: lastMsg.id,
        conversationId: lastMsg.conversationId,
        senderId: lastMsg.senderId,
        createdAt: lastMsg.createdAt,
        ciphertext: lastMsg.ciphertext ?? null,
      } : null,
      unreadCount: Number(unreadRow?.n ?? 0),
      lastMessageAt: conv.lastMessageAt,
    };
  }));

  const filtered = items.filter((x): x is NonNullable<typeof x> => x !== null);
  filtered.sort((a, b) => (b.lastMessageAt ?? 0) - (a.lastMessageAt ?? 0));
  return c.json({ items: filtered });
});

// ----- create group -----

r.post("/dm/conversations", requireAuth, async (c) => {
  const parsed = GroupCreate.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "invalid" }, 400);
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;

  const handles = Array.from(new Set(parsed.data.memberHandles));
  const memberRows = await Promise.all(handles.map((h) =>
    db.select().from(users).where(eq(users.handle, h)).get()
  ));
  if (memberRows.some((u) => !u)) return c.json({ error: "unknown member" }, 400);
  const memberIds = (memberRows as NonNullable<typeof memberRows[0]>[]).map((u) => u.id);
  if (memberIds.includes(me)) return c.json({ error: "cannot include self" }, 400);

  for (const uid of memberIds) {
    if (!(await canDM(db, me, uid))) return c.json({ error: "forbidden", userId: uid }, 403);
  }

  // Every member (incl. creator) must have a key bundle.
  const allIds = [me, ...memberIds];
  const keyRows = await Promise.all(allIds.map((uid) =>
    db.select({ uid: userKeys.userId }).from(userKeys).where(eq(userKeys.userId, uid)).get()
  ));
  const missing = allIds.filter((_, i) => !keyRows[i]);
  if (missing.length) return c.json({ error: "missing keys", userIds: missing }, 400);

  const convId = id("g");
  const ts = now();
  await db.insert(conversations).values({
    id: convId,
    kind: "group",
    title: parsed.data.title ?? null,
    creatorId: me,
    // userAId/userBId are NOT NULL legacy columns; satisfy with self-self for groups.
    userAId: me,
    userBId: me,
    lastMessageAt: null,
    createdAt: ts,
  });
  await db.insert(conversationMembers).values(
    allIds.map((uid) => ({
      conversationId: convId, userId: uid, joinedAt: ts, leftAt: null, lastReadAt: 0,
    }))
  );

  const members = await loadMembers(db, convId, c.env.MEDIA_PUBLIC_BASE);
  return c.json({
    conversation: {
      id: convId, kind: "group" as const, title: parsed.data.title ?? null,
      members, lastMessage: null, unreadCount: 0, lastMessageAt: null,
    },
  });
});

// ----- thread -----

r.get("/dm/conversations/:id", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;
  const convId = c.req.param("id");

  const conv = await db.select().from(conversations).where(eq(conversations.id, convId)).get();
  if (!conv) return c.json({ error: "not found" }, 404);

  const mm = await getMembership(db, convId, me);
  if (!mm) return c.json({ error: "forbidden" }, 403);

  const members = await loadMembers(db, convId, c.env.MEDIA_PUBLIC_BASE);

  const cursor = c.req.query("cursor");
  const before = cursor ? Number(cursor) : null;
  const upperBound = mm.leftAt ?? Number.MAX_SAFE_INTEGER;

  const baseWhere = and(
    eq(dmMessages.conversationId, convId),
    sql`${dmMessages.createdAt} <= ${upperBound}`,
  );
  const where = before !== null ? and(baseWhere, lt(dmMessages.createdAt, before)) : baseWhere;

  const rows = await db.select({
    id: dmMessages.id,
    conversationId: dmMessages.conversationId,
    senderId: dmMessages.senderId,
    createdAt: dmMessages.createdAt,
    ciphertext: dmEnvelopes.ciphertext,
  })
    .from(dmMessages)
    .leftJoin(dmEnvelopes, and(eq(dmEnvelopes.messageId, dmMessages.id), eq(dmEnvelopes.recipientId, me)))
    .where(where)
    .orderBy(desc(dmMessages.createdAt))
    .limit(51)
    .all();

  const page = rows.slice(0, 50).map((m) => ({
    id: m.id,
    conversationId: m.conversationId,
    senderId: m.senderId,
    createdAt: m.createdAt,
    ciphertext: m.ciphertext ?? null,
  }));
  const nextCursor = rows.length > 50 ? String(page[page.length - 1]!.createdAt) : null;

  return c.json({
    conversation: {
      id: conv.id, kind: conv.kind, title: conv.title,
      lastMessageAt: conv.lastMessageAt,
    },
    members,
    items: page.reverse(),
    cursor: nextCursor,
    myLastReadAt: mm.lastReadAt,
  });
});

// ----- send message -----

r.post("/dm/conversations/:id/messages", requireAuth, async (c) => {
  const parsed = MessageSendV2.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "invalid" }, 400);
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;
  const convId = c.req.param("id");

  const mm = await getMembership(db, convId, me);
  if (!mm || mm.leftAt !== null) return c.json({ error: "forbidden" }, 403);

  const activeIds = await activeMemberIds(db, convId);
  const sentIds = Object.keys(parsed.data.envelopes);
  const a = new Set(activeIds);
  const b = new Set(sentIds);
  const sameSet = a.size === b.size && [...a].every((x) => b.has(x));
  if (!sameSet) {
    return c.json({ error: "member set mismatch", activeMembers: activeIds }, 409);
  }

  const ts = now();
  const msgId = id("m");
  await db.insert(dmMessages).values({
    id: msgId,
    conversationId: convId,
    senderId: me,
    ciphertext: "", // legacy column; envelopes table is source of truth
    ciphertextSelf: null,
    createdAt: ts,
    readAt: null,
  });
  await db.insert(dmEnvelopes).values(
    sentIds.map((uid) => ({
      messageId: msgId,
      recipientId: uid,
      ciphertext: parsed.data.envelopes[uid]!,
    }))
  );
  await db.update(conversations).set({ lastMessageAt: ts }).where(eq(conversations.id, convId));

  const message = {
    id: msgId, conversationId: convId, senderId: me, createdAt: ts,
  };
  // Broadcast carries the full envelopes map; clients pick their own.
  await broadcast(c.env, convId, {
    type: "message",
    message,
    envelopes: parsed.data.envelopes,
  });

  // User-level notify so other tabs/devices refresh their conversation list.
  for (const uid of sentIds) {
    if (uid === me) continue;
    void notifyUser(c.env, uid, { type: "dm", from: me });
  }

  return c.json({
    message: { ...message, ciphertext: parsed.data.envelopes[me] ?? null },
  });
});

// ----- add member -----

r.post("/dm/conversations/:id/members", requireAuth, async (c) => {
  const parsed = MemberAdd.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "invalid" }, 400);
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;
  const convId = c.req.param("id");

  const mm = await getMembership(db, convId, me);
  if (!mm || mm.leftAt !== null) return c.json({ error: "forbidden" }, 403);

  const conv = await db.select().from(conversations).where(eq(conversations.id, convId)).get();
  if (!conv) return c.json({ error: "not found" }, 404);
  if (conv.kind !== "group") return c.json({ error: "not a group" }, 400);

  const newUser = await db.select().from(users).where(eq(users.handle, parsed.data.handle)).get();
  if (!newUser) return c.json({ error: "unknown user" }, 400);

  const newKey = await db.select().from(userKeys).where(eq(userKeys.userId, newUser.id)).get();
  if (!newKey) return c.json({ error: "user has no key" }, 400);

  if (!(await canDM(db, me, newUser.id))) return c.json({ error: "forbidden" }, 403);

  const activeIds = await activeMemberIds(db, convId);
  if (activeIds.includes(newUser.id)) return c.json({ error: "already a member" }, 409);
  if (activeIds.length >= 50) return c.json({ error: "group full" }, 400);

  const ts = now();
  const existing = await getMembership(db, convId, newUser.id);
  if (existing) {
    // Re-join: clear leftAt, refresh joinedAt so they only see new messages.
    await db.update(conversationMembers)
      .set({ leftAt: null, joinedAt: ts })
      .where(and(
        eq(conversationMembers.conversationId, convId),
        eq(conversationMembers.userId, newUser.id),
      ));
  } else {
    try {
      await db.insert(conversationMembers).values({
        conversationId: convId, userId: newUser.id, joinedAt: ts, leftAt: null, lastReadAt: 0,
      });
    } catch (e) {
      // Concurrent add: another caller inserted the same (conv, user) row first.
      // Treat as success and let the post-state read reflect reality.
      const raced = await getMembership(db, convId, newUser.id);
      if (!raced) throw e;
    }
  }

  const members = await loadMembers(db, convId, c.env.MEDIA_PUBLIC_BASE);
  await broadcast(c.env, convId, { type: "member_added", userId: newUser.id, members });
  return c.json({ members });
});

// ----- rename group -----

r.patch("/dm/conversations/:id", requireAuth, async (c) => {
  const parsed = GroupRename.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "invalid" }, 400);
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;
  const convId = c.req.param("id");

  const mm = await getMembership(db, convId, me);
  if (!mm || mm.leftAt !== null) return c.json({ error: "forbidden" }, 403);

  const conv = await db.select().from(conversations).where(eq(conversations.id, convId)).get();
  if (!conv) return c.json({ error: "not found" }, 404);
  if (conv.kind !== "group") return c.json({ error: "not a group" }, 400);

  const title = parsed.data.title.trim();
  await db.update(conversations).set({ title }).where(eq(conversations.id, convId));
  await broadcast(c.env, convId, { type: "renamed", title });
  return c.json({ title });
});

// ----- leave -----

r.post("/dm/conversations/:id/leave", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;
  const convId = c.req.param("id");

  const mm = await getMembership(db, convId, me);
  if (!mm || mm.leftAt !== null) return c.json({ error: "forbidden" }, 403);

  const conv = await db.select().from(conversations).where(eq(conversations.id, convId)).get();
  if (!conv) return c.json({ error: "not found" }, 404);
  if (conv.kind !== "group") return c.json({ error: "cannot leave a direct conversation" }, 400);

  const ts = now();
  await db.update(conversationMembers).set({ leftAt: ts })
    .where(and(
      eq(conversationMembers.conversationId, convId),
      eq(conversationMembers.userId, me),
    ));

  await broadcast(c.env, convId, { type: "member_left", userId: me });
  return c.json({ ok: true });
});

// ----- mark read -----

r.post("/dm/conversations/:id/read", requireAuth, async (c) => {
  const parsed = MessagesRead.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "invalid" }, 400);
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;
  const convId = c.req.param("id");

  const mm = await getMembership(db, convId, me);
  if (!mm) return c.json({ error: "forbidden" }, 403);

  if (parsed.data.upTo > mm.lastReadAt) {
    await db.update(conversationMembers).set({ lastReadAt: parsed.data.upTo })
      .where(and(
        eq(conversationMembers.conversationId, convId),
        eq(conversationMembers.userId, me),
      ));
  }
  return c.json({ ok: true });
});

// ----- WebSocket auth + upgrade -----

r.get("/dm/conversations/:id/ws-token", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;
  const convId = c.req.param("id");
  const mm = await getMembership(db, convId, me);
  if (!mm) return c.json({ error: "forbidden" }, 403);
  const t = await signWsToken(c.env.SESSION_SECRET, me, convId);
  return c.json({ token: t, conversationId: convId });
});

r.get("/dm/conversations/:id/ws", async (c) => {
  if (c.req.header("upgrade") !== "websocket") return c.json({ error: "expected websocket" }, 426);
  const t = c.req.query("t");
  if (!t) return c.json({ error: "missing token" }, 401);
  const { verifyWsToken } = await import("../util");
  const v = await verifyWsToken(c.env.SESSION_SECRET, t);
  if (!v) return c.json({ error: "invalid token" }, 401);
  const convId = c.req.param("id");
  if (convId !== v.conversationId) return c.json({ error: "token mismatch" }, 401);

  const stub = c.env.CONVERSATION.get(c.env.CONVERSATION.idFromName(convId));
  return stub.fetch(c.req.raw);
});

export default r;
