-- 0023: preserve the global webhook idempotency key for the single-owner app.
BEGIN;

DROP INDEX IF EXISTS provider_webhook_events_account_fingerprint_unique;
CREATE UNIQUE INDEX IF NOT EXISTS provider_webhook_events_event_fingerprint_key
  ON provider_webhook_events(event_fingerprint);

INSERT INTO schema_migrations(version)
VALUES ('0023_single_owner_webhook_idempotency')
ON CONFLICT (version) DO NOTHING;

COMMIT;
