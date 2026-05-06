import { Hono } from "hono";
import type { AppContext } from "../env";

const r = new Hono<AppContext>();

r.get("/media/*", async (c) => {
  const key = c.req.path.replace(/^\/media\//, "");
  const obj = await c.env.MEDIA.get(key);
  if (!obj) return c.json({ error: "not found" }, 404);
  const headers = new Headers();
  if (obj.httpMetadata?.contentType) headers.set("content-type", obj.httpMetadata.contentType);
  headers.set("cache-control", "public, max-age=31536000, immutable");
  return new Response(obj.body, { headers });
});

export default r;
