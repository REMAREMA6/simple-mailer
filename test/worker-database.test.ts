import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { PostgresSendOperationRepository } from "../src/send-operation-repository.js";

const databaseUrl = process.env.DATABASE_URL;

test("background worker discovers only persisted operations with queued recipient occurrences", {
  skip: !databaseUrl
}, async () => {
  const pool = new Pool({ connectionString: databaseUrl, max: 1, ssl: { rejectUnauthorized: true } });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const repository = new PostgresSendOperationRepository(client);
    const operation = await repository.createOperation({
      subject: `worker-queue-${randomUUID()}`,
      bodyText: "Background worker discovery test.",
      replyToEmail: "reply@example.invalid",
      recipients: [{ email: `worker-${randomUUID()}@example.invalid` }]
    });
    const queued = await repository.listRunnableOperations(10);
    assert.ok(queued.includes(operation.id));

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
