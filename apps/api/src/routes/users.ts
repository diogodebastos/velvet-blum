import { Hono } from "hono";
import { eq, and, inArray, desc, sql, or } from "drizzle-orm";
import { createDb, users, follows, notifications, blocks, userKeys } from "@vb/db";
import { ProfileUpdate } from "@vb/schema";
import type { AppContext } from "../env";
import { now, id } from "../util";
import { requireAuth } from "../auth";
import { notifyUser } from "../notify";

const r = new Hono<AppContext>();

r.get("/me", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const u = await db.select().from(users).where(eq(users.id, c.get("userId")!)).get();
  return c.json({ user: u });
});

r.patch("/me", requireAuth, async (c) => {
  const parsed = ProfileUpdate.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "invalid" }, 400);
  const db = createDb(c.env.DB);
  await db.update(users).set(parsed.data).where(eq(users.id, c.get("userId")!));
  return c.json({ ok: true });
});

r.post("/me/avatar", requireAuth, async (c) => {
  const ctype = c.req.header("content-type") ?? "";
  if (!ctype.startsWith("multipart/form-data")) return c.json({ error: "expected multipart" }, 400);
  const form = await c.req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return c.json({ error: "no file" }, 400);
  if (file.size > 5 * 1024 * 1024) return c.json({ error: "max 5MB" }, 413);
  if (!file.type.startsWith("image/")) return c.json({ error: "image required" }, 400);
  const me = c.get("userId")!;
  const key = `avatars/${me}/${crypto.randomUUID()}`;
  await c.env.MEDIA.put(key, file.stream(), { httpMetadata: { contentType: file.type } });
  const db = createDb(c.env.DB);
  const old = await db.select({ avatarKey: users.avatarKey }).from(users).where(eq(users.id, me)).get();
  await db.update(users).set({ avatarKey: key }).where(eq(users.id, me));
  if (old?.avatarKey) {
    try { await c.env.MEDIA.delete(old.avatarKey); } catch { /* tolerate */ }
  }
  return c.json({ ok: true, avatarKey: key, avatarUrl: `${c.env.MEDIA_PUBLIC_BASE}/${key}` });
});

r.get("/u/:handle", async (c) => {
  const db = createDb(c.env.DB);
  const u = await db.select().from(users).where(eq(users.handle, c.req.param("handle"))).get();
  if (!u) return c.json({ error: "not found" }, 404);

  const me = c.get("userId");
  let followsThem = false;
  let dmAllowed = false;
  let mutuals: { id: string; handle: string; displayName: string }[] = [];
  if (me && me !== u.id) {
    // dm gate: peer follows me, no blocks either way, peer has key bundle
    const peerFollowsMe = await db.select().from(follows)
      .where(and(eq(follows.followerId, u.id), eq(follows.followeeId, me))).get();
    if (peerFollowsMe) {
      const blk = await db.select().from(blocks).where(
        or(
          and(eq(blocks.blockerId, me), eq(blocks.blockeeId, u.id)),
          and(eq(blocks.blockerId, u.id), eq(blocks.blockeeId, me)),
        )
      ).get();
      if (!blk) {
        const peerKey = await db.select({ pk: userKeys.publicKey })
          .from(userKeys).where(eq(userKeys.userId, u.id)).get();
        dmAllowed = !!peerKey?.pk;
      }
    }

    const f = await db.select().from(follows)
      .where(and(eq(follows.followerId, me), eq(follows.followeeId, u.id))).get();
    followsThem = !!f;

    const myFollows = await db.select({ id: follows.followeeId }).from(follows).where(eq(follows.followerId, me)).all();
    const myFollowIds = myFollows.map((r) => r.id);
    if (myFollowIds.length) {
      const overlap = await db.select({
        id: users.id, handle: users.handle, displayName: users.displayName,
      })
        .from(follows)
        .innerJoin(users, eq(users.id, follows.followerId))
        .where(and(eq(follows.followeeId, u.id), inArray(follows.followerId, myFollowIds)))
        .limit(5).all();
      mutuals = overlap;
    }
  }

  const followingRows = await db.select({ id: users.id, handle: users.handle, displayName: users.displayName, avatarKey: users.avatarKey })
    .from(follows)
    .innerJoin(users, eq(users.id, follows.followeeId))
    .where(eq(follows.followerId, u.id))
    .all();

  const followersCountRow = await db.select({ n: sql<number>`count(*)` })
    .from(follows).where(eq(follows.followeeId, u.id)).get();

  const { email: _email, ...publicUser } = u;
  return c.json({
    user: publicUser,
    followsThem,
    dmAllowed,
    following: followingRows,
    followingCount: followingRows.length,
    lensingCount: followingRows.length,
    lensedCount: followersCountRow?.n ?? 0,
    mutuals,
  });
});

// Users this profile follows (lensing).
r.get("/u/:handle/lensing", async (c) => {
  const db = createDb(c.env.DB);
  const u = await db.select({ id: users.id }).from(users).where(eq(users.handle, c.req.param("handle"))).get();
  if (!u) return c.json({ error: "not found" }, 404);
  const rows = await db.select({
    id: users.id, handle: users.handle, displayName: users.displayName, avatarKey: users.avatarKey,
    at: follows.createdAt,
  })
    .from(follows).innerJoin(users, eq(users.id, follows.followeeId))
    .where(eq(follows.followerId, u.id))
    .orderBy(desc(follows.createdAt)).all();
  return c.json({
    users: rows.map((r) => ({
      ...r,
      avatarUrl: r.avatarKey ? `${c.env.MEDIA_PUBLIC_BASE}/${r.avatarKey}` : null,
    })),
  });
});

// Users who follow this profile (lensed).
r.get("/u/:handle/lensed", async (c) => {
  const db = createDb(c.env.DB);
  const u = await db.select({ id: users.id }).from(users).where(eq(users.handle, c.req.param("handle"))).get();
  if (!u) return c.json({ error: "not found" }, 404);
  const rows = await db.select({
    id: users.id, handle: users.handle, displayName: users.displayName, avatarKey: users.avatarKey,
    at: follows.createdAt,
  })
    .from(follows).innerJoin(users, eq(users.id, follows.followerId))
    .where(eq(follows.followeeId, u.id))
    .orderBy(desc(follows.createdAt)).all();
  return c.json({
    users: rows.map((r) => ({
      ...r,
      avatarUrl: r.avatarKey ? `${c.env.MEDIA_PUBLIC_BASE}/${r.avatarKey}` : null,
    })),
  });
});

r.post("/follow/:handle", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const target = await db.select().from(users).where(eq(users.handle, c.req.param("handle"))).get();
  if (!target) return c.json({ error: "not found" }, 404);
  const me = c.get("userId")!;
  if (target.id === me) return c.json({ error: "cannot follow self" }, 400);
  const res = await db.insert(follows).values({ followerId: me, followeeId: target.id, createdAt: now() }).onConflictDoNothing();
  if (res.meta?.changes) {
    await db.insert(notifications).values({
      id: id("n"), userId: target.id, kind: "follow",
      actorId: me, postId: null, commentId: null, createdAt: now(),
    });
    await notifyUser(c.env, target.id, { type: "notif", kind: "follow" });
  }
  return c.json({ ok: true });
});

r.delete("/follow/:handle", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const target = await db.select().from(users).where(eq(users.handle, c.req.param("handle"))).get();
  if (!target) return c.json({ error: "not found" }, 404);
  await db.delete(follows)
    .where(and(eq(follows.followerId, c.get("userId")!), eq(follows.followeeId, target.id)));
  return c.json({ ok: true });
});

export default r;
