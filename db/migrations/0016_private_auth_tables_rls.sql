-- 0016: keep authentication, invitation, verification and audit records out of tenant app access.
BEGIN;

DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'auth_sessions','auth_login_attempts','account_signup_invitations',
    'signup_verification_codes','audit_events'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', table_name);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', table_name || '_owner_only', table_name);
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (false) WITH CHECK (false)',
      table_name || '_owner_only', table_name
    );
  END LOOP;
END $$;

INSERT INTO schema_migrations(version)
VALUES ('0016_private_auth_tables_rls')
ON CONFLICT (version) DO NOTHING;

COMMIT;
