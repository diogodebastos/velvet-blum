import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { createDb, magicLinks, users } from "@vb/db";
import { MagicLinkRequest, SignupComplete, handleRe } from "@vb/schema";
import type { AppContext } from "../env";
import { token, now, id } from "../util";
import { createSession, setSessionCookie, clearSessionCookie, destroySession } from "../auth";
import { sendMagicLink } from "../email";
import { getCookie } from "hono/cookie";
import { rateLimit } from "../rate";

const r = new Hono<AppContext>();

r.post("/magic-link", rateLimit({ key: "magic", windowSec: 60 * 10, max: 5 }), async (c) => {
  const parsed = MagicLinkRequest.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "invalid email" }, 400);

  const t = token();
  const expiresAt = now() + 60 * 15;
  const db = createDb(c.env.DB);
  await db.insert(magicLinks).values({ token: t, email: parsed.data.email.toLowerCase(), expiresAt });

  const url = `${c.env.APP_ORIGIN}/auth/callback?token=${t}`;
  await sendMagicLink(c.env, parsed.data.email, url);
  return c.json({ ok: true });
});

r.get("/callback", async (c) => {
  const t = c.req.query("token");
  if (!t) return c.json({ error: "missing token" }, 400);
  const db = createDb(c.env.DB);
  const row = await db.select().from(magicLinks).where(eq(magicLinks.token, t)).get();
  if (!row || row.consumedAt || row.expiresAt < now()) {
    return c.json({ error: "invalid or expired" }, 400);
  }
  await db.update(magicLinks).set({ consumedAt: now() }).where(eq(magicLinks.token, t));

  const existing = await db.select().from(users).where(eq(users.email, row.email)).get();
  if (existing) {
    const sess = await createSession(c.env, existing.id);
    setSessionCookie(c, sess);
    return c.json({ ok: true, status: "signed_in", user: existing });
  }
  return c.json({ ok: true, status: "needs_profile", token: t, email: row.email });
});

r.post("/complete", async (c) => {
  const parsed = SignupComplete.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "invalid", details: parsed.error.flatten() }, 400);
  if (!handleRe.test(parsed.data.handle)) return c.json({ error: "bad handle" }, 400);

  const db = createDb(c.env.DB);
  const ml = await db.select().from(magicLinks).where(eq(magicLinks.token, parsed.data.token)).get();
  if (!ml || !ml.consumedAt) return c.json({ error: "invalid token" }, 400);

  const existing = await db.select().from(users).where(eq(users.email, ml.email)).get();
  if (existing) return c.json({ error: "already registered" }, 409);

  const handleTaken = await db.select().from(users).where(eq(users.handle, parsed.data.handle)).get();
  if (handleTaken) return c.json({ error: "handle taken" }, 409);

  const userId = id("u");
  await db.insert(users).values({
    id: userId,
    handle: parsed.data.handle,
    email: ml.email,
    displayName: parsed.data.displayName,
    bio: "",
    avatarKey: null,
    createdAt: now(),
  });
  const sess = await createSession(c.env, userId);
  setSessionCookie(c, sess);
  return c.json({ ok: true, userId });
});

r.post("/logout", async (c) => {
  const t = getCookie(c, "vb_session");
  if (t) await destroySession(c.env, t);
  clearSessionCookie(c);
  return c.json({ ok: true });
});

export default r;
