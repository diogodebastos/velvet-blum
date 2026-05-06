import { Hono } from "hono";
import { eq, and, asc } from "drizzle-orm";
import { createDb, posts, comments, reactions, users, postTags } from "@vb/db";
import { CommentCreate, ReactionCreate } from "@vb/schema";
import type { AppContext } from "../env";
import { requireAuth } from "../auth";
import { id, now } from "../util";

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

r.post("/posts", requireAuth, async (c) => {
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
      mediaKey = `posts/${postId}/${crypto.randomUUID()}-${file.name.replace(/[^a-z0-9._-]/gi, "_")}`;
      await c.env.MEDIA.put(mediaKey, file.stream(), { httpMetadata: { contentType: file.type } });
    } else if (kind === "video" && file instanceof File) {
      streamUid = String(form.get("streamUid") ?? "");
      if (!streamUid) {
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
    handle: users.handle, displayName: users.displayName,
  }).from(posts).innerJoin(users, eq(users.id, posts.authorId))
    .where(eq(posts.id, c.req.param("id"))).get();
  if (!post) return c.json({ error: "not found" }, 404);

  const cs = await db.select({
    id: comments.id, body: comments.body, parentId: comments.parentId, createdAt: comments.createdAt,
    handle: users.handle, displayName: users.displayName,
  }).from(comments).innerJoin(users, eq(users.id, comments.authorId))
    .where(eq(comments.postId, post.id)).orderBy(asc(comments.createdAt)).all();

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

r.post("/posts/:id/comments", requireAuth, async (c) => {
  const parsed = CommentCreate.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "invalid" }, 400);
  const db = createDb(c.env.DB);
  const post = await db.select().from(posts).where(eq(posts.id, c.req.param("id"))).get();
  if (!post) return c.json({ error: "not found" }, 404);
  const cid = id("c");
  await db.insert(comments).values({
    id: cid, postId: post.id, authorId: c.get("userId")!,
    parentId: parsed.data.parentId ?? null, body: parsed.data.body, createdAt: now(),
  });
  return c.json({ ok: true, id: cid });
});

r.post("/posts/:id/react", requireAuth, async (c) => {
  const parsed = ReactionCreate.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "invalid" }, 400);
  const db = createDb(c.env.DB);
  const post = await db.select().from(posts).where(eq(posts.id, c.req.param("id"))).get();
  if (!post) return c.json({ error: "not found" }, 404);
  const me = c.get("userId")!;
  const existing = await db.select().from(reactions)
    .where(and(eq(reactions.postId, post.id), eq(reactions.userId, me), eq(reactions.kind, parsed.data.kind))).get();
  if (existing) {
    await db.delete(reactions)
      .where(and(eq(reactions.postId, post.id), eq(reactions.userId, me), eq(reactions.kind, parsed.data.kind)));
    return c.json({ ok: true, state: "removed" });
  }
  await db.insert(reactions).values({ postId: post.id, userId: me, kind: parsed.data.kind, createdAt: now() });
  return c.json({ ok: true, state: "added" });
});

export default r;
