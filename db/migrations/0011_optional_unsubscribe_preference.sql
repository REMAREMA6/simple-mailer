BEGIN;
ALTER TABLE send_operations ADD COLUMN IF NOT EXISTS include_unsubscribe_link boolean NOT NULL DEFAULT true;
ALTER TABLE drafts ADD COLUMN IF NOT EXISTS include_unsubscribe_link boolean NOT NULL DEFAULT false;
INSERT INTO schema_migrations(version) VALUES ('0011_optional_unsubscribe_preference') ON CONFLICT (version) DO NOTHING;
COMMIT;
