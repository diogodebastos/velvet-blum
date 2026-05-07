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
  editedAt: integer("edited_at"),
  deletedAt: integer("deleted_at"),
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
  editedAt: integer("edited_at"),
  deletedAt: integer("deleted_at"),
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

export const notifications = sqliteTable("notifications", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  kind: text("kind", { enum: ["follow", "comment", "react", "report_resolved"] }).notNull(),
  actorId: text("actor_id").references(() => users.id),
  postId: text("post_id").references(() => posts.id),
  commentId: text("comment_id"),
  createdAt: integer("created_at").notNull(),
  readAt: integer("read_at"),
}, (t) => ({
  userTimeIdx: index("notifications_user_time_idx").on(t.userId, t.createdAt),
  userUnreadIdx: index("notifications_user_unread_idx").on(t.userId, t.readAt),
}));

export const blocks = sqliteTable("blocks", {
  blockerId: text("blocker_id").notNull().references(() => users.id),
  blockeeId: text("blockee_id").notNull().references(() => users.id),
  createdAt: integer("created_at").notNull(),
}, (t) => ({
  pk: primaryKey({ columns: [t.blockerId, t.blockeeId] }),
  blockerIdx: index("blocks_blocker_idx").on(t.blockerId),
}));

export const reports = sqliteTable("reports", {
  id: text("id").primaryKey(),
  reporterId: text("reporter_id").notNull().references(() => users.id),
  targetKind: text("target_kind", { enum: ["user", "post", "comment"] }).notNull(),
  targetId: text("target_id").notNull(),
  reason: text("reason").notNull(),
  createdAt: integer("created_at").notNull(),
  resolvedAt: integer("resolved_at"),
}, (t) => ({
  openIdx: index("reports_open_idx").on(t.resolvedAt, t.createdAt),
}));

export const savedLenses = sqliteTable("saved_lenses", {
  userId: text("user_id").notNull().references(() => users.id),
  hostId: text("host_id").notNull().references(() => users.id),
  createdAt: integer("created_at").notNull(),
}, (t) => ({
  pk: primaryKey({ columns: [t.userId, t.hostId] }),
}));

export const followedTags = sqliteTable("followed_tags", {
  userId: text("user_id").notNull().references(() => users.id),
  tag: text("tag").notNull(),
  createdAt: integer("created_at").notNull(),
}, (t) => ({
  pk: primaryKey({ columns: [t.userId, t.tag] }),
  tagIdx: index("followed_tags_tag_idx").on(t.tag),
}));

export const lensLog = sqliteTable("lens_log", {
  userId: text("user_id").notNull().references(() => users.id),
  hostId: text("host_id").notNull().references(() => users.id),
  lastAt: integer("last_at").notNull(),
  count: integer("count").notNull().default(1),
}, (t) => ({
  pk: primaryKey({ columns: [t.userId, t.hostId] }),
  userTimeIdx: index("lens_log_user_time_idx").on(t.userId, t.lastAt),
}));

export const userKeys = sqliteTable("user_keys", {
  userId: text("user_id").primaryKey().references(() => users.id),
  publicKey: text("public_key").notNull(),
  wrappedPrivKey: text("wrapped_priv_key").notNull(),
  kdfSalt: text("kdf_salt").notNull(),
  kdfParams: text("kdf_params").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const conversations = sqliteTable("conversations", {
  id: text("id").primaryKey(),
  kind: text("kind", { enum: ["direct", "group"] }).notNull().default("direct"),
  title: text("title"),
  creatorId: text("creator_id").references(() => users.id),
  userAId: text("user_a_id").notNull().references(() => users.id),
  userBId: text("user_b_id").notNull().references(() => users.id),
  lastMessageAt: integer("last_message_at"),
  createdAt: integer("created_at").notNull(),
}, (t) => ({
  userAIdx: index("conversations_user_a_idx").on(t.userAId, t.lastMessageAt),
  userBIdx: index("conversations_user_b_idx").on(t.userBId, t.lastMessageAt),
}));

export const conversationMembers = sqliteTable("conversation_members", {
  conversationId: text("conversation_id").notNull().references(() => conversations.id),
  userId: text("user_id").notNull().references(() => users.id),
  joinedAt: integer("joined_at").notNull(),
  leftAt: integer("left_at"),
  lastReadAt: integer("last_read_at").notNull().default(0),
}, (t) => ({
  pk: primaryKey({ columns: [t.conversationId, t.userId] }),
  userIdx: index("conv_members_user_idx").on(t.userId, t.leftAt),
  convIdx: index("conv_members_conv_idx").on(t.conversationId, t.leftAt),
}));

export const dmMessages = sqliteTable("dm_messages", {
  id: text("id").primaryKey(),
  conversationId: text("conversation_id").notNull().references(() => conversations.id),
  senderId: text("sender_id").notNull().references(() => users.id),
  ciphertext: text("ciphertext").notNull(),
  ciphertextSelf: text("ciphertext_self"),
  createdAt: integer("created_at").notNull(),
  readAt: integer("read_at"),
}, (t) => ({
  convTimeIdx: index("dm_messages_conv_time_idx").on(t.conversationId, t.createdAt),
}));

export const dmEnvelopes = sqliteTable("dm_envelopes", {
  messageId: text("message_id").notNull().references(() => dmMessages.id),
  recipientId: text("recipient_id").notNull().references(() => users.id),
  ciphertext: text("ciphertext").notNull(),
}, (t) => ({
  pk: primaryKey({ columns: [t.messageId, t.recipientId] }),
  recipientIdx: index("dm_envelopes_recipient_idx").on(t.recipientId),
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
