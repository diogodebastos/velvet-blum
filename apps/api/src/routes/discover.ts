import { Hono } from "hono";
import { eq, desc, lt, and, sql, like, or, inArray, isNull } from "drizzle-orm";
import { createDb, users, posts, follows, reactions, comments, postTags } from "@vb/db";
import type { AppContext } from "../env";
import type { FeedItem, FeedResponse } from "@vb/schema";

const PAGE = 30;

const r = new Hono<AppContext>();

r.get("/discover/posts", async (c) => {
  const db = createDb(c.env.DB);
  const cursor = c.req.query("cursor") ?? null;
  let cursorTime: number | null = null;
  if (cursor) cursorTime = Number(cursor.split(":")[0]);

  const where = cursorTime !== null
    ? and(isNull(posts.deletedAt), lt(posts.createdAt, cursorTime))
    : isNull(posts.deletedAt);
  const rows = await db.select({
    id: posts.id, authorId: posts.authorId, kind: posts.kind, body: posts.body,
    mediaKey: posts.mediaKey, streamUid: posts.streamUid, createdAt: posts.createdAt,
    editedAt: posts.editedAt,
    handle: users.handle, displayName: users.displayName, avatarKey: users.avatarKey,
  })
    .from(posts)
    .innerJoin(users, eq(users.id, posts.authorId))
    .where(where)
    .orderBy(desc(posts.createdAt), desc(posts.id))
    .limit(PAGE + 1).all();

  const page = rows.slice(0, PAGE);
  const nextCursor = rows.length > PAGE ? `${page[page.length - 1]!.createdAt}:${page[page.length - 1]!.id}` : null;

  const items: FeedItem[] = page.map((r) => ({
    id: r.id, authorId: r.authorId, authorHandle: r.handle, authorDisplayName: r.displayName,
    authorAvatarUrl: r.avatarKey ? `${c.env.MEDIA_PUBLIC_BASE}/${r.avatarKey}` : null,
    kind: r.kind as FeedItem["kind"], body: r.body,
    mediaUrl: r.mediaKey ? `${c.env.MEDIA_PUBLIC_BASE}/${r.mediaKey}` : null,
    streamUid: r.streamUid, createdAt: r.createdAt, editedAt: r.editedAt,
    reactionCounts: {}, commentCount: 0,
  }));
  const resp: FeedResponse = { items, cursor: nextCursor, lens: null };
  return c.json(resp);
});

r.get("/discover/curators", async (c) => {
  const db = createDb(c.env.DB);
  const rows = await db.select({
    id: users.id, handle: users.handle, displayName: users.displayName, bio: users.bio,
    avatarKey: users.avatarKey,
    followingCount: sql<number>`(SELECT count(*) FROM ${follows} WHERE ${follows.followerId} = ${users.id})`,
  })
    .from(users)
    .orderBy(desc(sql`(SELECT count(*) FROM ${follows} WHERE ${follows.followerId} = ${users.id})`))
    .limit(40).all();
  return c.json({
    curators: rows.map((r) => ({
      ...r,
      followingCount: Number(r.followingCount),
      avatarUrl: r.avatarKey ? `${c.env.MEDIA_PUBLIC_BASE}/${r.avatarKey}` : null,
    })),
  });
});

r.get("/search", async (c) => {
  const q = (c.req.query("q") ?? "").trim().toLowerCase();
  if (q.length < 1) return c.json({ users: [], tags: [] });
  const db = createDb(c.env.DB);
  const like1 = `%${q}%`;
  const userRows = await db.select({
    id: users.id, handle: users.handle, displayName: users.displayName, bio: users.bio,
    avatarKey: users.avatarKey,
  }).from(users)
    .where(or(like(users.handle, like1), like(users.displayName, like1)))
    .limit(20).all();

  const tagRows = await db.select({ tag: postTags.tag, c: sql<number>`count(*)` })
    .from(postTags)
    .where(like(postTags.tag, `${q}%`))
    .groupBy(postTags.tag)
    .orderBy(desc(sql`count(*)`))
    .limit(10).all();

  return c.json({
    users: userRows.map((u) => ({
      id: u.id, handle: u.handle, displayName: u.displayName, bio: u.bio,
      avatarUrl: u.avatarKey ? `${c.env.MEDIA_PUBLIC_BASE}/${u.avatarKey}` : null,
    })),
    tags: tagRows.map((t) => ({ tag: t.tag, count: Number(t.c) })),
  });
});

r.get("/tags", async (c) => {
  const db = createDb(c.env.DB);
  const rows = await db.select({ tag: postTags.tag, c: sql<number>`count(*)` })
    .from(postTags).groupBy(postTags.tag).orderBy(desc(sql`count(*)`)).limit(50).all();
  return c.json({ tags: rows.map((r) => ({ tag: r.tag, count: Number(r.c) })) });
});

r.get("/tags/:tag", async (c) => {
  const db = createDb(c.env.DB);
  const tag = c.req.param("tag").toLowerCase();
  const cursor = c.req.query("cursor") ?? null;
  let cursorTime: number | null = null;
  if (cursor) cursorTime = Number(cursor.split(":")[0]);

  const tagged = await db.select({ postId: postTags.postId }).from(postTags).where(eq(postTags.tag, tag)).all();
  const postIds = tagged.map((t) => t.postId);
  if (!postIds.length) return c.json({ items: [], cursor: null, lens: null });

  const where = cursorTime !== null
    ? and(inArray(posts.id, postIds), isNull(posts.deletedAt), lt(posts.createdAt, cursorTime))
    : and(inArray(posts.id, postIds), isNull(posts.deletedAt));

  const rows = await db.select({
    id: posts.id, authorId: posts.authorId, kind: posts.kind, body: posts.body,
    mediaKey: posts.mediaKey, streamUid: posts.streamUid, createdAt: posts.createdAt,
    editedAt: posts.editedAt,
    handle: users.handle, displayName: users.displayName, avatarKey: users.avatarKey,
  })
    .from(posts)
    .innerJoin(users, eq(users.id, posts.authorId))
    .where(where)
    .orderBy(desc(posts.createdAt), desc(posts.id))
    .limit(31).all();

  const page = rows.slice(0, 30);
  const nextCursor = rows.length > 30 ? `${page[page.length - 1]!.createdAt}:${page[page.length - 1]!.id}` : null;

  return c.json({
    items: page.map((r) => ({
      id: r.id, authorId: r.authorId, authorHandle: r.handle, authorDisplayName: r.displayName,
      authorAvatarUrl: r.avatarKey ? `${c.env.MEDIA_PUBLIC_BASE}/${r.avatarKey}` : null,
      kind: r.kind, body: r.body,
      mediaUrl: r.mediaKey ? `${c.env.MEDIA_PUBLIC_BASE}/${r.mediaKey}` : null,
      streamUid: r.streamUid, createdAt: r.createdAt, editedAt: r.editedAt,
      reactionCounts: {}, commentCount: 0,
    })),
    cursor: nextCursor, lens: null,
  });
});

export default r;
