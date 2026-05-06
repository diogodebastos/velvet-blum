import { Hono } from "hono";
import { eq, desc, and, isNull, lt, sql } from "drizzle-orm";
import { createDb, notifications, users, posts } from "@vb/db";
import type { AppContext } from "../env";
import { requireAuth } from "../auth";
import { now } from "../util";

const r = new Hono<AppContext>();

r.get("/notifications", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;
  const cursor = c.req.query("cursor") ?? null;
  const before = cursor ? Number(cursor) : null;
  const where = before !== null
    ? and(eq(notifications.userId, me), lt(notifications.createdAt, before))
    : eq(notifications.userId, me);
  const rows = await db.select({
    id: notifications.id,
    kind: notifications.kind,
    postId: notifications.postId,
    commentId: notifications.commentId,
    createdAt: notifications.createdAt,
    readAt: notifications.readAt,
    actorHandle: users.handle,
    actorDisplayName: users.displayName,
    actorAvatarKey: users.avatarKey,
    postBody: posts.body,
  })
    .from(notifications)
    .leftJoin(users, eq(users.id, notifications.actorId))
    .leftJoin(posts, eq(posts.id, notifications.postId))
    .where(where)
    .orderBy(desc(notifications.createdAt))
    .limit(31).all();
  const page = rows.slice(0, 30);
  const nextCursor = rows.length > 30 ? String(page[page.length - 1]!.createdAt) : null;
  return c.json({
    items: page.map((n) => ({
      ...n,
      actorAvatarUrl: n.actorAvatarKey ? `${c.env.MEDIA_PUBLIC_BASE}/${n.actorAvatarKey}` : null,
      postExcerpt: n.postBody ? n.postBody.slice(0, 80) : null,
    })),
    cursor: nextCursor,
  });
});

r.get("/notifications/unread-count", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const row = await db.select({ c: sql<number>`count(*)` })
    .from(notifications)
    .where(and(eq(notifications.userId, c.get("userId")!), isNull(notifications.readAt))).get();
  return c.json({ count: Number(row?.c ?? 0) });
});

r.post("/notifications/mark-read", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  await db.update(notifications).set({ readAt: now() })
    .where(and(eq(notifications.userId, c.get("userId")!), isNull(notifications.readAt)));
  return c.json({ ok: true });
});

export default r;
