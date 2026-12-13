BEGIN;

ALTER TABLE send_operations
  ADD COLUMN IF NOT EXISTS reply_to_email_snapshot text NOT NULL DEFAULT '';

ALTER TABLE recipient_attempts
  ADD COLUMN IF NOT EXISTS lease_owner text;

CREATE TABLE IF NOT EXISTS send_quota_usage (
  quota_day date PRIMARY KEY,
  daily_limit integer NOT NULL CHECK (daily_limit > 0),
  reserved_count integer NOT NULL DEFAULT 0 CHECK (reserved_count >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (reserved_count <= daily_limit)
);

INSERT INTO schema_migrations(version) VALUES ('0007_durable_bulk_recovery')
ON CONFLICT (version) DO NOTHING;

COMMIT;
