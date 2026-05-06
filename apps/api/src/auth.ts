import type { MiddlewareHandler } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import type { AppContext, Env } from "./env";
import { token } from "./util";

const COOKIE = "vb_session";
const TTL_SECONDS = 60 * 60 * 24 * 30;

export async function createSession(env: Env, userId: string): Promise<string> {
  const t = token();
  await env.SESSIONS.put(`s:${t}`, userId, { expirationTtl: TTL_SECONDS });
  return t;
}

export async function destroySession(env: Env, t: string): Promise<void> {
  await env.SESSIONS.delete(`s:${t}`);
}

export async function userIdFromToken(env: Env, t: string | undefined): Promise<string | null> {
  if (!t) return null;
  return await env.SESSIONS.get(`s:${t}`);
}

export function setSessionCookie(c: Parameters<MiddlewareHandler<AppContext>>[0], t: string) {
  setCookie(c, COOKIE, t, {
    httpOnly: true,
    sameSite: "Lax",
    secure: c.req.url.startsWith("https://"),
    path: "/",
    maxAge: TTL_SECONDS,
  });
}

export function clearSessionCookie(c: Parameters<MiddlewareHandler<AppContext>>[0]) {
  deleteCookie(c, COOKIE, { path: "/" });
}

export const sessionMiddleware: MiddlewareHandler<AppContext> = async (c, next) => {
  const t = getCookie(c, COOKIE);
  const userId = await userIdFromToken(c.env, t);
  if (userId) c.set("userId", userId);
  await next();
};

export const requireAuth: MiddlewareHandler<AppContext> = async (c, next) => {
  if (!c.get("userId")) return c.json({ error: "unauthorized" }, 401);
  await next();
};
