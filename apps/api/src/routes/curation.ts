import { Hono } from "hono";
import { eq, and, desc } from "drizzle-orm";
import { createDb, savedLenses, followedTags, hopHistory, users } from "@vb/db";
import type { AppContext } from "../env";
import { requireAuth } from "../auth";
import { now } from "../util";

const r = new Hono<AppContext>();

r.post("/lens/:handle/save", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const host = await db.select().from(users).where(eq(users.handle, c.req.param("handle"))).get();
  if (!host) return c.json({ error: "not found" }, 404);
  await db.insert(savedLenses).values({ userId: c.get("userId")!, hostId: host.id, createdAt: now() }).onConflictDoNothing();
  return c.json({ ok: true });
});

r.delete("/lens/:handle/save", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const host = await db.select().from(users).where(eq(users.handle, c.req.param("handle"))).get();
  if (!host) return c.json({ error: "not found" }, 404);
  await db.delete(savedLenses).where(and(eq(savedLenses.userId, c.get("userId")!), eq(savedLenses.hostId, host.id)));
  return c.json({ ok: true });
});

r.get("/me/lenses", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const rows = await db.select({
    id: users.id, handle: users.handle, displayName: users.displayName, avatarKey: users.avatarKey,
    savedAt: savedLenses.createdAt,
  })
    .from(savedLenses).innerJoin(users, eq(users.id, savedLenses.hostId))
    .where(eq(savedLenses.userId, c.get("userId")!))
    .orderBy(desc(savedLenses.createdAt)).all();
  return c.json({
    lenses: rows.map((l) => ({
      ...l,
      avatarUrl: l.avatarKey ? `${c.env.MEDIA_PUBLIC_BASE}/${l.avatarKey}` : null,
    })),
  });
});

r.post("/tags/:tag/follow", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const tag = c.req.param("tag").toLowerCase();
  await db.insert(followedTags).values({ userId: c.get("userId")!, tag, createdAt: now() }).onConflictDoNothing();
  return c.json({ ok: true });
});

r.delete("/tags/:tag/follow", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const tag = c.req.param("tag").toLowerCase();
  await db.delete(followedTags).where(and(eq(followedTags.userId, c.get("userId")!), eq(followedTags.tag, tag)));
  return c.json({ ok: true });
});

r.get("/me/tags", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const rows = await db.select({ tag: followedTags.tag, createdAt: followedTags.createdAt })
    .from(followedTags).where(eq(followedTags.userId, c.get("userId")!))
    .orderBy(desc(followedTags.createdAt)).all();
  return c.json({ tags: rows });
});

r.get("/me/hops", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const rows = await db.select({
    handle: users.handle, displayName: users.displayName, avatarKey: users.avatarKey,
    lastAt: hopHistory.lastAt, count: hopHistory.count,
  })
    .from(hopHistory).innerJoin(users, eq(users.id, hopHistory.hostId))
    .where(eq(hopHistory.userId, c.get("userId")!))
    .orderBy(desc(hopHistory.lastAt)).limit(40).all();
  return c.json({
    hops: rows.map((h) => ({
      ...h,
      avatarUrl: h.avatarKey ? `${c.env.MEDIA_PUBLIC_BASE}/${h.avatarKey}` : null,
    })),
  });
});

export default r;
