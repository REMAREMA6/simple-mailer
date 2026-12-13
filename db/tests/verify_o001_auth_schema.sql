-- O-001 schema acceptance: structural checks only; no account or session is created.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'app_account'
      AND column_name = 'password_hash' AND data_type = 'text'
  ) THEN
    RAISE EXCEPTION 'O-001 missing app_account.password_hash';
  END IF;

  IF to_regclass('public.auth_sessions') IS NULL THEN
    RAISE EXCEPTION 'O-001 missing auth_sessions';
  END IF;

  IF to_regclass('public.auth_login_attempts') IS NULL THEN
    RAISE EXCEPTION 'O-001 missing auth_login_attempts';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.app_account'::regclass
      AND conname = 'app_account_singleton' AND contype = 'u'
  ) THEN
    RAISE EXCEPTION 'O-001 single-account uniqueness must be enforced by the database';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.auth_sessions'::regclass
      AND conname = 'auth_sessions_token_hash_key' AND contype = 'u'
  ) THEN
    RAISE EXCEPTION 'O-001 session token hashes must be unique';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.auth_login_attempts'::regclass
      AND contype = 'p'
  ) THEN
    RAISE EXCEPTION 'O-001 login throttle key must be unique';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public' AND tablename = 'auth_sessions'
      AND indexname = 'auth_sessions_active_account_idx'
  ) THEN
    RAISE EXCEPTION 'O-001 missing active session lookup index';
  END IF;
END $$;
