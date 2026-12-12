-- Read-only structural checks for O-002. No production data is modified.
DO $$
DECLARE
  required_table text;
  required_tables text[] := ARRAY[
    'schema_migrations','app_account','contacts','recipient_groups','group_members',
    'email_templates','drafts','sender_config','send_operations','recipient_attempts',
    'suppression_entries','unsubscribe_tokens','unsubscribe_events','audit_events'
  ];
BEGIN
  FOREACH required_table IN ARRAY required_tables LOOP
    IF to_regclass(format('public.%I', required_table)) IS NULL THEN
      RAISE EXCEPTION 'O-002 missing required table: %', required_table;
    END IF;
  END LOOP;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'recipient_attempt_identity'
      AND conrelid = 'public.recipient_attempts'::regclass
      AND contype = 'u'
  ) THEN
    RAISE EXCEPTION 'O-002 missing unique recipient attempt identity constraint';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
      AND tablename = 'suppression_entries'
      AND indexname = 'suppression_one_active_per_email'
  ) THEN
    RAISE EXCEPTION 'O-002 missing active suppression uniqueness index';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'app_account_singleton'
      AND conrelid = 'public.app_account'::regclass
  ) THEN
    RAISE EXCEPTION 'O-002 missing single-account constraint';
  END IF;
END $$;
