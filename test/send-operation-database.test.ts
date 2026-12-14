import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool, type PoolClient } from "pg";
import { PostgresSendOperationRepository } from "../src/send-operation-repository.js";

const databaseUrl = process.env.DATABASE_URL;

async function setTestAccount(client: PoolClient): Promise<void> {
  const account = await client.query<{ id: string }>(
    "SELECT id FROM app_account ORDER BY created_at, id LIMIT 1"
  );
  const accountId = account.rows[0]?.id;
  if (!accountId) throw new Error("The isolated Neon test database needs an existing owner account.");
  await client.query("SELECT set_config('app.account_id', $1, true)", [accountId]);
}

test("Neon records each recipient occurrence and distinguishes accepted, failed and unknown outcomes", {
  skip: !databaseUrl
}, async () => {
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 1,
    ssl: { rejectUnauthorized: true }
  });
  const client = await pool.connect();
  const repository = new PostgresSendOperationRepository(client);
  const suffix = randomUUID();
  const duplicateEmail = `duplicate-${suffix}@example.invalid`;

  try {
    await client.query("BEGIN");
    await setTestAccount(client);
    const operation = await repository.createOperation({
      subject: `O-006 test operation ${suffix}`,
      bodyText: "Disposable plain-text acceptance content.",
      includeUnsubscribeLink: false,
      recipients: [
        { email: duplicateEmail, occurrenceKey: randomUUID() },
        { email: duplicateEmail, occurrenceKey: randomUUID() },
        { email: `failed-${suffix}@example.invalid`, occurrenceKey: randomUUID() }
      ]
    });

    assert.equal(operation.status, "queued");
    assert.equal(operation.recipient_total, 3);
    assert.equal(operation.include_unsubscribe_link, false, "The immutable operation snapshot must preserve the sender's opt-out.");
    assert.equal(operation.attempts.length, 3);
    assert.notEqual(operation.attempts[0]?.occurrence_key, operation.attempts[1]?.occurrence_key);
    assert.equal(operation.attempts[0]?.recipient_email, operation.attempts[1]?.recipient_email);
    assert.ok(operation.attempts.every((attempt) => attempt.status === "queued"));

    const accepted = operation.attempts[0]!;
    const unknown = operation.attempts[1]!;
    const failed = operation.attempts[2]!;

    assert.equal(await repository.markSubmitting(operation.id, accepted.id), true);
    assert.equal(await repository.markSubmitting(operation.id, accepted.id), false, "a queued attempt can only transition to submitting once");
    assert.equal(await repository.markSubmitting(operation.id, unknown.id), true);
    assert.equal(await repository.markSubmitting(operation.id, failed.id), true);

    assert.equal(await repository.recordOutcome({
      operationId: operation.id,
      attemptId: accepted.id,
      state: "accepted",
      providerMessageId: "brevo-message-acceptance-1"
    }), true);
    assert.equal(await repository.recordOutcome({
      operationId: operation.id,
      attemptId: unknown.id,
      state: "unknown",
      reason: "Provider outcome is ambiguous; manual reconciliation required."
    }), true);
    assert.equal(await repository.recordOutcome({
      operationId: operation.id,
      attemptId: failed.id,
      state: "failed",
      reason: "Provider rejected the disposable test request."
    }), true);

    assert.equal(await repository.recordOutcome({
      operationId: operation.id,
      attemptId: accepted.id,
      state: "failed",
      reason: "A second transition must not overwrite the accepted result."
    }), false);

    assert.equal(await repository.finalizeOperation(operation.id), "partial");
    const persisted = await repository.getOperation(operation.id);
    assert.ok(persisted);
    assert.equal(persisted.status, "partial");
    assert.equal(persisted.recipient_total, 3);
    assert.equal(persisted.attempts.length, 3);
    assert.equal(persisted.attempts.find((attempt) => attempt.id === accepted.id)?.status, "accepted");
    assert.equal(persisted.attempts.find((attempt) => attempt.id === accepted.id)?.provider_message_id, "brevo-message-acceptance-1");
    assert.equal(persisted.attempts.find((attempt) => attempt.id === unknown.id)?.status, "unknown");
    assert.equal(persisted.attempts.find((attempt) => attempt.id === failed.id)?.status, "failed");
    assert.ok(persisted.completed_at instanceof Date);
    assert.ok(persisted.attempts.every((attempt) => attempt.status !== "delivered"));
  } finally {
    await client.query("ROLLBACK");
    client.release();
    await pool.end();
  }
});

test("Neon operation creation rejects duplicate occurrence identities before writing", {
  skip: !databaseUrl
}, async () => {
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 1,
    ssl: { rejectUnauthorized: true }
  });
  const client = await pool.connect();
  const repository = new PostgresSendOperationRepository(client);
  const suffix = randomUUID();
  const occurrenceKey = randomUUID();
  const subject = `O-006 invalid operation ${suffix}`;

  try {
    await client.query("BEGIN");
    await assert.rejects(
      repository.createOperation({
        subject,
        bodyText: "This operation must not be written.",
        recipients: [
          { email: `one-${suffix}@example.invalid`, occurrenceKey },
          { email: `two-${suffix}@example.invalid`, occurrenceKey }
        ]
      }),
      /unique valid occurrence key/
    );
    const result = await client.query(
      "SELECT count(*)::int AS count FROM send_operations WHERE subject_snapshot = $1",
      [subject]
    );
    assert.equal(result.rows[0]?.count, 0);
  } finally {
    await client.query("ROLLBACK");
    client.release();
    await pool.end();
  }
});
