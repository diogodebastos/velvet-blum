-- Group chat: unify 1:1 + groups under one conversations model.
-- Crypto stays end-to-end: per-recipient sealed-box envelopes.

ALTER TABLE conversations ADD COLUMN kind TEXT NOT NULL DEFAULT 'direct';
ALTER TABLE conversations ADD COLUMN title TEXT;
ALTER TABLE conversations ADD COLUMN creator_id TEXT REFERENCES users(id);

CREATE TABLE conversation_members (
  conversation_id TEXT NOT NULL REFERENCES conversations(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  joined_at INTEGER NOT NULL,
  left_at INTEGER,
  last_read_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (conversation_id, user_id)
);
CREATE INDEX conv_members_user_idx ON conversation_members(user_id, left_at);
CREATE INDEX conv_members_conv_idx ON conversation_members(conversation_id, left_at);

CREATE TABLE dm_envelopes (
  message_id TEXT NOT NULL REFERENCES dm_messages(id),
  recipient_id TEXT NOT NULL REFERENCES users(id),
  ciphertext TEXT NOT NULL,
  PRIMARY KEY (message_id, recipient_id)
);
CREATE INDEX dm_envelopes_recipient_idx ON dm_envelopes(recipient_id);

-- Backfill membership from existing 1:1 conversations.
-- last_read_at seeded with the conversation's most recent message timestamp so
-- existing threads don't show all historical messages as unread on first load.
INSERT INTO conversation_members (conversation_id, user_id, joined_at, left_at, last_read_at)
SELECT c.id, c.user_a_id, c.created_at, NULL,
       COALESCE((SELECT MAX(m.created_at) FROM dm_messages m WHERE m.conversation_id = c.id), 0)
FROM conversations c;
INSERT INTO conversation_members (conversation_id, user_id, joined_at, left_at, last_read_at)
SELECT c.id, c.user_b_id, c.created_at, NULL,
       COALESCE((SELECT MAX(m.created_at) FROM dm_messages m WHERE m.conversation_id = c.id), 0)
FROM conversations c;

-- Backfill envelopes:
--   ciphertext      → the OTHER user (recipient)
--   ciphertext_self → the sender's own copy
INSERT INTO dm_envelopes (message_id, recipient_id, ciphertext)
SELECT m.id,
       CASE WHEN m.sender_id = c.user_a_id THEN c.user_b_id ELSE c.user_a_id END,
       m.ciphertext
FROM dm_messages m JOIN conversations c ON c.id = m.conversation_id;

INSERT INTO dm_envelopes (message_id, recipient_id, ciphertext)
SELECT id, sender_id, ciphertext_self
FROM dm_messages WHERE ciphertext_self IS NOT NULL;
