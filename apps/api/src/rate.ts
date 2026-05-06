import type { MiddlewareHandler } from "hono";
import type { AppContext } from "./env";
import { getCookie } from "hono/cookie";

interface RateOpts {
  key: string;
  windowSec: number;
  max: number;
}

export function rateLimit(opts: RateOpts): MiddlewareHandler<AppContext> {
  return async (c, next) => {
    const ident = c.get("userId") ?? getCookie(c, "vb_session") ?? c.req.header("cf-connecting-ip") ?? "anon";
    const bucket = `rl:${opts.key}:${ident}`;
    const cur = Number((await c.env.SESSIONS.get(bucket)) ?? 0);
    if (cur >= opts.max) {
      return c.json({ error: "rate limited" }, 429);
    }
    await c.env.SESSIONS.put(bucket, String(cur + 1), { expirationTtl: opts.windowSec });
    await next();
  };
}
