-- O-001 invitation schema acceptance: structural checks only; no account or invitation is created.
DO $$
BEGIN
  IF to_regclass('public.account_signup_invitations') IS NULL THEN
    RAISE EXCEPTION 'O-001 missing account_signup_invitations';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'account_signup_invitations'
      AND column_name = 'email_normalized' AND is_generated = 'ALWAYS'
  ) THEN
    RAISE EXCEPTION 'O-001 invitation email must be normalized by the database';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.account_signup_invitations'::regclass
      AND conname = 'account_signup_invitations_token_hash_key' AND contype = 'u'
  ) THEN
    RAISE EXCEPTION 'O-001 invitation token hashes must be unique';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public' AND tablename = 'account_signup_invitations'
      AND indexname = 'account_signup_invitations_one_pending_per_email'
  ) THEN
    RAISE EXCEPTION 'O-001 only one pending invitation per email must be allowed';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.account_signup_invitations'::regclass
      AND conname = 'account_signup_invitation_expiry_after_creation' AND contype = 'c'
  ) THEN
    RAISE EXCEPTION 'O-001 invitation expiry must follow creation';
  END IF;
END $$;
