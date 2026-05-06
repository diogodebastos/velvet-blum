import { Hono } from "hono";
import { createDb, magicLinks } from "@vb/db";
import type { AppContext } from "../env";
import { token, now } from "../util";

const r = new Hono<AppContext>();

r.post("/admin/invite", async (c) => {
  const expected = c.env.INVITE_SECRET;
  if (!expected) return c.json({ error: "invites disabled" }, 503);
  if (c.req.header("x-invite-secret") !== expected) {
    return c.json({ error: "forbidden" }, 403);
  }
  const body = await c.req.json().catch(() => ({})) as { email?: string };
  const email = (body.email ?? "").toLowerCase().trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return c.json({ error: "invalid email" }, 400);
  }
  const t = token();
  const expiresAt = now() + 60 * 60 * 24 * 14;
  const db = createDb(c.env.DB);
  await db.insert(magicLinks).values({ token: t, email, expiresAt });
  return c.json({
    ok: true,
    email,
    url: `${c.env.APP_ORIGIN}/auth/callback?token=${t}`,
    expiresAt,
  });
});

export default r;
