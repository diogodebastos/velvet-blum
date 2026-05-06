CREATE TABLE users (
  id TEXT PRIMARY KEY,
  handle TEXT NOT NULL,
  email TEXT NOT NULL,
  display_name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  avatar_key TEXT,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX users_handle_idx ON users(handle);
CREATE UNIQUE INDEX users_email_idx ON users(email);

CREATE TABLE follows (
  follower_id TEXT NOT NULL REFERENCES users(id),
  followee_id TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (follower_id, followee_id)
);
CREATE INDEX follows_follower_idx ON follows(follower_id);
CREATE INDEX follows_followee_idx ON follows(followee_id);

CREATE TABLE posts (
  id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL CHECK (kind IN ('photo','text','video')),
  body TEXT NOT NULL DEFAULT '',
  media_key TEXT,
  stream_uid TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX posts_author_time_idx ON posts(author_id, created_at);
CREATE INDEX posts_time_idx ON posts(created_at);

CREATE TABLE comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES posts(id),
  author_id TEXT NOT NULL REFERENCES users(id),
  parent_id TEXT,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX comments_post_time_idx ON comments(post_id, created_at);

CREATE TABLE reactions (
  post_id TEXT NOT NULL REFERENCES posts(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (post_id, user_id, kind)
);
CREATE INDEX reactions_post_idx ON reactions(post_id);

CREATE TABLE magic_links (
  token TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  consumed_at INTEGER
);
