-- O-004 schema acceptance: contacts, reusable groups and occurrence membership are durable.
DO $$
BEGIN
  IF to_regclass('public.contacts') IS NULL
    OR to_regclass('public.recipient_groups') IS NULL
    OR to_regclass('public.group_members') IS NULL THEN
    RAISE EXCEPTION 'O-004 required recipient tables are missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.contacts'::regclass
      AND conname = 'contacts_email_unique' AND contype = 'u'
  ) THEN
    RAISE EXCEPTION 'O-004 contact email uniqueness must be case-normalized';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.group_members'::regclass
      AND conname = 'group_members_occurrence_unique' AND contype = 'u'
  ) THEN
    RAISE EXCEPTION 'O-004 group membership must preserve distinct occurrences';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.group_members'::regclass
      AND conname = 'group_members_position_unique' AND contype = 'u'
  ) THEN
    RAISE EXCEPTION 'O-004 group membership order must be deterministic';
  END IF;

  IF to_regclass('public.contacts_created_at_idx') IS NULL
    OR to_regclass('public.recipient_groups_created_at_idx') IS NULL
    OR to_regclass('public.group_members_contact_id_idx') IS NULL THEN
    RAISE EXCEPTION 'O-004 recipient browsing indexes are missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM schema_migrations WHERE version = '0004_recipient_management'
  ) THEN
    RAISE EXCEPTION 'O-004 migration version was not recorded';
  END IF;
END $$;
