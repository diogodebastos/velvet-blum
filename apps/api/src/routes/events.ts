import { Hono } from "hono";
import type { AppContext } from "../env";
import { requireAuth } from "../auth";
import { signWsToken, verifyWsToken } from "../util";

const r = new Hono<AppContext>();

// Reuse the WS token scheme; scope is the literal string "events".
const SCOPE = "events";

r.get("/events/ws-token", requireAuth, async (c) => {
  const me = c.get("userId")!;
  const t = await signWsToken(c.env.SESSION_SECRET, me, SCOPE);
  return c.json({ token: t });
});

r.get("/events/ws", async (c) => {
  if (c.req.header("upgrade") !== "websocket") return c.json({ error: "expected websocket" }, 426);
  const t = c.req.query("t");
  if (!t) return c.json({ error: "missing token" }, 401);
  const v = await verifyWsToken(c.env.SESSION_SECRET, t);
  if (!v || v.conversationId !== SCOPE) return c.json({ error: "invalid token" }, 401);

  const stub = c.env.USER.get(c.env.USER.idFromName(v.userId));
  return stub.fetch(c.req.raw);
});

export default r;
