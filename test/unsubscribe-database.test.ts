import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { PostgresSendOperationRepository } from "../src/send-operation-repository.js";
import { PostgresUnsubscribeRepository } from "../src/unsubscribe-repository.js";
import { UnsubscribeService } from "../src/unsubscribe-service.js";
import { PostgresRecipientRepository } from "../src/recipient-repository.js";
import { DurableBulkExecutionService } from "../src/durable-bulk-execution.js";
import type { BrevoSubmissionService } from "../src/brevo-submission.js";

const databaseUrl = process.env.DATABASE_TEST_URL;

test("unsubscribe is explicit, idempotent, audited, and survives recipient re-import", {
  skip: !databaseUrl
}, async () => {
  const pool = new Pool({ connectionString: databaseUrl, max: 2, ssl: { rejectUnauthorized: true } });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const operations = new PostgresSendOperationRepository(client);
    const unsubRepo = new PostgresUnsubscribeRepository(client);
    const unsubscribe = new UnsubscribeService(unsubRepo, "https://demo.example.invalid");
    const suffix = randomUUID();
    const email = `unsubscribe-${suffix}@example.invalid`;
    const operation = await operations.createOperation({
      subject: "Unsubscribe test",
      bodyText: "Test message",
      replyToEmail: "reply@example.invalid",
      recipients: [{ email }, { email }]
    });
    const [firstAttempt, secondAttempt] = operation.attempts;
    assert.ok(firstAttempt && secondAttempt);

    const firstLink = await unsubscribe.issueForAttempt(firstAttempt.id, email);
    const secondLink = await unsubscribe.issueForAttempt(secondAttempt.id, email);
    const firstToken = new URL(firstLink).pathname.split("/").at(-1)!;
    const secondToken = new URL(secondLink).pathname.split("/").at(-1)!;
    assert.notEqual(firstToken, secondToken, "each recipient occurrence gets its own opaque token");

    const tokenRows = await client.query<{ token_hash: string; consumed_at: Date | null }>(
      "SELECT token_hash, consumed_at FROM unsubscribe_tokens WHERE recipient_attempt_id = ANY($1::uuid[]) ORDER BY created_at",
      [[firstAttempt.id, secondAttempt.id]]
    );
    assert.equal(tokenRows.rows.length, 2);
    assert.notEqual(tokenRows.rows[0]?.token_hash, firstToken, "raw bearer tokens must never be persisted");
    assert.notEqual(tokenRows.rows[1]?.token_hash, secondToken);

    assert.equal(await unsubscribe.getConfirmation(firstToken), "valid");
    const beforeConfirm = await client.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM suppression_entries WHERE email_normalized = $1 AND removed_at IS NULL",
      [email]
    );
    assert.equal(Number(beforeConfirm.rows[0]?.count), 0, "GET/preview must not suppress the address");
    assert.equal(tokenRows.rows[0]?.consumed_at, null);

    assert.deepEqual(await unsubscribe.confirm(firstToken), { status: "unsubscribed" });
    assert.deepEqual(await unsubscribe.confirm(firstToken), { status: "already_unsubscribed" });
    const suppression = await client.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM suppression_entries WHERE email_normalized = $1 AND removed_at IS NULL",
      [email]
    );
    assert.equal(Number(suppression.rows[0]?.count), 1);
    const audit = await client.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM audit_events WHERE event_type = 'recipient_unsubscribed' AND actor_id = $1",
      [email]
    );
    assert.equal(Number(audit.rows[0]?.count), 1, "confirmation is audited exactly once");

    const recipients = new PostgresRecipientRepository(client);
    const imported = await recipients.importGroup(`re-import-${suffix}`, [{ email, name: "Reimported" }], null);
    assert.equal(imported.members[0]?.suppressed, true, "CSV re-import must not clear suppression");

    const provider = {
      assertRecipientsAllowed(input: Array<{ email: string }>) { return input; }
    } as unknown as BrevoSubmissionService;
    const bulk = new DurableBulkExecutionService(provider, operations, 100, unsubscribe);
    await assert.rejects(
      bulk.create({ recipients: [{ email }], subject: "Blocked", textContent: "Must not send", replyToEmail: "reply@example.invalid" }),
      /suppressed recipients/
    );

    const queued = await operations.createOperation({
      subject: "Claim suppression test",
      bodyText: "Must not submit",
      replyToEmail: "reply@example.invalid",
      recipients: [{ email }]
    });
    assert.equal((await operations.claimNextAttempt(queued.id, "unsubscribe-test-worker", 100)).kind, "suppressed");
    const queuedAfterClaim = await operations.getOperation(queued.id);
    assert.equal(queuedAfterClaim?.attempts[0]?.status, "not_attempted");
  } finally {
    await client.query("ROLLBACK");
    client.release();
    await pool.end();
  }
});
