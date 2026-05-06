import { sqliteTable, text, integer, primaryKey, index, uniqueIndex } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  handle: text("handle").notNull(),
  email: text("email").notNull(),
  displayName: text("display_name").notNull(),
  bio: text("bio").notNull().default(""),
  avatarKey: text("avatar_key"),
  createdAt: integer("created_at").notNull(),
}, (t) => ({
  handleIdx: uniqueIndex("users_handle_idx").on(t.handle),
  emailIdx: uniqueIndex("users_email_idx").on(t.email),
}));

export const follows = sqliteTable("follows", {
  followerId: text("follower_id").notNull().references(() => users.id),
  followeeId: text("followee_id").notNull().references(() => users.id),
  createdAt: integer("created_at").notNull(),
}, (t) => ({
  pk: primaryKey({ columns: [t.followerId, t.followeeId] }),
  followerIdx: index("follows_follower_idx").on(t.followerId),
  followeeIdx: index("follows_followee_idx").on(t.followeeId),
}));

export const posts = sqliteTable("posts", {
  id: text("id").primaryKey(),
  authorId: text("author_id").notNull().references(() => users.id),
  kind: text("kind", { enum: ["photo", "text", "video"] }).notNull(),
  body: text("body").notNull().default(""),
  mediaKey: text("media_key"),
  streamUid: text("stream_uid"),
  createdAt: integer("created_at").notNull(),
}, (t) => ({
  authorTimeIdx: index("posts_author_time_idx").on(t.authorId, t.createdAt),
  timeIdx: index("posts_time_idx").on(t.createdAt),
}));

export const comments = sqliteTable("comments", {
  id: text("id").primaryKey(),
  postId: text("post_id").notNull().references(() => posts.id),
  authorId: text("author_id").notNull().references(() => users.id),
  parentId: text("parent_id"),
  body: text("body").notNull(),
  createdAt: integer("created_at").notNull(),
}, (t) => ({
  postTimeIdx: index("comments_post_time_idx").on(t.postId, t.createdAt),
}));

export const reactions = sqliteTable("reactions", {
  postId: text("post_id").notNull().references(() => posts.id),
  userId: text("user_id").notNull().references(() => users.id),
  kind: text("kind").notNull(),
  createdAt: integer("created_at").notNull(),
}, (t) => ({
  pk: primaryKey({ columns: [t.postId, t.userId, t.kind] }),
  postIdx: index("reactions_post_idx").on(t.postId),
}));

export const postTags = sqliteTable("post_tags", {
  postId: text("post_id").notNull().references(() => posts.id),
  tag: text("tag").notNull(),
}, (t) => ({
  pk: primaryKey({ columns: [t.postId, t.tag] }),
  tagIdx: index("post_tags_tag_idx").on(t.tag),
  postIdx: index("post_tags_post_idx").on(t.postId),
}));

export const magicLinks = sqliteTable("magic_links", {
  token: text("token").primaryKey(),
  email: text("email").notNull(),
  expiresAt: integer("expires_at").notNull(),
  consumedAt: integer("consumed_at"),
});

export type User = typeof users.$inferSelect;
export type Post = typeof posts.$inferSelect;
export type Comment = typeof comments.$inferSelect;
export type Reaction = typeof reactions.$inferSelect;
