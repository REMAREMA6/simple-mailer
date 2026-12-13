-- O-005 schema acceptance: individual/bulk drafts and independent named templates.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'drafts'
      AND column_name = 'composition_mode' AND data_type = 'text'
  ) THEN
    RAISE EXCEPTION 'O-005 draft composition mode is missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'drafts'
      AND column_name = 'reply_to_email' AND data_type = 'text'
  ) THEN
    RAISE EXCEPTION 'O-005 per-send Reply-To is missing from drafts';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.drafts'::regclass
      AND conname = 'drafts_composition_mode_check' AND contype = 'c'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.drafts'::regclass
      AND conname = 'drafts_recipient_shape_check' AND contype = 'c'
  ) THEN
    RAISE EXCEPTION 'O-005 draft mode/recipient shape constraints are missing';
  END IF;

  IF to_regclass('public.email_templates_name_normalized_unique') IS NULL
    OR to_regclass('public.drafts_updated_at_idx') IS NULL
    OR to_regclass('public.email_templates_updated_at_idx') IS NULL THEN
    RAISE EXCEPTION 'O-005 draft/template indexes are missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM schema_migrations WHERE version = '0005_composition_drafts_templates'
  ) THEN
    RAISE EXCEPTION 'O-005 migration version was not recorded';
  END IF;
END $$;
