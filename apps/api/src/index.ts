import { Hono } from "hono";
import { cors } from "hono/cors";
import { lt } from "drizzle-orm";
import type { AppContext, Env } from "./env";
import { sessionMiddleware } from "./auth";
import { createDb, magicLinks } from "@vb/db";
import { now } from "./util";
import auth from "./routes/auth";
import users from "./routes/users";
import feed from "./routes/feed";
import posts from "./routes/posts";
import media from "./routes/media";
import discover from "./routes/discover";
import admin from "./routes/admin";
import notifications from "./routes/notifications";
import safety from "./routes/safety";
import curation from "./routes/curation";
import dm from "./routes/dm";
import events from "./routes/events";

export { ConversationDO } from "./dm/ConversationDO";
export { UserDO } from "./events/UserDO";

const app = new Hono<AppContext>();

app.use("*", async (c, next) => {
  const handler = cors({
    origin: c.env.APP_ORIGIN,
    credentials: true,
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["content-type"],
  });
  return handler(c, next);
});

app.use("*", sessionMiddleware);

app.get("/health", (c) => c.json({ ok: true }));

app.route("/auth", auth);
app.route("/", users);
app.route("/", feed);
app.route("/", posts);
app.route("/", media);
app.route("/", discover);
app.route("/", admin);
app.route("/", notifications);
app.route("/", safety);
app.route("/", curation);
app.route("/", dm);
app.route("/", events);

app.notFound((c) => c.json({ error: "not found" }, 404));
app.onError((err, c) => {
  console.error(err);
  return c.json({ error: "server error" }, 500);
});

export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledController, env: Env, _ctx: ExecutionContext): Promise<void> {
    const db = createDb(env.DB);
    const cutoff = now() - 60 * 60 * 24 * 30;
    await db.delete(magicLinks).where(lt(magicLinks.expiresAt, cutoff));
    console.log("cron: magic-link cleanup done");
  },
} satisfies ExportedHandler<Env>;
