-- 0015: public email-code signup with a short-lived verification challenge.
BEGIN;

CREATE TABLE IF NOT EXISTS signup_verification_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  email_normalized text GENERATED ALWAYS AS (lower(btrim(email))) STORED,
  display_name text NOT NULL,
  password_hash text NOT NULL,
  code_hash char(64) NOT NULL,
  ip_hash char(64) NOT NULL,
  attempts smallint NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  expires_at timestamptz NOT NULL,
  last_sent_at timestamptz NOT NULL DEFAULT now(),
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT signup_verification_email_unique UNIQUE (email_normalized),
  CONSTRAINT signup_verification_expiry_after_creation CHECK (expires_at > created_at)
);
CREATE INDEX IF NOT EXISTS signup_verification_expiry_idx
  ON signup_verification_codes(expires_at);

INSERT INTO schema_migrations(version)
VALUES ('0015_public_email_code_signup')
ON CONFLICT (version) DO NOTHING;

COMMIT;
