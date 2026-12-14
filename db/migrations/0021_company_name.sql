-- 0021: store the single owner's company name separately from the sender display name.
BEGIN;

ALTER TABLE sender_config
  ADD COLUMN IF NOT EXISTS company_name text NOT NULL DEFAULT '';

INSERT INTO schema_migrations(version)
VALUES ('0021_company_name')
ON CONFLICT (version) DO NOTHING;

COMMIT;
