import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { PostgresSendOperationRepository } from "../src/send-operation-repository.js";
import { PostgresBrevoWebhookRepository } from "../src/brevo-webhook-repository.js";
import { BrevoWebhookService } from "../src/brevo-webhook-service.js";

const databaseUrl = process.env.DATABASE_TEST_URL;

test("operational send history survives a new database pool and retains recipient occurrences and provider provenance", {
  skip: !databaseUrl
}, async () => {
  const suffix = randomUUID();
  const duplicateEmail = `duplicate-${suffix}@example.invalid`;
  const unknownEmail = `unknown-${suffix}@example.invalid`;
  const acceptedEmail = `accepted-${suffix}@example.invalid`;
  const bouncedEmail = `bounced-${suffix}@example.invalid`;
  const operationIdHolder: { value: string | null } = { value: null };
  let pool = new Pool({ connectionString: databaseUrl, max: 2, ssl: { rejectUnauthorized: true } });

  try {
    const repository = new PostgresSendOperationRepository(pool);
    const operation = await repository.createOperation({
      subject: `O-010 history ${suffix}`,
      bodyText: "This immutable body snapshot must not be exposed in history summaries.",
      replyToEmail: "reply@example.invalid",
      recipients: [{ email: duplicateEmail }, { email: duplicateEmail }, { email: unknownEmail }, { email: acceptedEmail }, { email: bouncedEmail }]
    });
    operationIdHolder.value = operation.id;
    const [deliveredAttempt, failedAttempt, unknownAttempt, acceptedAttempt, bouncedAttempt] = operation.attempts;
    assert.ok(deliveredAttempt && failedAttempt && unknownAttempt && acceptedAttempt && bouncedAttempt);

    const client = await pool.connect();
    try {
      await client.query("UPDATE recipient_attempts SET status = 'submitting' WHERE operation_id = $1", [operation.id]);
    } finally {
      client.release();
    }
    assert.equal(await repository.recordOutcome({
      operationId: operation.id, attemptId: deliveredAttempt.id, state: "accepted", providerMessageId: "<o010-delivered>"
    }), true);
    assert.equal(await repository.recordOutcome({
      operationId: operation.id, attemptId: failedAttempt.id, state: "failed", reason: "Provider rejected this occurrence."
    }), true);
    assert.equal(await repository.recordOutcome({
      operationId: operation.id, attemptId: unknownAttempt.id, state: "unknown", reason: "Provider outcome requires reconciliation."
    }), true);
    assert.equal(await repository.recordOutcome({
      operationId: operation.id, attemptId: acceptedAttempt.id, state: "accepted", providerMessageId: "<o010-accepted>"
    }), true);
    assert.equal(await repository.recordOutcome({
      operationId: operation.id, attemptId: bouncedAttempt.id, state: "accepted", providerMessageId: "<o010-bounced>"
    }), true);

    const webhook = new BrevoWebhookService(new PostgresBrevoWebhookRepository(pool));
    const event = await webhook.handle({
      event: "delivered",
      email: duplicateEmail,
      id: 2468,
      "message-id": "<o010-delivered>",
      ts_event: Math.floor(Date.now() / 1000),
      "X-Mailin-custom": `simple-mailer-attempt:${deliveredAttempt.id}`
    });
    assert.deepEqual(event, { status: "applied", attemptId: deliveredAttempt.id });
    const bounce = await webhook.handle({
      event: "hard_bounce", email: bouncedEmail, id: 2468,
      "message-id": "<o010-bounced>", ts_event: Math.floor(Date.now() / 1000),
      "X-Mailin-custom": `simple-mailer-attempt:${bouncedAttempt.id}`
    });
    assert.deepEqual(bounce, { status: "applied", attemptId: bouncedAttempt.id });
    assert.equal(await repository.finalizeOperation(operation.id), "partial");

    // A new pool models a process restart: no repository or in-memory state is reused.
    await pool.end();
    pool = new Pool({ connectionString: databaseUrl, max: 2, ssl: { rejectUnauthorized: true } });
    const restartedRepository = new PostgresSendOperationRepository(pool);
    const listed = await restartedRepository.listOperations(20);
    const summary = listed.find((item) => item.id === operation.id);
    assert.equal(summary?.status, "partial");
    assert.equal(summary?.subject_snapshot, `O-010 history ${suffix}`);
    assert.equal(summary?.recipient_total, 5);

    const restored = await restartedRepository.getOperation(operation.id);
    assert.ok(restored);
    assert.equal(restored.attempts.length, 5);
    assert.equal(restored.attempts.filter((attempt) => attempt.recipient_email === duplicateEmail).length, 2);
    assert.equal(new Set(restored.attempts.map((attempt) => attempt.occurrence_key)).size, 5);
    assert.equal(restored.attempts.find((attempt) => attempt.id === deliveredAttempt.id)?.status, "delivered");
    assert.equal(restored.attempts.find((attempt) => attempt.id === failedAttempt.id)?.status, "failed");
    assert.equal(restored.attempts.find((attempt) => attempt.id === unknownAttempt.id)?.status, "unknown");
    assert.equal(restored.attempts.find((attempt) => attempt.id === acceptedAttempt.id)?.status, "accepted");
    assert.equal(restored.attempts.find((attempt) => attempt.id === bouncedAttempt.id)?.status, "bounced");

    const events = await restartedRepository.getOperationEvents(restored.attempts.map((attempt) => attempt.id));
    assert.equal(events.length, 2);
    assert.deepEqual(events.map((event) => event.event_type).sort(), ["delivered", "hard_bounce"]);
    assert.ok(events.every((event) => event.applied));
  } finally {
    if (operationIdHolder.value) {
      const cleanup = await pool.connect();
      try {
        await cleanup.query("BEGIN");
        await cleanup.query(
          "DELETE FROM provider_webhook_events WHERE recipient_attempt_id IN (SELECT id FROM recipient_attempts WHERE operation_id = $1)",
          [operationIdHolder.value]
        );
        await cleanup.query("DELETE FROM recipient_attempts WHERE operation_id = $1", [operationIdHolder.value]);
        await cleanup.query("DELETE FROM send_operations WHERE id = $1", [operationIdHolder.value]);
        await cleanup.query("COMMIT");
      } catch (error) {
        await cleanup.query("ROLLBACK");
        throw error;
      } finally {
        cleanup.release();
      }
    }
    await pool.end();
  }
});
