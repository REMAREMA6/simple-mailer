import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { PostgresSendOperationRepository } from "../src/send-operation-repository.js";
import { PostgresBrevoWebhookRepository } from "../src/brevo-webhook-repository.js";
import { BrevoWebhookService } from "../src/brevo-webhook-service.js";

const databaseUrl = process.env.DATABASE_TEST_URL;

test("Brevo webhook events update only matching attempts, deduplicate, and preserve earlier callbacks", {
  skip: !databaseUrl
}, async () => {
  const pool = new Pool({ connectionString: databaseUrl, max: 2, ssl: { rejectUnauthorized: true } });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const operations = new PostgresSendOperationRepository(client);
    const webhookRepository = new PostgresBrevoWebhookRepository(client);
    const webhook = new BrevoWebhookService(webhookRepository);
    const suffix = randomUUID();
    const firstEmail = `delivered-${suffix}@example.invalid`;
    const secondEmail = `race-${suffix}@example.invalid`;
    const operation = await operations.createOperation({
      subject: "Webhook acceptance",
      bodyText: "Webhook event correlation test",
      replyToEmail: "reply@example.invalid",
      recipients: [{ email: firstEmail }, { email: secondEmail }]
    });
    const first = operation.attempts[0]!;
    const second = operation.attempts[1]!;

    await client.query("UPDATE recipient_attempts SET status = 'submitting' WHERE id = $1", [first.id]);
    assert.equal(await operations.recordOutcome({
      operationId: operation.id, attemptId: first.id, state: "accepted", providerMessageId: "<first-provider-id>"
    }), true);
    await client.query("UPDATE recipient_attempts SET status = 'submitting' WHERE id = $1", [second.id]);

    const deliveredPayload = {
      event: "delivered",
      email: firstEmail,
      id: 9876,
      "message-id": "<first-provider-id>",
      ts_event: Math.floor(Date.now() / 1000)
    };
    assert.deepEqual(await webhook.handle(deliveredPayload), { status: "applied", attemptId: first.id });
    assert.deepEqual(await webhook.handle(deliveredPayload), { status: "duplicate", attemptId: first.id });

    const secondPayload = {
      event: "delivered",
      email: secondEmail,
      id: 9876,
      "message-id": "<second-provider-id>",
      ts_event: Math.floor(Date.now() / 1000),
      "X-Mailin-custom": `simple-mailer-attempt:${second.id}`
    };
    assert.deepEqual(await webhook.handle(secondPayload), { status: "applied", attemptId: second.id });
    assert.equal(await operations.recordOutcome({
      operationId: operation.id, attemptId: second.id, state: "accepted", providerMessageId: "<second-provider-id>"
    }), true, "the provider response may be persisted after an early callback without regressing delivery");

    const staleBounce = await webhook.handle({
      event: "hard_bounce",
      email: firstEmail,
      id: 9876,
      "message-id": "<first-provider-id>",
      ts_event: Math.floor(Date.now() / 1000) - 120
    });
    assert.deepEqual(staleBounce, { status: "stale", attemptId: first.id });

    const mismatched = await webhook.handle({
      event: "delivered",
      email: `other-${suffix}@example.invalid`,
      id: 9876,
      "message-id": "<second-provider-id>",
      ts_event: Math.floor(Date.now() / 1000),
      "X-Mailin-custom": `simple-mailer-attempt:${second.id}`
    });
    assert.deepEqual(mismatched, { status: "unmatched" });

    const rows = await client.query<{
      id: string; status: string; provider_message_id: string | null; provider_event_type: string | null;
    }>(
      "SELECT id, status, provider_message_id, provider_event_type FROM recipient_attempts WHERE id = ANY($1::uuid[]) ORDER BY id",
      [[first.id, second.id]]
    );
    assert.equal(rows.rows.length, 2);
    assert.ok(rows.rows.every((row) => row.status === "delivered"));
    assert.ok(rows.rows.every((row) => row.provider_message_id?.startsWith("<")));
    assert.ok(rows.rows.every((row) => row.provider_event_type === "delivered"));

    const events = await client.query<{ count: string; applied: string }>(
      "SELECT count(*)::text AS count, count(*) FILTER (WHERE applied)::text AS applied FROM provider_webhook_events WHERE recipient_attempt_id = ANY($1::uuid[])",
      [[first.id, second.id]]
    );
    assert.equal(Number(events.rows[0]?.count), 3, "duplicate callback must not create a second event row; stale event is retained as provenance");
    assert.equal(Number(events.rows[0]?.applied), 2);
  } finally {
    await client.query("ROLLBACK");
    client.release();
    await pool.end();
  }
});
