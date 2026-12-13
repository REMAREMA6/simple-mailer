-- O-004: indexes for durable contact and group browsing.
BEGIN;

CREATE INDEX IF NOT EXISTS contacts_created_at_idx
  ON contacts (created_at DESC);

CREATE INDEX IF NOT EXISTS recipient_groups_created_at_idx
  ON recipient_groups (created_at DESC);

CREATE INDEX IF NOT EXISTS group_members_contact_id_idx
  ON group_members (contact_id);

INSERT INTO schema_migrations(version) VALUES ('0004_recipient_management')
ON CONFLICT (version) DO NOTHING;

COMMIT;
