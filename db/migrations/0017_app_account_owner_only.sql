-- 0017: the app role never needs direct access to account identity or credentials.
BEGIN;

DROP POLICY IF EXISTS app_account_self_access ON app_account;
CREATE POLICY app_account_owner_only ON app_account
  USING (false)
  WITH CHECK (false);

INSERT INTO schema_migrations(version)
VALUES ('0017_app_account_owner_only')
ON CONFLICT (version) DO NOTHING;

COMMIT;
