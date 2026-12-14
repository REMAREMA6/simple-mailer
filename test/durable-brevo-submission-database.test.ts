import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { BrevoSubmissionService } from "../src/brevo-submission.js";
import { DurableBrevoSubmissionService } from "../src/durable-brevo-submission.js";
import { PostgresSendOperationRepository } from "../src/send-operation-repository.js";
import type { SenderConfig } from "../src/sender.js";

const databaseUrl = process.env.DATABASE_TEST_URL;

test("durable test-send coordinator records each mocked Brevo response before completing the operation", {
  skip: !databaseUrl
}, async () => {
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 1,
    ssl: { rejectUnauthorized: true }
  });
  const client = await pool.connect();
  const sender: SenderConfig = {
    id: 1,
    display_name: "Owner Test Sender",
    sender_email: "mailer@example.invalid",
    reply_to_email: "reply@example.invalid",
    sending_domain: "example.invalid",
    domain_verified: true,
    sender_verified: true,
    brevo_sender_id: 1,
    verification_checked_at: new Date(),
    verification_status: "verified",
    verification_error: null,
    updated_at: new Date()
  };
  const requests: Array<{ to: Array<{ email: string }>; replyTo: { email: string } }> = [];
  const provider = new BrevoSubmissionService({
    async assertReadyForSend() {
      return sender;
    }
  }, "mock-only-key", new Set(["owner@example.invalid"]), async (_url, init) => {
    const payload = JSON.parse(String(init?.body)) as {
      to: Array<{ email: string }>;
      replyTo: { email: string };
    };
    requests.push(payload);
    return new Response(JSON.stringify({ messageId: `mock-message-${requests.length}` }), {
      status: 201,
      headers: { "content-type": "application/json" }
    });
  });
  const service = new DurableBrevoSubmissionService(
    provider,
    new PostgresSendOperationRepository(client),
    true
  );
  const firstOccurrence = randomUUID();
  const secondOccurrence = randomUUID();

  try {
    await client.query("BEGIN");
    const result = await service.submit({
      recipients: [
        { email: "OWNER@example.invalid", occurrenceKey: firstOccurrence },
        { email: "owner@example.invalid", occurrenceKey: secondOccurrence }
      ],
      subject: "Durable test send",
      textContent: "A mocked provider submission; no email leaves this test.",
      replyToEmail: "reply@example.invalid"
    });

    assert.equal(requests.length, 2);
    assert.ok(requests.every((request) => request.to.length === 1));
    assert.ok(requests.every((request) => request.to[0]?.email === "owner@example.invalid"));
    assert.ok(requests.every((request) => request.replyTo.email === "reply@example.invalid"));
    assert.equal(result.operation.status, "completed");
    assert.equal(result.operation.recipient_total, 2);
    assert.deepEqual(
      result.operation.attempts.map((attempt) => attempt.occurrence_key).sort(),
      [firstOccurrence, secondOccurrence].sort()
    );
    assert.deepEqual(
      result.operation.attempts.map((attempt) => attempt.status),
      ["accepted", "accepted"]
    );
    const providerReferences = new Map(
      result.operation.attempts.map((attempt) => [attempt.occurrence_key, attempt.provider_message_id])
    );
    assert.equal(providerReferences.get(firstOccurrence), "mock-message-1");
    assert.equal(providerReferences.get(secondOccurrence), "mock-message-2");
    assert.ok(result.operation.attempts.every((attempt) => attempt.status !== "delivered"));
  } finally {
    await client.query("ROLLBACK");
    client.release();
    await pool.end();
  }
});
