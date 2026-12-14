import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { buildServer } from "../src/server.js";
import type { DurableBulkExecutionService } from "../src/durable-bulk-execution.js";

const auth = {
  login: async () => { throw new Error("Not used."); },
  authenticate: async () => ({ id: "session", account_id: "account", email: "owner@example.invalid" }),
  logout: async () => {}
};

test("bulk operation routes require an authenticated application session", async () => {
  let calls = 0;
  const bulk = {
    async create() { calls += 1; throw new Error("Must not execute."); },
    async execute() { calls += 1; throw new Error("Must not execute."); },
    async cancel() { calls += 1; return true; },
    async get() { calls += 1; return { operation: null, progress: {}, providerEvents: [] }; },
    async list() { calls += 1; return []; }
  } as unknown as Pick<DurableBulkExecutionService, "create" | "execute" | "cancel" | "get" | "list">;
  const app = buildServer({
    auth: { ...auth, authenticate: async () => null },
    bulkExecution: bulk,
    publicDir: path.resolve(process.cwd(), "public")
  });
  try {
    await app.ready();
    const response = await app.inject({
      method: "POST",
      url: "/api/send-operations",
      payload: { recipients: [{ email: "owner@example.invalid" }], subject: "Demo", textContent: "Demo", replyToEmail: "reply@example.invalid" }
    });
    assert.equal(response.statusCode, 401);
    assert.equal(calls, 0);
  } finally {
    await app.close();
  }
});

test("bulk operation routes expose queued creation, progress, bounded resume and cancellation", async () => {
  const id = randomUUID();
  const calls: string[] = [];
  const bulk = {
    async create(input: unknown) {
      calls.push("create");
      assert.equal((input as { subject: string }).subject, "Demo");
      assert.equal((input as { includeUnsubscribeLink?: boolean }).includeUnsubscribeLink, false, "New send operations default to no unsubscribe link.");
      return { id, status: "queued", recipient_total: 2 };
    },
    async execute(operationId: string, workerId: string, batchLimit: number) {
      calls.push("execute");
      assert.equal(operationId, id);
      assert.ok(workerId.length > 10);
      assert.equal(batchLimit, 50);
      return { operation: { id, status: "partial", recipient_total: 2 }, progress: { accepted: 1, queued: 1 }, stopReason: "batch_limit" };
    },
    async cancel(operationId: string) { calls.push("cancel"); return operationId === id; },
    async get(operationId: string) {
      calls.push("get");
      return operationId === id
        ? { operation: { id, status: "queued", recipient_total: 2, attempts: [] }, progress: { queued: 2 }, providerEvents: [] }
        : { operation: null, progress: {}, providerEvents: [] };
    },
    async list() { return []; }
  } as unknown as Pick<DurableBulkExecutionService, "create" | "execute" | "cancel" | "get" | "list">;
  const runnerBatches = {
    async createAndDispatch(accountId: string, operationId: string) {
      calls.push("dispatch");
      assert.equal(accountId, "account");
      assert.equal(operationId, id);
      return { batchId: randomUUID(), recipientCount: 2 };
    }
  };
  const app = buildServer({
    auth,
    runnerBatches: runnerBatches as never,
    bulkExecution: bulk,
    sender: { async getConfig() {
      return {
        display_name: "Demo Sender",
        sender_email: "owner@example.invalid",
        reply_to_email: "reply@example.invalid"
      } as never;
    } } as never,
    gmailConnection: {
      async getStatus(accountId: string) {
        assert.equal(accountId, "account");
        return { connected: true, email: "owner@example.invalid" };
      }
    } as never,
    publicDir: path.resolve(process.cwd(), "public")
  });
  try {
    await app.ready();
    const created = await app.inject({
      method: "POST",
      url: "/api/send-operations",
      payload: { recipients: [{ email: "owner@example.invalid" }, { email: "owner@example.invalid" }], subject: "Demo", textContent: "Demo body", replyToEmail: "reply@example.invalid" }
    });
    assert.equal(created.statusCode, 202);
    assert.equal(JSON.parse(created.body).operationId, id);
    assert.equal(JSON.parse(created.body).batchRecipientCount, 2);

    const progress = await app.inject({ method: "GET", url: `/api/send-operations/${id}` });
    assert.equal(progress.statusCode, 200);
    assert.deepEqual(JSON.parse(progress.body).progress, { queued: 2 });

    const resumed = await app.inject({ method: "POST", url: `/api/send-operations/${id}/resume` });
    assert.equal(resumed.statusCode, 200);
    assert.equal(JSON.parse(resumed.body).dispatched, true);

    const cancelled = await app.inject({ method: "POST", url: `/api/send-operations/${id}/cancel` });
    assert.equal(cancelled.statusCode, 202);
    assert.deepEqual(calls, ["create", "dispatch", "get", "dispatch", "cancel"]);
  } finally {
    await app.close();
  }
});


test("operational history exposes persisted recipient outcomes and provider event provenance without message bodies", async () => {
  const id = randomUUID();
  const attemptId = randomUUID();
  const now = new Date();
  const operation = {
    id,
    status: "partial",
    subject_snapshot: "Quarterly update",
    body_snapshot: "Private body snapshot",
    recipient_total: 2,
    created_at: now,
    started_at: now,
    completed_at: now,
    cancelled_at: null,
    attempts: [{
      id: attemptId,
      operation_id: id,
      occurrence_key: randomUUID(),
      contact_id: null,
      recipient_email: "owner@example.invalid",
      status: "delivered",
      provider_message_id: "<provider-id>",
      failure_reason: null,
      created_at: now,
      updated_at: now,
      provider_event_at: now,
      provider_event_type: "delivered"
    }]
  };
  const bulk = {
    async create() { return operation; },
    async execute() { return { operation, progress: {}, stopReason: "idle" }; },
    async cancel() { return true; },
    async get(operationId: string) {
      return operationId === id
        ? {
            operation,
            progress: { accepted: 0, delivered: 1, failed: 1 },
            providerEvents: [{
              event_type: "delivered",
              email_normalized: "owner@example.invalid",
              provider_message_id: "<provider-id>",
              provider_event_at: now,
              received_at: now,
              applied: true,
              recipient_attempt_id: attemptId
            }]
          }
        : { operation: null, progress: {}, providerEvents: [] };
    },
    async list(limit: number) {
      assert.equal(limit, 20);
      return [{
        id,
        status: operation.status,
        subject_snapshot: operation.subject_snapshot,
        recipient_total: operation.recipient_total,
        created_at: now,
        started_at: now,
        completed_at: now,
        cancelled_at: null
      }];
    }
  } as unknown as Pick<DurableBulkExecutionService, "create" | "execute" | "cancel" | "get" | "list">;
  const app = buildServer({ auth, bulkExecution: bulk, publicDir: path.resolve(process.cwd(), "public") });
  try {
    await app.ready();
    const list = await app.inject({ method: "GET", url: "/api/send-operations?limit=20" });
    assert.equal(list.statusCode, 200);
    assert.equal(JSON.parse(list.body).operations[0].subject, "Quarterly update");

    const detail = await app.inject({ method: "GET", url: `/api/send-operations/${id}` });
    assert.equal(detail.statusCode, 200);
    const body = JSON.parse(detail.body) as {
      recipients: Array<{ status: string; providerMessageId: string }>;
      providerEvents: Array<{ eventType: string; applied: boolean }>;
    };
    assert.equal(body.recipients[0]?.status, "delivered");
    assert.equal(body.recipients[0]?.providerMessageId, "<provider-id>");
    assert.equal(body.providerEvents[0]?.eventType, "delivered");
    assert.equal(body.providerEvents[0]?.applied, true);
    assert.equal(detail.body.includes("Private body snapshot"), false);
  } finally {
    await app.close();
  }
});
