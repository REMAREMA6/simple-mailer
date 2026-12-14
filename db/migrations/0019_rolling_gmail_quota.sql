-- 0019: rolling 24-hour quota reservations for Gmail sends.
-- Each claim reserves one send against a sender-specific quota scope.
BEGIN;

CREATE TABLE IF NOT EXISTS send_quota_reservations (
  account_id uuid NOT NULL DEFAULT nullif(current_setting('app.account_id', true), '')::uuid
    REFERENCES app_account(id) ON DELETE CASCADE,
  attempt_id uuid NOT NULL,
  quota_scope text NOT NULL,
  reserved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, attempt_id),
  CONSTRAINT send_quota_reservations_attempt_fkey
    FOREIGN KEY (account_id, attempt_id)
    REFERENCES recipient_attempts(account_id, id) ON DELETE CASCADE,
  CONSTRAINT send_quota_reservations_scope_nonempty CHECK (length(btrim(quota_scope)) > 0)
);

CREATE INDEX IF NOT EXISTS send_quota_reservations_window_idx
  ON send_quota_reservations(account_id, quota_scope, reserved_at);

ALTER TABLE send_quota_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE send_quota_reservations FORCE ROW LEVEL SECURITY;
CREATE POLICY send_quota_reservations_account_isolation
  ON send_quota_reservations
  USING (account_id = nullif(current_setting('app.account_id', true), '')::uuid)
  WITH CHECK (account_id = nullif(current_setting('app.account_id', true), '')::uuid);

INSERT INTO schema_migrations(version)
VALUES ('0019_rolling_gmail_quota')
ON CONFLICT (version) DO NOTHING;

COMMIT;
