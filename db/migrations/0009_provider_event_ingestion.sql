BEGIN;

ALTER TABLE recipient_attempts
  ADD COLUMN IF NOT EXISTS provider_event_at timestamptz,
  ADD COLUMN IF NOT EXISTS provider_event_type text;

CREATE TABLE IF NOT EXISTS provider_webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_fingerprint text NOT NULL UNIQUE,
  provider text NOT NULL CHECK (provider = 'brevo'),
  event_type text NOT NULL CHECK (event_type IN ('delivered', 'hard_bounce', 'soft_bounce')),
  provider_webhook_id text,
  provider_message_id text NOT NULL,
  email_normalized text NOT NULL,
  provider_event_at timestamptz NOT NULL,
  payload_digest text NOT NULL,
  recipient_attempt_id uuid NOT NULL REFERENCES recipient_attempts(id) ON DELETE RESTRICT,
  applied boolean NOT NULL DEFAULT false,
  received_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS provider_webhook_events_attempt_idx
  ON provider_webhook_events(recipient_attempt_id, provider_event_at DESC);

INSERT INTO schema_migrations(version) VALUES ('0009_provider_event_ingestion')
ON CONFLICT (version) DO NOTHING;

COMMIT;
