import { Hono } from "hono";
import { eq, and } from "drizzle-orm";
import { createDb, blocks, reports, users } from "@vb/db";
import type { AppContext } from "../env";
import { requireAuth } from "../auth";
import { id, now } from "../util";

const r = new Hono<AppContext>();

r.post("/block/:handle", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const target = await db.select().from(users).where(eq(users.handle, c.req.param("handle"))).get();
  if (!target) return c.json({ error: "not found" }, 404);
  const me = c.get("userId")!;
  if (target.id === me) return c.json({ error: "cannot block self" }, 400);
  await db.insert(blocks).values({ blockerId: me, blockeeId: target.id, createdAt: now() }).onConflictDoNothing();
  return c.json({ ok: true });
});

r.delete("/block/:handle", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const target = await db.select().from(users).where(eq(users.handle, c.req.param("handle"))).get();
  if (!target) return c.json({ error: "not found" }, 404);
  await db.delete(blocks).where(and(
    eq(blocks.blockerId, c.get("userId")!),
    eq(blocks.blockeeId, target.id),
  ));
  return c.json({ ok: true });
});

r.get("/me/blocks", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const rows = await db.select({
    id: users.id, handle: users.handle, displayName: users.displayName,
  })
    .from(blocks).innerJoin(users, eq(users.id, blocks.blockeeId))
    .where(eq(blocks.blockerId, c.get("userId")!)).all();
  return c.json({ blocks: rows });
});

r.post("/report", requireAuth, async (c) => {
  const json = await c.req.json().catch(() => ({})) as Record<string, unknown>;
  const targetKind = String(json.targetKind ?? "");
  const targetId = String(json.targetId ?? "");
  const reason = String(json.reason ?? "").slice(0, 500);
  if (!["user", "post", "comment"].includes(targetKind)) return c.json({ error: "bad targetKind" }, 400);
  if (!targetId || !reason) return c.json({ error: "missing fields" }, 400);
  const db = createDb(c.env.DB);
  await db.insert(reports).values({
    id: id("r"), reporterId: c.get("userId")!,
    targetKind: targetKind as "user" | "post" | "comment",
    targetId, reason, createdAt: now(),
  });
  return c.json({ ok: true });
});

export default r;
