-- O-003: sender identity and provider-verification evidence.
-- The configured sender is not considered verified until refreshed from Brevo.
BEGIN;

ALTER TABLE sender_config
  ADD COLUMN IF NOT EXISTS sending_domain text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS brevo_sender_id bigint,
  ADD COLUMN IF NOT EXISTS verification_checked_at timestamptz,
  ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'not_checked',
  ADD COLUMN IF NOT EXISTS verification_error text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.sender_config'::regclass
      AND conname = 'sender_config_verification_status_check'
  ) THEN
    ALTER TABLE sender_config
      ADD CONSTRAINT sender_config_verification_status_check
      CHECK (verification_status IN ('not_checked', 'verified', 'incomplete', 'unavailable'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.sender_config'::regclass
      AND conname = 'sender_config_verified_requires_both_check'
  ) THEN
    ALTER TABLE sender_config
      ADD CONSTRAINT sender_config_verified_requires_both_check
      CHECK (verification_status <> 'verified' OR (domain_verified AND sender_verified));
  END IF;
END $$;

INSERT INTO schema_migrations(version) VALUES ('0003_sender_identity')
ON CONFLICT (version) DO NOTHING;

COMMIT;
