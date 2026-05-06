import { Hono } from "hono";
import { cors } from "hono/cors";
import type { AppContext } from "./env";
import { sessionMiddleware } from "./auth";
import auth from "./routes/auth";
import users from "./routes/users";
import feed from "./routes/feed";
import posts from "./routes/posts";
import media from "./routes/media";
import discover from "./routes/discover";
import admin from "./routes/admin";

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

app.notFound((c) => c.json({ error: "not found" }, 404));
app.onError((err, c) => {
  console.error(err);
  return c.json({ error: "server error" }, 500);
});

export default app;
