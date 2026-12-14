-- 0020: allow one owner to connect multiple Gmail sending addresses.
BEGIN;

ALTER TABLE account_gmail_credentials
  ADD COLUMN IF NOT EXISTS id uuid NOT NULL DEFAULT gen_random_uuid();

ALTER TABLE account_gmail_credentials
  DROP CONSTRAINT IF EXISTS account_gmail_credentials_pkey;

ALTER TABLE account_gmail_credentials
  ADD CONSTRAINT account_gmail_credentials_pkey PRIMARY KEY (id);

CREATE UNIQUE INDEX IF NOT EXISTS account_gmail_credentials_account_sender_unique
  ON account_gmail_credentials(account_id, sender_email);

CREATE INDEX IF NOT EXISTS account_gmail_credentials_account_created_idx
  ON account_gmail_credentials(account_id, created_at, id);

INSERT INTO schema_migrations(version)
VALUES ('0020_multiple_gmail_senders')
ON CONFLICT (version) DO NOTHING;

COMMIT;
