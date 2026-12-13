-- O-005: persist composition mode and per-send Reply-To in drafts.
BEGIN;

ALTER TABLE drafts
  ADD COLUMN IF NOT EXISTS composition_mode text NOT NULL DEFAULT 'individual',
  ADD COLUMN IF NOT EXISTS reply_to_email text NOT NULL DEFAULT '';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.drafts'::regclass
      AND conname = 'drafts_composition_mode_check'
  ) THEN
    ALTER TABLE drafts
      ADD CONSTRAINT drafts_composition_mode_check
      CHECK (composition_mode IN ('individual', 'bulk'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.drafts'::regclass
      AND conname = 'drafts_recipient_shape_check'
  ) THEN
    ALTER TABLE drafts
      ADD CONSTRAINT drafts_recipient_shape_check
      CHECK (
        (composition_mode = 'individual' AND cardinality(recipient_group_ids) = 0)
        OR
        (composition_mode = 'bulk' AND recipient_email IS NULL)
      );
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS email_templates_name_normalized_unique
  ON email_templates (lower(btrim(name)));

CREATE INDEX IF NOT EXISTS drafts_updated_at_idx
  ON drafts (updated_at DESC);

CREATE INDEX IF NOT EXISTS email_templates_updated_at_idx
  ON email_templates (updated_at DESC);

INSERT INTO schema_migrations(version) VALUES ('0005_composition_drafts_templates')
ON CONFLICT (version) DO NOTHING;

COMMIT;
