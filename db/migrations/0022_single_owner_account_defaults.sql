-- 0022: keep legacy account ownership compatible with the single-owner runtime.
-- The app intentionally has one owner and does not set app.account_id per request.
-- Pin account-owned row defaults to that existing owner so ordinary repository
-- inserts continue to satisfy the ownership columns added in 0013.
BEGIN;

DO $$
DECLARE
  owner_account_id uuid;
  table_name text;
BEGIN
  SELECT id INTO owner_account_id FROM app_account ORDER BY created_at, id LIMIT 1;
  IF owner_account_id IS NULL THEN
    RAISE EXCEPTION 'Cannot configure single-owner defaults before an owner account exists.';
  END IF;

  FOREACH table_name IN ARRAY ARRAY[
    'sender_config','contacts','recipient_groups','group_members','email_templates',
    'drafts','send_operations','recipient_attempts','send_quota_usage',
    'suppression_entries','unsubscribe_tokens','unsubscribe_events','provider_webhook_events',
    'send_quota_reservations'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ALTER COLUMN account_id SET DEFAULT %L::uuid', table_name, owner_account_id);
  END LOOP;

  EXECUTE format('ALTER TABLE account_gmail_credentials ALTER COLUMN account_id SET DEFAULT %L::uuid', owner_account_id);
END $$;

INSERT INTO schema_migrations(version)
VALUES ('0022_single_owner_account_defaults')
ON CONFLICT (version) DO NOTHING;

COMMIT;
