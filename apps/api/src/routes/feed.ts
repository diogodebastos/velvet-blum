import { Hono } from "hono";
import { eq, and, lt, desc, inArray, sql, isNull, notInArray } from "drizzle-orm";
import { createDb, users, follows, posts, reactions, comments, blocks } from "@vb/db";
import type { AppContext } from "../env";
import { requireAuth } from "../auth";
import type { FeedItem, FeedResponse } from "@vb/schema";

const PAGE = 30;

async function blockedIdsFor(env: AppContext["Bindings"], viewerId: string | undefined): Promise<string[]> {
  if (!viewerId) return [];
  const db = createDb(env.DB);
  const rows = await db.select({ id: blocks.blockeeId }).from(blocks).where(eq(blocks.blockerId, viewerId)).all();
  return rows.map((r) => r.id);
}

async function decorate(env: AppContext["Bindings"], rows: Array<{
  id: string; authorId: string; kind: string; body: string;
  mediaKey: string | null; streamUid: string | null; createdAt: number; editedAt: number | null;
  handle: string; displayName: string; avatarKey: string | null;
}>, viewerId?: string): Promise<FeedItem[]> {
  const db = createDb(env.DB);
  const postIds = rows.map((r) => r.id);
  if (!postIds.length) return [];

  const reactionRows = await db.select({ postId: reactions.postId, kind: reactions.kind, c: sql<number>`count(*)` })
    .from(reactions).where(inArray(reactions.postId, postIds))
    .groupBy(reactions.postId, reactions.kind).all();
  const commentRows = await db.select({ postId: comments.postId, c: sql<number>`count(*)` })
    .from(comments).where(and(inArray(comments.postId, postIds), isNull(comments.deletedAt)))
    .groupBy(comments.postId).all();
  const myReactionRows = viewerId
    ? await db.select({ postId: reactions.postId, kind: reactions.kind })
        .from(reactions).where(and(inArray(reactions.postId, postIds), eq(reactions.userId, viewerId))).all()
    : [];

  const reactionMap = new Map<string, Record<string, number>>();
  for (const r of reactionRows) {
    const m = reactionMap.get(r.postId) ?? {};
    m[r.kind] = Number(r.c);
    reactionMap.set(r.postId, m);
  }
  const commentMap = new Map<string, number>();
  for (const r of commentRows) commentMap.set(r.postId, Number(r.c));
  const myReactMap = new Map<string, string[]>();
  for (const r of myReactionRows) {
    const arr = myReactMap.get(r.postId) ?? [];
    arr.push(r.kind);
    myReactMap.set(r.postId, arr);
  }

  return rows.map((r) => ({
    id: r.id, authorId: r.authorId, authorHandle: r.handle, authorDisplayName: r.displayName,
    authorAvatarUrl: r.avatarKey ? `${env.MEDIA_PUBLIC_BASE}/${r.avatarKey}` : null,
    kind: r.kind as FeedItem["kind"], body: r.body,
    mediaUrl: r.mediaKey ? `${env.MEDIA_PUBLIC_BASE}/${r.mediaKey}` : null,
    streamUid: r.streamUid, createdAt: r.createdAt, editedAt: r.editedAt,
    reactionCounts: reactionMap.get(r.id) ?? {},
    commentCount: commentMap.get(r.id) ?? 0,
    myReactions: myReactMap.get(r.id) ?? [],
  }));
}

async function buildFeed(env: AppContext["Bindings"], hostUserId: string, viewerId: string | undefined, cursor: string | null) {
  const db = createDb(env.DB);
  const followeeRows = await db.select({ id: follows.followeeId }).from(follows).where(eq(follows.followerId, hostUserId)).all();
  const blocked = await blockedIdsFor(env, viewerId);
  const authorIds = [hostUserId, ...followeeRows.map((r) => r.id)].filter((id) => !blocked.includes(id));
  if (!authorIds.length) return { items: [], cursor: null };

  let cursorTime: number | null = null;
  if (cursor) cursorTime = Number(cursor.split(":")[0]);

  const conditions = [inArray(posts.authorId, authorIds), isNull(posts.deletedAt)];
  if (cursorTime !== null) conditions.push(lt(posts.createdAt, cursorTime));

  const rows = await db.select({
    id: posts.id, authorId: posts.authorId, kind: posts.kind, body: posts.body,
    mediaKey: posts.mediaKey, streamUid: posts.streamUid, createdAt: posts.createdAt, editedAt: posts.editedAt,
    handle: users.handle, displayName: users.displayName, avatarKey: users.avatarKey,
  })
    .from(posts)
    .innerJoin(users, eq(users.id, posts.authorId))
    .where(and(...conditions))
    .orderBy(desc(posts.createdAt), desc(posts.id))
    .limit(PAGE + 1).all();

  const page = rows.slice(0, PAGE);
  const nextCursor = rows.length > PAGE ? `${page[page.length - 1]!.createdAt}:${page[page.length - 1]!.id}` : null;
  const items = await decorate(env, page, viewerId);
  return { items, cursor: nextCursor };
}

const r = new Hono<AppContext>();

r.get("/feed", requireAuth, async (c) => {
  const cursor = c.req.query("cursor") ?? null;
  const me = c.get("userId")!;
  const { items, cursor: nextCursor } = await buildFeed(c.env, me, me, cursor);
  const resp: FeedResponse = { items, cursor: nextCursor, lens: null };
  return c.json(resp);
});

r.get("/u/:handle/posts", async (c) => {
  const db = createDb(c.env.DB);
  const author = await db.select().from(users).where(eq(users.handle, c.req.param("handle"))).get();
  if (!author) return c.json({ error: "not found" }, 404);

  const viewerId = c.get("userId");
  const blocked = await blockedIdsFor(c.env, viewerId);
  if (blocked.includes(author.id)) return c.json({ items: [], cursor: null, lens: null });

  const cursor = c.req.query("cursor") ?? null;
  let cursorTime: number | null = null;
  if (cursor) cursorTime = Number(cursor.split(":")[0]);

  const conditions = [eq(posts.authorId, author.id), isNull(posts.deletedAt)];
  if (cursorTime !== null) conditions.push(lt(posts.createdAt, cursorTime));

  const rows = await db.select({
    id: posts.id, authorId: posts.authorId, kind: posts.kind, body: posts.body,
    mediaKey: posts.mediaKey, streamUid: posts.streamUid, createdAt: posts.createdAt, editedAt: posts.editedAt,
    handle: users.handle, displayName: users.displayName, avatarKey: users.avatarKey,
  })
    .from(posts).innerJoin(users, eq(users.id, posts.authorId))
    .where(and(...conditions))
    .orderBy(desc(posts.createdAt), desc(posts.id)).limit(PAGE + 1).all();

  const page = rows.slice(0, PAGE);
  const nextCursor = rows.length > PAGE ? `${page[page.length - 1]!.createdAt}:${page[page.length - 1]!.id}` : null;
  const items = await decorate(c.env, page, viewerId);
  return c.json({ items, cursor: nextCursor, lens: null });
});

r.get("/lens/:handle", async (c) => {
  const db = createDb(c.env.DB);
  const host = await db.select().from(users).where(eq(users.handle, c.req.param("handle"))).get();
  if (!host) return c.json({ error: "not found" }, 404);

  const viewerId = c.get("userId");
  const cursor = c.req.query("cursor") ?? null;
  const { items, cursor: nextCursor } = await buildFeed(c.env, host.id, viewerId, cursor);

  if (viewerId && viewerId !== host.id) {
    try {
      const { hopHistory } = await import("@vb/db");
      const { now } = await import("../util");
      const existing = await db.select().from(hopHistory)
        .where(and(eq(hopHistory.userId, viewerId), eq(hopHistory.hostId, host.id))).get();
      if (existing) {
        await db.update(hopHistory)
          .set({ lastAt: now(), count: existing.count + 1 })
          .where(and(eq(hopHistory.userId, viewerId), eq(hopHistory.hostId, host.id)));
      } else {
        await db.insert(hopHistory).values({ userId: viewerId, hostId: host.id, lastAt: now(), count: 1 });
      }
    } catch { /* best effort */ }
  }

  const resp: FeedResponse = { items, cursor: nextCursor, lens: { handle: host.handle, readOnly: true } };
  return c.json(resp);
});

export default r;
