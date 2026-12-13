import test from "node:test";
import assert from "node:assert/strict";
import { BrevoWebhookPayloadError, BrevoWebhookService } from "../src/brevo-webhook-service.js";
import type { PostgresBrevoWebhookRepository, BrevoDeliveryEventInput } from "../src/brevo-webhook-repository.js";

test("Brevo delivery events normalize payloads and correlate by durable attempt metadata", async () => {
  let received: BrevoDeliveryEventInput | undefined;
  const repository = {
    async applyEvent(input: BrevoDeliveryEventInput) {
      received = input;
      return { status: "applied" as const, attemptId: "11111111-1111-4111-8111-111111111111" };
    }
  } as unknown as PostgresBrevoWebhookRepository;
  const service = new BrevoWebhookService(repository);
  const result = await service.handle({
    event: "delivered",
    email: " OWNER@Example.Invalid ",
    id: 2345,
    "message-id": "<provider.message@example.invalid>",
    ts_event: 1797163200,
    "X-Mailin-custom": "simple-mailer-attempt:11111111-1111-4111-8111-111111111111"
  });
  assert.deepEqual(result, { status: "applied", attemptId: "11111111-1111-4111-8111-111111111111" });
  assert.equal(received?.eventType, "delivered");
  assert.equal(received?.emailNormalized, "owner@example.invalid");
  assert.equal(received?.providerMessageId, "<provider.message@example.invalid>");
  assert.equal(received?.providerWebhookId, "2345");
  assert.equal(received?.attemptId, "11111111-1111-4111-8111-111111111111");
  assert.ok(received?.eventFingerprint.match(/^[a-f0-9]{64}$/));
  assert.ok(received?.payloadDigest.match(/^[a-f0-9]{64}$/));
  assert.equal(received?.providerEventAt.toISOString(), new Date(1797163200 * 1000).toISOString());
});

test("Brevo hard and soft bounce event names are mapped to the durable bounce outcome", async () => {
  const seen: string[] = [];
  const repository = {
    async applyEvent(input: BrevoDeliveryEventInput) {
      seen.push(input.eventType);
      return { status: "applied" as const, attemptId: "11111111-1111-4111-8111-111111111111" };
    }
  } as unknown as PostgresBrevoWebhookRepository;
  const service = new BrevoWebhookService(repository);
  for (const event of ["hard_bounce", "soft_bounce"]) {
    const result = await service.handle({
      event, email: "owner@example.invalid", "message-id": "provider-id", ts_event: 1797163200
    });
    assert.equal(result.status, "applied");
  }
  assert.deepEqual(seen, ["hard_bounce", "soft_bounce"]);
});

test("unsupported Brevo events are acknowledged without mutating delivery state", async () => {
  let calls = 0;
  const repository = {
    async applyEvent() { calls += 1; return { status: "unmatched" as const }; }
  } as unknown as PostgresBrevoWebhookRepository;
  const service = new BrevoWebhookService(repository);
  assert.deepEqual(await service.handle({ event: "opened" }), { status: "ignored" });
  assert.equal(calls, 0);
});

test("malformed Brevo delivery events are rejected before repository access", async () => {
  let calls = 0;
  const repository = {
    async applyEvent() { calls += 1; return { status: "unmatched" as const }; }
  } as unknown as PostgresBrevoWebhookRepository;
  const service = new BrevoWebhookService(repository);
  await assert.rejects(service.handle({ event: "delivered", email: "bad", "message-id": "id", ts_event: 12 }), BrevoWebhookPayloadError);
  await assert.rejects(service.handle({ event: "delivered", email: "owner@example.invalid", "message-id": "id", ts_event: "now" }), BrevoWebhookPayloadError);
  assert.equal(calls, 0);
});
