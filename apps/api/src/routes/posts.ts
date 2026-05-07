import { Hono } from "hono";
import { eq, and, asc } from "drizzle-orm";
import { createDb, posts, comments, reactions, users, postTags, notifications, follows } from "@vb/db";
import { CommentCreate, ReactionCreate } from "@vb/schema";
import type { AppContext } from "../env";
import { requireAuth } from "../auth";
import { id, now } from "../util";
import { rateLimit } from "../rate";
import { notifyUser } from "../notify";

function extractTags(body: string): string[] {
  const re = /#([a-z0-9_]{2,32})/gi;
  const set = new Set<string>();
  for (const m of body.matchAll(re)) set.add(m[1]!.toLowerCase());
  return [...set];
}

async function insertTags(db: ReturnType<typeof createDb>, postId: string, body: string) {
  const tags = extractTags(body);
  if (!tags.length) return;
  await db.insert(postTags).values(tags.map((tag) => ({ postId, tag }))).onConflictDoNothing();
}

const r = new Hono<AppContext>();

r.post("/posts", requireAuth, rateLimit({ key: "post", windowSec: 60, max: 6 }), async (c) => {
  const ctype = c.req.header("content-type") ?? "";
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;
  const postId = id("p");

  if (ctype.startsWith("multipart/form-data")) {
    const form = await c.req.formData();
    const kind = String(form.get("kind") ?? "");
    const body = String(form.get("body") ?? "");
    if (!["photo", "text", "video"].includes(kind)) return c.json({ error: "bad kind" }, 400);

    let mediaKey: string | null = null;
    let streamUid: string | null = null;
    const file = form.get("file");

    if (kind === "photo" && file instanceof File) {
      if (file.size > 10 * 1024 * 1024) return c.json({ error: "photo max 10MB" }, 413);
      if (!file.type.startsWith("image/")) return c.json({ error: "image required" }, 400);
      mediaKey = `posts/${postId}/${crypto.randomUUID()}-${file.name.replace(/[^a-z0-9._-]/gi, "_")}`;
      await c.env.MEDIA.put(mediaKey, file.stream(), { httpMetadata: { contentType: file.type } });
    } else if (kind === "video" && file instanceof File) {
      streamUid = String(form.get("streamUid") ?? "");
      if (!streamUid) {
        if (file.size > 100 * 1024 * 1024) return c.json({ error: "video max 100MB" }, 413);
        if (!file.type.startsWith("video/")) return c.json({ error: "video required" }, 400);
        mediaKey = `posts/${postId}/${crypto.randomUUID()}-${file.name.replace(/[^a-z0-9._-]/gi, "_")}`;
        await c.env.MEDIA.put(mediaKey, file.stream(), { httpMetadata: { contentType: file.type } });
      }
    }

    await db.insert(posts).values({
      id: postId, authorId: me, kind: kind as "photo" | "text" | "video",
      body, mediaKey, streamUid, createdAt: now(),
    });
    await insertTags(db, postId, body);
    return c.json({ ok: true, id: postId });
  }

  const json = await c.req.json().catch(() => ({})) as Record<string, unknown>;
  const kind = String(json.kind ?? "");
  if (!["photo", "text", "video"].includes(kind)) return c.json({ error: "bad kind" }, 400);
  const body = String(json.body ?? "");
  await db.insert(posts).values({
    id: postId, authorId: me,
    kind: kind as "photo" | "text" | "video",
    body,
    mediaKey: (json.mediaKey as string) ?? null,
    streamUid: (json.streamUid as string) ?? null,
    createdAt: now(),
  });
  await insertTags(db, postId, body);
  return c.json({ ok: true, id: postId });
});

r.get("/posts/:id", async (c) => {
  const db = createDb(c.env.DB);
  const post = await db.select({
    id: posts.id, authorId: posts.authorId, kind: posts.kind, body: posts.body,
    mediaKey: posts.mediaKey, streamUid: posts.streamUid, createdAt: posts.createdAt,
    editedAt: posts.editedAt, deletedAt: posts.deletedAt,
    handle: users.handle, displayName: users.displayName, avatarKey: users.avatarKey,
  }).from(posts).innerJoin(users, eq(users.id, posts.authorId))
    .where(eq(posts.id, c.req.param("id"))).get();
  if (!post || post.deletedAt) return c.json({ error: "not found" }, 404);

  const cs = await db.select({
    id: comments.id, body: comments.body, parentId: comments.parentId, createdAt: comments.createdAt,
    editedAt: comments.editedAt, deletedAt: comments.deletedAt, authorId: comments.authorId,
    handle: users.handle, displayName: users.displayName,
  }).from(comments).innerJoin(users, eq(users.id, comments.authorId))
    .where(and(eq(comments.postId, post.id))).orderBy(asc(comments.createdAt)).all();

  const rs = await db.select().from(reactions).where(eq(reactions.postId, post.id)).all();
  const counts: Record<string, number> = {};
  for (const r of rs) counts[r.kind] = (counts[r.kind] ?? 0) + 1;

  return c.json({
    post: {
      ...post,
      mediaUrl: post.mediaKey ? `${c.env.MEDIA_PUBLIC_BASE}/${post.mediaKey}` : null,
    },
    comments: cs,
    reactionCounts: counts,
  });
});

r.patch("/posts/:id", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;
  const post = await db.select().from(posts).where(eq(posts.id, c.req.param("id"))).get();
  if (!post || post.deletedAt) return c.json({ error: "not found" }, 404);
  if (post.authorId !== me) return c.json({ error: "forbidden" }, 403);
  const json = await c.req.json().catch(() => ({})) as Record<string, unknown>;
  const newBody = String(json.body ?? "");
  await db.update(posts).set({ body: newBody, editedAt: now() }).where(eq(posts.id, post.id));
  await db.delete(postTags).where(eq(postTags.postId, post.id));
  await insertTags(db, post.id, newBody);
  return c.json({ ok: true });
});

r.delete("/posts/:id", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;
  const post = await db.select().from(posts).where(eq(posts.id, c.req.param("id"))).get();
  if (!post || post.deletedAt) return c.json({ error: "not found" }, 404);
  if (post.authorId !== me) return c.json({ error: "forbidden" }, 403);
  await db.update(posts).set({ deletedAt: now() }).where(eq(posts.id, post.id));
  if (post.mediaKey) {
    try { await c.env.MEDIA.delete(post.mediaKey); } catch { /* tolerate */ }
  }
  return c.json({ ok: true });
});

r.post("/posts/:id/comments", requireAuth, rateLimit({ key: "cmt", windowSec: 60, max: 20 }), async (c) => {
  const parsed = CommentCreate.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "invalid" }, 400);
  const db = createDb(c.env.DB);
  const post = await db.select().from(posts).where(eq(posts.id, c.req.param("id"))).get();
  if (!post || post.deletedAt) return c.json({ error: "not found" }, 404);
  const me = c.get("userId")!;
  const cid = id("c");
  await db.insert(comments).values({
    id: cid, postId: post.id, authorId: me,
    parentId: parsed.data.parentId ?? null, body: parsed.data.body, createdAt: now(),
  });
  if (post.authorId !== me) {
    await db.insert(notifications).values({
      id: id("n"), userId: post.authorId, kind: "comment",
      actorId: me, postId: post.id, commentId: cid, createdAt: now(),
    });
    await notifyUser(c.env, post.authorId, { type: "notif", kind: "comment" });
  }
  return c.json({ ok: true, id: cid });
});

r.patch("/comments/:id", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;
  const cm = await db.select().from(comments).where(eq(comments.id, c.req.param("id"))).get();
  if (!cm || cm.deletedAt) return c.json({ error: "not found" }, 404);
  if (cm.authorId !== me) return c.json({ error: "forbidden" }, 403);
  const json = await c.req.json().catch(() => ({})) as Record<string, unknown>;
  await db.update(comments).set({ body: String(json.body ?? ""), editedAt: now() }).where(eq(comments.id, cm.id));
  return c.json({ ok: true });
});

r.delete("/comments/:id", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const me = c.get("userId")!;
  const cm = await db.select().from(comments).where(eq(comments.id, c.req.param("id"))).get();
  if (!cm || cm.deletedAt) return c.json({ error: "not found" }, 404);
  if (cm.authorId !== me) return c.json({ error: "forbidden" }, 403);
  await db.update(comments).set({ deletedAt: now() }).where(eq(comments.id, cm.id));
  return c.json({ ok: true });
});

r.post("/posts/:id/react", requireAuth, async (c) => {
  const parsed = ReactionCreate.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "invalid" }, 400);
  const db = createDb(c.env.DB);
  const post = await db.select().from(posts).where(eq(posts.id, c.req.param("id"))).get();
  if (!post || post.deletedAt) return c.json({ error: "not found" }, 404);
  const me = c.get("userId")!;
  const existing = await db.select().from(reactions)
    .where(and(eq(reactions.postId, post.id), eq(reactions.userId, me), eq(reactions.kind, parsed.data.kind))).get();
  if (existing) {
    await db.delete(reactions)
      .where(and(eq(reactions.postId, post.id), eq(reactions.userId, me), eq(reactions.kind, parsed.data.kind)));
    return c.json({ ok: true, state: "removed" });
  }
  await db.insert(reactions).values({ postId: post.id, userId: me, kind: parsed.data.kind, createdAt: now() });
  if (post.authorId !== me) {
    await db.insert(notifications).values({
      id: id("n"), userId: post.authorId, kind: "react",
      actorId: me, postId: post.id, commentId: null, createdAt: now(),
    });
    await notifyUser(c.env, post.authorId, { type: "notif", kind: "react" });
  }
  return c.json({ ok: true, state: "added" });
});

export default r;
