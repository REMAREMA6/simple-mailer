-- 0012: per-account Gmail SMTP credentials.
-- App Passwords are encrypted by the application before they reach this table.
BEGIN;

CREATE TABLE IF NOT EXISTS account_gmail_credentials (
  account_id uuid PRIMARY KEY REFERENCES app_account(id) ON DELETE CASCADE,
  sender_email text NOT NULL,
  encrypted_app_password text NOT NULL,
  iv text NOT NULL,
  auth_tag text NOT NULL,
  key_version smallint NOT NULL DEFAULT 1 CHECK (key_version = 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT account_gmail_sender_email_nonempty CHECK (length(btrim(sender_email)) > 0)
);

CREATE INDEX IF NOT EXISTS account_gmail_credentials_sender_email_idx
  ON account_gmail_credentials(lower(btrim(sender_email)));

INSERT INTO schema_migrations(version)
VALUES ('0012_account_gmail_credentials')
ON CONFLICT (version) DO NOTHING;

COMMIT;
