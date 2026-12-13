BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS unsubscribe_events_token_event_unique
  ON unsubscribe_events(token_id, event_type)
  WHERE token_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS unsubscribe_tokens_expiry_idx
  ON unsubscribe_tokens(expires_at)
  WHERE consumed_at IS NULL;

INSERT INTO schema_migrations(version) VALUES ('0008_unsubscribe_enforcement')
ON CONFLICT (version) DO NOTHING;

COMMIT;
