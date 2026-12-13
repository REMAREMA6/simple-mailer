-- O-002: create an isolated acceptance record in one committed transaction.
-- The workflow verifies it from fresh connections, tests a committed state transition,
-- checks unique attempt identity, and removes only these generated test records.
\set ON_ERROR_STOP on

BEGIN;

INSERT INTO send_operations (
  id, status, subject_snapshot, body_snapshot, recipient_total
) VALUES (
  :'operation_id'::uuid, 'queued', 'O-002 persistence probe', 'temporary acceptance record', 1
);

INSERT INTO recipient_attempts (
  operation_id, occurrence_key, recipient_email, status
) VALUES (
  :'operation_id'::uuid, :'occurrence_key'::uuid, 'o002-probe@example.invalid', 'queued'
);

COMMIT;

-- A repeated occurrence for the same operation must not create a second attempt.
INSERT INTO recipient_attempts (
  operation_id, occurrence_key, recipient_email, status
) VALUES (
  :'operation_id'::uuid, :'occurrence_key'::uuid, 'o002-probe@example.invalid', 'queued'
)
ON CONFLICT (operation_id, occurrence_key) DO NOTHING;

SELECT 1 / CASE WHEN count(*) = 1 THEN 1 ELSE 0 END
FROM recipient_attempts
WHERE operation_id = :'operation_id'::uuid
  AND occurrence_key = :'occurrence_key'::uuid;
