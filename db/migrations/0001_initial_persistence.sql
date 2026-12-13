-- O-002: additive, versioned Neon persistence foundation.
-- Safe to apply repeatedly. Never drops or rewrites existing application data.
BEGIN;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app_account (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton_key smallint NOT NULL DEFAULT 1 CHECK (singleton_key = 1),
  email text NOT NULL,
  email_normalized text GENERATED ALWAYS AS (lower(btrim(email))) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT app_account_singleton UNIQUE (singleton_key),
  CONSTRAINT app_account_email_nonempty CHECK (length(btrim(email)) > 0),
  CONSTRAINT app_account_email_unique UNIQUE (email_normalized)
);

CREATE TABLE IF NOT EXISTS contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  email_normalized text GENERATED ALWAYS AS (lower(btrim(email))) STORED,
  display_name text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT contacts_email_nonempty CHECK (length(btrim(email)) > 0),
  CONSTRAINT contacts_email_unique UNIQUE (email_normalized)
);

CREATE TABLE IF NOT EXISTS recipient_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  source_kind text NOT NULL DEFAULT 'manual'
    CHECK (source_kind IN ('manual', 'csv_import', 'derived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recipient_groups_name_nonempty CHECK (length(btrim(name)) > 0)
);

-- Membership rows are occurrences, not unique contacts: allowed duplicate
-- import occurrences can be retained independently without mutating contacts.
CREATE TABLE IF NOT EXISTS group_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES recipient_groups(id) ON DELETE CASCADE,
  contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE RESTRICT,
  occurrence_key uuid NOT NULL DEFAULT gen_random_uuid(),
  position integer NOT NULL CHECK (position >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT group_members_occurrence_unique UNIQUE (group_id, occurrence_key),
  CONSTRAINT group_members_position_unique UNIQUE (group_id, position)
);

CREATE TABLE IF NOT EXISTS email_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  subject text NOT NULL DEFAULT '',
  body_text text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT email_templates_name_nonempty CHECK (length(btrim(name)) > 0)
);

CREATE TABLE IF NOT EXISTS drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject text NOT NULL DEFAULT '',
  body_text text NOT NULL DEFAULT '',
  recipient_email text,
  recipient_group_ids uuid[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sender_config (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  display_name text NOT NULL DEFAULT '',
  sender_email text NOT NULL DEFAULT '',
  reply_to_email text NOT NULL DEFAULT '',
  domain_verified boolean NOT NULL DEFAULT false,
  sender_verified boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS send_operations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'running', 'completed', 'partial', 'cancelled', 'failed')),
  subject_snapshot text NOT NULL,
  body_snapshot text NOT NULL,
  recipient_total integer NOT NULL DEFAULT 0 CHECK (recipient_total >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz
);

CREATE TABLE IF NOT EXISTS recipient_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operation_id uuid NOT NULL REFERENCES send_operations(id) ON DELETE RESTRICT,
  occurrence_key uuid NOT NULL,
  contact_id uuid REFERENCES contacts(id) ON DELETE SET NULL,
  recipient_email text NOT NULL,
  recipient_email_normalized text GENERATED ALWAYS AS (lower(btrim(recipient_email))) STORED,
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'submitting', 'accepted', 'delivered', 'failed', 'not_attempted', 'unknown', 'bounced')),
  provider_message_id text,
  failure_reason text,
  lease_expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recipient_attempt_identity UNIQUE (operation_id, occurrence_key),
  CONSTRAINT recipient_attempt_email_nonempty CHECK (length(btrim(recipient_email)) > 0)
);

CREATE INDEX IF NOT EXISTS recipient_attempts_operation_status_idx
  ON recipient_attempts(operation_id, status);
CREATE INDEX IF NOT EXISTS recipient_attempts_provider_message_idx
  ON recipient_attempts(provider_message_id) WHERE provider_message_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS suppression_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  email_normalized text GENERATED ALWAYS AS (lower(btrim(email))) STORED,
  reason text NOT NULL CHECK (reason IN ('unsubscribe', 'manual', 'bounce', 'complaint', 'other')),
  source text NOT NULL DEFAULT 'user',
  created_at timestamptz NOT NULL DEFAULT now(),
  removed_at timestamptz,
  removed_reason text,
  CONSTRAINT suppression_email_nonempty CHECK (length(btrim(email)) > 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS suppression_one_active_per_email
  ON suppression_entries(email_normalized) WHERE removed_at IS NULL;

CREATE TABLE IF NOT EXISTS unsubscribe_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_attempt_id uuid REFERENCES recipient_attempts(id) ON DELETE RESTRICT,
  email text NOT NULL,
  email_normalized text GENERATED ALWAYS AS (lower(btrim(email))) STORED,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT unsubscribe_email_nonempty CHECK (length(btrim(email)) > 0)
);

CREATE TABLE IF NOT EXISTS unsubscribe_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_id uuid REFERENCES unsubscribe_tokens(id) ON DELETE RESTRICT,
  email_normalized text NOT NULL,
  event_type text NOT NULL CHECK (event_type IN ('confirmation_viewed', 'unsubscribed')),
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_type text NOT NULL CHECK (actor_type IN ('account', 'system', 'provider', 'recipient')),
  actor_id text,
  event_type text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_events_entity_idx
  ON audit_events(entity_type, entity_id, occurred_at DESC);

INSERT INTO schema_migrations(version) VALUES ('0001_initial_persistence')
ON CONFLICT (version) DO NOTHING;

COMMIT;
