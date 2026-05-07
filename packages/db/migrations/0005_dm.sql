-- E2E DM keys: per-user X25519 public key + passphrase-wrapped private key
CREATE TABLE user_keys (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  public_key TEXT NOT NULL,
  wrapped_priv_key TEXT NOT NULL,
  kdf_salt TEXT NOT NULL,
  kdf_params TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

-- 1:1 conversations. id is deterministic c_<userA>_<userB> with userAId < userBId
CREATE TABLE conversations (
  id TEXT PRIMARY KEY,
  user_a_id TEXT NOT NULL REFERENCES users(id),
  user_b_id TEXT NOT NULL REFERENCES users(id),
  last_message_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX conversations_user_a_idx ON conversations(user_a_id, last_message_at);
CREATE INDEX conversations_user_b_idx ON conversations(user_b_id, last_message_at);

-- DM messages. ciphertext is sealed-box for recipient; ciphertext_self is sealed-box
-- for sender's own pubkey so sender can read own history.
CREATE TABLE dm_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id),
  sender_id TEXT NOT NULL REFERENCES users(id),
  ciphertext TEXT NOT NULL,
  ciphertext_self TEXT,
  created_at INTEGER NOT NULL,
  read_at INTEGER
);
CREATE INDEX dm_messages_conv_time_idx ON dm_messages(conversation_id, created_at);
