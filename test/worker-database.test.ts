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

test("background worker discovers only persisted operations with queued recipient occurrences", {
  skip: !databaseUrl
}, async () => {
  const pool = new Pool({ connectionString: databaseUrl, max: 1, ssl: { rejectUnauthorized: true } });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await setTestAccount(client);
    const repository = new PostgresSendOperationRepository(client);
    const operation = await repository.createOperation({
      subject: `worker-queue-${randomUUID()}`,
      bodyText: "Background worker discovery test.",
      replyToEmail: "reply@example.invalid",
      recipients: [{ email: `worker-${randomUUID()}@example.invalid` }]
    });
    const queued = await repository.listRunnableOperations(10);
    assert.ok(queued.includes(operation.id));

    const claimed = await repository.claimNextAttempt(operation.id, "worker-discovery-test", 100, 15, `test_${randomUUID()}`);
    assert.equal(claimed.kind, "claimed");
    const activeLease = await repository.listRunnableOperations(10);
    assert.equal(activeLease.includes(operation.id), false, "a live lease must not cause duplicate worker polling");
    await client.query("UPDATE recipient_attempts SET lease_expires_at = now() - interval '1 second' WHERE operation_id = $1", [operation.id]);
    const expiredLease = await repository.listRunnableOperations(10);
    assert.ok(expiredLease.includes(operation.id), "expired leases must be polled for conservative unknown recovery");

    await client.query("UPDATE recipient_attempts SET status = 'not_attempted' WHERE operation_id = $1", [operation.id]);
    await repository.finalizeOperation(operation.id);
    const completed = await repository.listRunnableOperations(10);
    assert.equal(completed.includes(operation.id), false);
  } finally {
    await client.query("ROLLBACK");
    client.release();
    await pool.end();
  }
});
