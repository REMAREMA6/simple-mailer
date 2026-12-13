-- O-003 schema acceptance: sender identity and verification evidence are persisted.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'sender_config'
      AND column_name = 'sending_domain' AND data_type = 'text'
  ) THEN
    RAISE EXCEPTION 'O-003 missing sender_config.sending_domain';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'sender_config'
      AND column_name = 'verification_status' AND data_type = 'text'
  ) THEN
    RAISE EXCEPTION 'O-003 missing sender verification status';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'sender_config'
      AND column_name = 'verification_checked_at'
  ) THEN
    RAISE EXCEPTION 'O-003 missing provider verification timestamp';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.sender_config'::regclass
      AND conname = 'sender_config_verification_status_check'
      AND contype = 'c'
  ) THEN
    RAISE EXCEPTION 'O-003 missing verification status constraint';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.sender_config'::regclass
      AND conname = 'sender_config_verified_requires_both_check'
      AND contype = 'c'
  ) THEN
    RAISE EXCEPTION 'O-003 verified status must require domain and sender verification';
  END IF;
END $$;
