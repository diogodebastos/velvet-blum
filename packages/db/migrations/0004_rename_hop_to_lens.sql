-- Rename hop_history → lens_log to align with the "lens" verb used across the UI/API.
ALTER TABLE hop_history RENAME TO lens_log;
DROP INDEX IF EXISTS hop_history_user_time_idx;
CREATE INDEX lens_log_user_time_idx ON lens_log(user_id, last_at);
