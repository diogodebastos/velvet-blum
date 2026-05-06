-- post lifecycle
ALTER TABLE posts ADD COLUMN edited_at INTEGER;
ALTER TABLE posts ADD COLUMN deleted_at INTEGER;
ALTER TABLE comments ADD COLUMN edited_at INTEGER;
ALTER TABLE comments ADD COLUMN deleted_at INTEGER;

-- notifications
CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL CHECK (kind IN ('follow','comment','react','report_resolved')),
  actor_id TEXT REFERENCES users(id),
  post_id TEXT REFERENCES posts(id),
  comment_id TEXT,
  created_at INTEGER NOT NULL,
  read_at INTEGER
);
CREATE INDEX notifications_user_time_idx ON notifications(user_id, created_at);
CREATE INDEX notifications_user_unread_idx ON notifications(user_id, read_at);

-- blocks (uni-directional: blocker hides blockee from feeds)
CREATE TABLE blocks (
  blocker_id TEXT NOT NULL REFERENCES users(id),
  blockee_id TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (blocker_id, blockee_id)
);
CREATE INDEX blocks_blocker_idx ON blocks(blocker_id);

-- reports (just an inbox; resolution out of scope)
CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL REFERENCES users(id),
  target_kind TEXT NOT NULL CHECK (target_kind IN ('user','post','comment')),
  target_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  resolved_at INTEGER
);
CREATE INDEX reports_open_idx ON reports(resolved_at, created_at);

-- saved lenses ("I keep coming back to ana's lens")
CREATE TABLE saved_lenses (
  user_id TEXT NOT NULL REFERENCES users(id),
  host_id TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, host_id)
);

-- followed tags ("I follow #architecture")
CREATE TABLE followed_tags (
  user_id TEXT NOT NULL REFERENCES users(id),
  tag TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, tag)
);
CREATE INDEX followed_tags_tag_idx ON followed_tags(tag);

-- hop history
CREATE TABLE hop_history (
  user_id TEXT NOT NULL REFERENCES users(id),
  host_id TEXT NOT NULL REFERENCES users(id),
  last_at INTEGER NOT NULL,
  count INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, host_id)
);
CREATE INDEX hop_history_user_time_idx ON hop_history(user_id, last_at);
