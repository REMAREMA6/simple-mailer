-- Client account invitations: additive, repeatable migration.
-- Stores only token hashes; no account or existing business data is modified.
BEGIN;

CREATE TABLE IF NOT EXISTS account_signup_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  email_normalized text GENERATED ALWAYS AS (lower(btrim(email))) STORED,
  token_hash char(64) NOT NULL UNIQUE,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  revoked_at timestamptz,
  CONSTRAINT account_signup_invitation_email_nonempty CHECK (length(btrim(email)) > 0),
  CONSTRAINT account_signup_invitation_creator_nonempty CHECK (length(btrim(created_by)) > 0),
  CONSTRAINT account_signup_invitation_expiry_after_creation CHECK (expires_at > created_at),
  CONSTRAINT account_signup_invitation_terminal_state CHECK (consumed_at IS NULL OR revoked_at IS NULL)
);

CREATE INDEX IF NOT EXISTS account_signup_invitations_pending_expiry_idx
  ON account_signup_invitations(expires_at)
  WHERE consumed_at IS NULL AND revoked_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS account_signup_invitations_one_pending_per_email
  ON account_signup_invitations(email_normalized)
  WHERE consumed_at IS NULL AND revoked_at IS NULL;

INSERT INTO schema_migrations(version) VALUES ('0006_client_signup_invitations')
ON CONFLICT (version) DO NOTHING;

COMMIT;
