-- O-001: single-account credentials, server-side sessions and durable login throttling.
-- Additive and repeatable; no existing account or business data is removed.
BEGIN;

ALTER TABLE app_account
  ADD COLUMN IF NOT EXISTS password_hash text,
  ADD COLUMN IF NOT EXISTS password_changed_at timestamptz;

CREATE TABLE IF NOT EXISTS auth_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES app_account(id) ON DELETE CASCADE,
  token_hash char(64) NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  user_agent text,
  CONSTRAINT auth_sessions_expiry_after_creation CHECK (expires_at > created_at)
);
CREATE INDEX IF NOT EXISTS auth_sessions_active_account_idx
  ON auth_sessions(account_id, expires_at)
  WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS auth_sessions_expiry_idx
  ON auth_sessions(expires_at);

CREATE TABLE IF NOT EXISTS auth_login_attempts (
  email_normalized text NOT NULL,
  ip_hash char(64) NOT NULL,
  failed_attempts integer NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
  window_started_at timestamptz NOT NULL DEFAULT now(),
  blocked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (email_normalized, ip_hash)
);
CREATE INDEX IF NOT EXISTS auth_login_attempts_blocked_idx
  ON auth_login_attempts(blocked_until)
  WHERE blocked_until IS NOT NULL;

INSERT INTO schema_migrations(version) VALUES ('0002_authentication')
ON CONFLICT (version) DO NOTHING;

COMMIT;
