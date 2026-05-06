import { Hono } from "hono";
import { eq, and, lt, desc, inArray, sql } from "drizzle-orm";
import { createDb, users, follows, posts, reactions, comments } from "@vb/db";
import type { AppContext } from "../env";
import { requireAuth } from "../auth";
import type { FeedItem, FeedResponse } from "@vb/schema";

const PAGE = 30;

async function buildFeed(env: AppContext["Bindings"], hostUserId: string, cursor: string | null): Promise<FeedResponse["items"] & { cursor: string | null }> {
  const db = createDb(env.DB);
  const followeeRows = await db.select({ id: follows.followeeId }).from(follows).where(eq(follows.followerId, hostUserId)).all();
  const authorIds = [hostUserId, ...followeeRows.map((r) => r.id)];

  let cursorTime: number | null = null;
  let cursorId: string | null = null;
  if (cursor) {
    const [t, i] = cursor.split(":");
    cursorTime = Number(t);
    cursorId = i ?? null;
  }

  const where = cursorTime !== null
    ? and(inArray(posts.authorId, authorIds), lt(posts.createdAt, cursorTime))
    : inArray(posts.authorId, authorIds);

  const rows = await db.select({
    id: posts.id,
    authorId: posts.authorId,
    kind: posts.kind,
    body: posts.body,
    mediaKey: posts.mediaKey,
    streamUid: posts.streamUid,
    createdAt: posts.createdAt,
    handle: users.handle,
    displayName: users.displayName,
  })
    .from(posts)
    .innerJoin(users, eq(users.id, posts.authorId))
    .where(where)
    .orderBy(desc(posts.createdAt), desc(posts.id))
    .limit(PAGE + 1)
    .all();

  const pageRows = rows.slice(0, PAGE);
  const nextCursor = rows.length > PAGE ? `${pageRows[pageRows.length - 1]!.createdAt}:${pageRows[pageRows.length - 1]!.id}` : null;

  const postIds = pageRows.map((r) => r.id);
  const reactionRows = postIds.length
    ? await db.select({ postId: reactions.postId, kind: reactions.kind, c: sql<number>`count(*)` })
        .from(reactions).where(inArray(reactions.postId, postIds))
        .groupBy(reactions.postId, reactions.kind).all()
    : [];
  const commentRows = postIds.length
    ? await db.select({ postId: comments.postId, c: sql<number>`count(*)` })
        .from(comments).where(inArray(comments.postId, postIds))
        .groupBy(comments.postId).all()
    : [];

  const reactionMap = new Map<string, Record<string, number>>();
  for (const r of reactionRows) {
    const m = reactionMap.get(r.postId) ?? {};
    m[r.kind] = Number(r.c);
    reactionMap.set(r.postId, m);
  }
  const commentMap = new Map<string, number>();
  for (const r of commentRows) commentMap.set(r.postId, Number(r.c));

  const items: FeedItem[] = pageRows.map((r) => ({
    id: r.id,
    authorId: r.authorId,
    authorHandle: r.handle,
    authorDisplayName: r.displayName,
    kind: r.kind as FeedItem["kind"],
    body: r.body,
    mediaUrl: r.mediaKey ? `${env.MEDIA_PUBLIC_BASE}/${r.mediaKey}` : null,
    streamUid: r.streamUid,
    createdAt: r.createdAt,
    reactionCounts: reactionMap.get(r.id) ?? {},
    commentCount: commentMap.get(r.id) ?? 0,
  }));

  return Object.assign(items, { cursor: nextCursor });
}

const r = new Hono<AppContext>();

r.get("/feed", requireAuth, async (c) => {
  const cursor = c.req.query("cursor") ?? null;
  const out = await buildFeed(c.env, c.get("userId")!, cursor);
  const resp: FeedResponse = { items: [...out], cursor: out.cursor, lens: null };
  return c.json(resp);
});

r.get("/u/:handle/posts", async (c) => {
  const db = createDb(c.env.DB);
  const author = await db.select().from(users).where(eq(users.handle, c.req.param("handle"))).get();
  if (!author) return c.json({ error: "not found" }, 404);

  const cursor = c.req.query("cursor") ?? null;
  let cursorTime: number | null = null;
  if (cursor) cursorTime = Number(cursor.split(":")[0]);

  const where = cursorTime !== null
    ? and(eq(posts.authorId, author.id), lt(posts.createdAt, cursorTime))
    : eq(posts.authorId, author.id);

  const rows = await db.select({
    id: posts.id, authorId: posts.authorId, kind: posts.kind, body: posts.body,
    mediaKey: posts.mediaKey, streamUid: posts.streamUid, createdAt: posts.createdAt,
    handle: users.handle, displayName: users.displayName,
  })
    .from(posts)
    .innerJoin(users, eq(users.id, posts.authorId))
    .where(where)
    .orderBy(desc(posts.createdAt), desc(posts.id))
    .limit(PAGE + 1).all();

  const page = rows.slice(0, PAGE);
  const nextCursor = rows.length > PAGE ? `${page[page.length - 1]!.createdAt}:${page[page.length - 1]!.id}` : null;

  const postIds = page.map((r) => r.id);
  const reactionRows = postIds.length
    ? await db.select({ postId: reactions.postId, kind: reactions.kind, c: sql<number>`count(*)` })
        .from(reactions).where(inArray(reactions.postId, postIds))
        .groupBy(reactions.postId, reactions.kind).all()
    : [];
  const commentRows = postIds.length
    ? await db.select({ postId: comments.postId, c: sql<number>`count(*)` })
        .from(comments).where(inArray(comments.postId, postIds))
        .groupBy(comments.postId).all()
    : [];

  const reactionMap = new Map<string, Record<string, number>>();
  for (const r of reactionRows) {
    const m = reactionMap.get(r.postId) ?? {};
    m[r.kind] = Number(r.c);
    reactionMap.set(r.postId, m);
  }
  const commentMap = new Map<string, number>();
  for (const r of commentRows) commentMap.set(r.postId, Number(r.c));

  const items: FeedItem[] = page.map((r) => ({
    id: r.id, authorId: r.authorId, authorHandle: r.handle, authorDisplayName: r.displayName,
    kind: r.kind as FeedItem["kind"], body: r.body,
    mediaUrl: r.mediaKey ? `${c.env.MEDIA_PUBLIC_BASE}/${r.mediaKey}` : null,
    streamUid: r.streamUid, createdAt: r.createdAt,
    reactionCounts: reactionMap.get(r.id) ?? {},
    commentCount: commentMap.get(r.id) ?? 0,
  }));
  const resp: FeedResponse = { items, cursor: nextCursor, lens: null };
  return c.json(resp);
});

r.get("/lens/:handle", async (c) => {
  const db = createDb(c.env.DB);
  const host = await db.select().from(users).where(eq(users.handle, c.req.param("handle"))).get();
  if (!host) return c.json({ error: "not found" }, 404);
  const cursor = c.req.query("cursor") ?? null;
  const out = await buildFeed(c.env, host.id, cursor);
  const resp: FeedResponse = {
    items: [...out],
    cursor: out.cursor,
    lens: { handle: host.handle, readOnly: true },
  };
  return c.json(resp);
});

export default r;
