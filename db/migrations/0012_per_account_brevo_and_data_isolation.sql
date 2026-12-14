-- 0012: move the single-account MVP to account-scoped data and Brevo credentials.
-- Existing rows are assigned to the sole legacy account; no customer data is discarded.
BEGIN;

DO $$
DECLARE
  owner_account_id uuid;
  table_name text;
BEGIN
  SELECT id INTO owner_account_id FROM app_account ORDER BY created_at, id LIMIT 1;
  IF owner_account_id IS NULL THEN
    RAISE EXCEPTION 'Cannot migrate tenant data before an owner account exists.';
  END IF;

  -- The original MVP intentionally allowed only one account. Remove that limit.
  ALTER TABLE app_account DROP CONSTRAINT IF EXISTS app_account_singleton;
  ALTER TABLE app_account DROP CONSTRAINT IF EXISTS app_account_singleton_key_check;
  ALTER TABLE app_account ADD COLUMN IF NOT EXISTS display_name text NOT NULL DEFAULT '';
  UPDATE app_account SET display_name = 'Rema Rema' WHERE display_name = '';

  FOREACH table_name IN ARRAY ARRAY[
    'sender_config','contacts','recipient_groups','group_members','email_templates',
    'drafts','send_operations','recipient_attempts','send_quota_usage',
    'suppression_entries','unsubscribe_tokens','unsubscribe_events','provider_webhook_events'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS account_id uuid', table_name);
    EXECUTE format('UPDATE %I SET account_id = $1 WHERE account_id IS NULL', table_name)
      USING owner_account_id;
    EXECUTE format(
      'ALTER TABLE %I ALTER COLUMN account_id SET DEFAULT nullif(current_setting(''app.account_id'', true), '''')::uuid',
      table_name
    );
    EXECUTE format('ALTER TABLE %I ALTER COLUMN account_id SET NOT NULL', table_name);
    EXECUTE format(
      'ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (account_id) REFERENCES app_account(id) ON DELETE CASCADE',
      table_name, table_name || '_account_id_fkey'
    );
  END LOOP;
END $$;

-- The legacy sender row used id=1 as a global singleton. Keep id=1 per account.
ALTER TABLE sender_config DROP CONSTRAINT IF EXISTS sender_config_pkey;
ALTER TABLE sender_config DROP CONSTRAINT IF EXISTS sender_config_id_check;
ALTER TABLE sender_config ADD CONSTRAINT sender_config_pkey PRIMARY KEY (account_id, id);
ALTER TABLE sender_config ADD CONSTRAINT sender_config_id_check CHECK (id = 1);

-- Enforce uniqueness within an account, not across unrelated customers.
ALTER TABLE contacts DROP CONSTRAINT IF EXISTS contacts_email_unique;
DROP INDEX IF EXISTS contacts_email_unique;
CREATE UNIQUE INDEX contacts_account_email_unique ON contacts(account_id, email_normalized);

DROP INDEX IF EXISTS email_templates_name_normalized_unique;
CREATE UNIQUE INDEX email_templates_account_name_unique ON email_templates(account_id, lower(btrim(name)));

DROP INDEX IF EXISTS suppression_one_active_per_email;
CREATE UNIQUE INDEX suppression_one_active_per_account_email
  ON suppression_entries(account_id, email_normalized) WHERE removed_at IS NULL;

-- Quota reservations and provider events are account-scoped.
ALTER TABLE send_quota_usage DROP CONSTRAINT IF EXISTS send_quota_usage_pkey;
ALTER TABLE send_quota_usage ADD CONSTRAINT send_quota_usage_pkey
  PRIMARY KEY (account_id, quota_day, quota_scope);

ALTER TABLE provider_webhook_events DROP CONSTRAINT IF EXISTS provider_webhook_events_event_fingerprint_key;
CREATE UNIQUE INDEX provider_webhook_events_account_fingerprint_unique
  ON provider_webhook_events(account_id, event_fingerprint);

-- Composite keys let child rows prove they belong to the same tenant as their parent.
ALTER TABLE contacts ADD CONSTRAINT contacts_account_id_id_unique UNIQUE (account_id, id);
ALTER TABLE recipient_groups ADD CONSTRAINT recipient_groups_account_id_id_unique UNIQUE (account_id, id);
ALTER TABLE send_operations ADD CONSTRAINT send_operations_account_id_id_unique UNIQUE (account_id, id);
ALTER TABLE recipient_attempts ADD CONSTRAINT recipient_attempts_account_id_id_unique UNIQUE (account_id, id);
ALTER TABLE group_members
  ADD CONSTRAINT group_members_account_group_fkey
  FOREIGN KEY (account_id, group_id) REFERENCES recipient_groups(account_id, id) ON DELETE CASCADE;
ALTER TABLE group_members
  ADD CONSTRAINT group_members_account_contact_fkey
  FOREIGN KEY (account_id, contact_id) REFERENCES contacts(account_id, id) ON DELETE RESTRICT;
ALTER TABLE recipient_attempts
  ADD CONSTRAINT recipient_attempts_account_operation_fkey
  FOREIGN KEY (account_id, operation_id) REFERENCES send_operations(account_id, id) ON DELETE RESTRICT;
ALTER TABLE unsubscribe_tokens
  ADD CONSTRAINT unsubscribe_tokens_account_attempt_fkey
  FOREIGN KEY (account_id, recipient_attempt_id) REFERENCES recipient_attempts(account_id, id) ON DELETE RESTRICT;
ALTER TABLE provider_webhook_events
  ADD CONSTRAINT provider_webhook_events_account_attempt_fkey
  FOREIGN KEY (account_id, recipient_attempt_id) REFERENCES recipient_attempts(account_id, id) ON DELETE RESTRICT;
ALTER TABLE unsubscribe_tokens ADD CONSTRAINT unsubscribe_tokens_account_id_id_unique UNIQUE (account_id, id);
ALTER TABLE unsubscribe_events
  ADD CONSTRAINT unsubscribe_events_account_token_fkey
  FOREIGN KEY (account_id, token_id) REFERENCES unsubscribe_tokens(account_id, id) ON DELETE RESTRICT;

CREATE TABLE IF NOT EXISTS account_brevo_credentials (
  account_id uuid PRIMARY KEY REFERENCES app_account(id) ON DELETE CASCADE,
  encrypted_api_key text NOT NULL,
  iv text NOT NULL,
  auth_tag text NOT NULL,
  key_version smallint NOT NULL DEFAULT 1 CHECK (key_version = 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- RLS is the backstop for every authenticated tenant-owned repository query.
DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'account_brevo_credentials','sender_config','contacts','recipient_groups','group_members',
    'email_templates','drafts','send_operations','recipient_attempts','send_quota_usage',
    'suppression_entries','unsubscribe_tokens','unsubscribe_events','provider_webhook_events'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', table_name || '_account_isolation', table_name);
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (account_id = nullif(current_setting(''app.account_id'', true), '''')::uuid) WITH CHECK (account_id = nullif(current_setting(''app.account_id'', true), '''')::uuid)',
      table_name || '_account_isolation', table_name
    );
  END LOOP;
END $$;

INSERT INTO schema_migrations(version) VALUES ('0012_per_account_brevo_and_data_isolation')
ON CONFLICT (version) DO NOTHING;

COMMIT;
