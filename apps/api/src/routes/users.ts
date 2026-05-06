import { Hono } from "hono";
import { eq, and, inArray } from "drizzle-orm";
import { createDb, users, follows } from "@vb/db";
import { ProfileUpdate } from "@vb/schema";
import type { AppContext } from "../env";
import { now } from "../util";
import { requireAuth } from "../auth";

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

r.get("/u/:handle", async (c) => {
  const db = createDb(c.env.DB);
  const u = await db.select().from(users).where(eq(users.handle, c.req.param("handle"))).get();
  if (!u) return c.json({ error: "not found" }, 404);

  const me = c.get("userId");
  let followsThem = false;
  let mutuals: { id: string; handle: string; displayName: string }[] = [];
  if (me && me !== u.id) {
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

  const { email: _email, ...publicUser } = u;
  return c.json({
    user: publicUser,
    followsThem,
    following: followingRows,
    followingCount: followingRows.length,
    mutuals,
  });
});

r.post("/follow/:handle", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const target = await db.select().from(users).where(eq(users.handle, c.req.param("handle"))).get();
  if (!target) return c.json({ error: "not found" }, 404);
  const me = c.get("userId")!;
  if (target.id === me) return c.json({ error: "cannot follow self" }, 400);
  await db.insert(follows).values({ followerId: me, followeeId: target.id, createdAt: now() }).onConflictDoNothing();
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
