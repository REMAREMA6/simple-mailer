BEGIN;

ALTER TABLE send_quota_usage
  ADD COLUMN IF NOT EXISTS quota_scope text NOT NULL DEFAULT 'global';

ALTER TABLE send_quota_usage
  DROP CONSTRAINT IF EXISTS send_quota_usage_pkey;

ALTER TABLE send_quota_usage
  ADD CONSTRAINT send_quota_usage_pkey PRIMARY KEY (quota_day, quota_scope);

INSERT INTO schema_migrations(version) VALUES ('0010_quota_scope_isolation')
ON CONFLICT (version) DO NOTHING;

COMMIT;
