-- Short-lived hand-offs from the Vercel site to one GitHub Actions sender run.
-- Raw dispatch/session tokens are never persisted.
CREATE TABLE IF NOT EXISTS github_runner_batches (
  id uuid PRIMARY KEY,
  operation_id uuid NOT NULL REFERENCES send_operations(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES app_account(id) ON DELETE CASCADE,
  sender_credential_id uuid NOT NULL REFERENCES account_gmail_credentials(id) ON DELETE RESTRICT,
  attempt_ids uuid[] NOT NULL,
  payload jsonb NOT NULL,
  dispatch_token_hash text NOT NULL UNIQUE,
  dispatch_token_expires_at timestamptz NOT NULL,
  claimed_at timestamptz,
  session_token_hash text UNIQUE,
  session_token_expires_at timestamptz,
  status text NOT NULL DEFAULT 'dispatched'
    CHECK (status IN ('dispatched', 'claimed', 'completed', 'failed', 'expired')),
  workflow_run_id bigint,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  CHECK (cardinality(attempt_ids) > 0)
);

CREATE INDEX IF NOT EXISTS github_runner_batches_pending_idx
  ON github_runner_batches (created_at, id)
  WHERE status IN ('dispatched', 'claimed');

CREATE INDEX IF NOT EXISTS github_runner_batches_operation_idx
  ON github_runner_batches (operation_id, created_at);
