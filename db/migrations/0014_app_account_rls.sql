-- 0014: prevent the application role from listing other customer accounts.
BEGIN;

ALTER TABLE app_account ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_account FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS app_account_self_access ON app_account;
CREATE POLICY app_account_self_access ON app_account
  USING (id = nullif(current_setting('app.account_id', true), '')::uuid)
  WITH CHECK (id = nullif(current_setting('app.account_id', true), '')::uuid);

INSERT INTO schema_migrations(version)
VALUES ('0014_app_account_rls')
ON CONFLICT (version) DO NOTHING;

COMMIT;
