import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { buildServer } from "../src/server.js";
import type { DurableBulkExecutionService } from "../src/durable-bulk-execution.js";

function authSession() {
  return {
    login: async () => { throw new Error("Not used by this route test."); },
    authenticate: async () => ({ id: "session-id", account_id: "account-id", email: "owner@example.invalid" }),
    logout: async () => {}
  };
}

test("test-send API requires an authenticated application session", async () => {
  let calls = 0;
  const bulkExecution = {
    async create() { calls += 1; throw new Error("Must not be called."); },
    async execute() { calls += 1; throw new Error("Must not be called."); },
    async cancel() { calls += 1; return true; },
    async get() { calls += 1; return { operation: null, progress: {}, providerEvents: [] }; },
    async list() { calls += 1; return []; }
  } as unknown as Pick<DurableBulkExecutionService, "create" | "execute" | "cancel" | "get" | "list">;
  const app = buildServer({
    auth: { ...authSession(), authenticate: async () => null },
    bulkExecution,
    publicDir: path.resolve(process.cwd(), "public")
  });

  try {
    await app.ready();
    const response = await app.inject({
      method: "POST",
      url: "/api/test-sends",
      payload: {
        recipients: [{ email: "owner@example.invalid" }],
        subject: "Test",
        textContent: "Test body",
        replyToEmail: "reply@example.invalid"
      }
    });
    assert.equal(response.statusCode, 401);
    assert.equal(calls, 0);
  } finally {
    await app.close();
  }
});

test("test-send API delegates to quota-aware execution and returns persisted outcomes only", async () => {
  let received: unknown;
  const operationId = randomUUID();
  const attemptId = randomUUID();
  const now = new Date();
  const operation = {
    id: operationId,
    status: "queued",
    subject_snapshot: "Owner test",
    body_snapshot: "Plain text",
    reply_to_email_snapshot: "reply@example.invalid",
    recipient_total: 1,
    created_at: now,
    started_at: null,
    completed_at: null,
    attempts: [{
      id: attemptId,
      operation_id: operationId,
      occurrence_key: randomUUID(),
      contact_id: null,
      recipient_email: "owner@example.invalid",
      status: "accepted",
      provider_message_id: "brevo-reference-1",
      failure_reason: null
    }]
  };
  const bulkExecution = {
    async create(input: unknown) {
      received = input;
      return operation;
    },
    async execute(id: string, workerId: string, batchLimit: number) {
      assert.equal(id, operationId);
      assert.ok(workerId.length > 10);
      assert.equal(batchLimit, 500);
      return {
        operation: { ...operation, status: "completed" },
        progress: { queued: 0, submitting: 0, accepted: 1, delivered: 0, failed: 0, not_attempted: 0, unknown: 0, bounced: 0 },
        providerEvents: [],
        stopReason: "idle"
      };
    },
    async cancel() { return true; },
    async get() { return { operation, progress: {}, providerEvents: [] }; },
    async list() { return []; }
  } as unknown as Pick<DurableBulkExecutionService, "create" | "execute" | "cancel" | "get" | "list">;
  const app = buildServer({ auth: authSession(), bulkExecution, publicDir: path.resolve(process.cwd(), "public") });

  try {
    await app.ready();
    const response = await app.inject({
      method: "POST",
      url: "/api/test-sends",
      payload: {
        recipients: [{ email: "OWNER@example.invalid", occurrenceKey: randomUUID() }],
        subject: "Owner test",
        textContent: "Plain text",
        replyToEmail: "reply@example.invalid"
      }
    });
    assert.equal(response.statusCode, 201);
    assert.deepEqual(received, {
      recipients: [{ email: "OWNER@example.invalid", occurrenceKey: (received as { recipients: Array<{ occurrenceKey: string }> }).recipients[0]!.occurrenceKey }],
      subject: "Owner test",
      textContent: "Plain text",
      replyToEmail: "reply@example.invalid",
      includeUnsubscribeLink: false
    });
    const body = JSON.parse(response.body) as {
      operationId: string;
      status: string;
      recipientTotal: number;
      attempts: Array<{ status: string; providerMessageId: string | null }>;
      progress: { delivered: number };
    };
    assert.equal(body.operationId, operationId);
    assert.equal(body.status, "completed");
    assert.equal(body.recipientTotal, 1);
    assert.equal(body.attempts[0]?.status, "accepted");
    assert.equal(body.attempts[0]?.providerMessageId, "brevo-reference-1");
    assert.notEqual(body.attempts[0]?.status, "delivered");
    assert.equal(body.progress.delivered, 0);
    assert.equal(JSON.stringify(body).includes("body_snapshot"), false);
  } finally {
    await app.close();
  }
});

test("test-send API fails closed when quota-aware execution is not configured", async () => {
  const app = buildServer({
    auth: authSession(),
    publicDir: path.resolve(process.cwd(), "public")
  });

  try {
    await app.ready();
    const response = await app.inject({
      method: "POST",
      url: "/api/test-sends",
      payload: {
        recipients: [{ email: "owner@example.invalid" }],
        subject: "Test",
        textContent: "Test body",
        replyToEmail: "reply@example.invalid"
      }
    });
    assert.equal(response.statusCode, 503);
  } finally {
    await app.close();
  }
});
