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
    async get() { calls += 1; return { operation: null, progress: {} }; }
  } as unknown as Pick<DurableBulkExecutionService, "create" | "execute" | "cancel" | "get">;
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
  const app = buildServer({ auth, bulkExecution: bulk, publicDir: path.resolve(process.cwd(), "public") });
  try {
    await app.ready();
    const created = await app.inject({
      method: "POST",
      url: "/api/send-operations",
      payload: { recipients: [{ email: "owner@example.invalid" }, { email: "owner@example.invalid" }], subject: "Demo", textContent: "Demo body", replyToEmail: "reply@example.invalid" }
    });
    assert.equal(created.statusCode, 201);
    assert.equal(JSON.parse(created.body).operationId, id);

    const progress = await app.inject({ method: "GET", url: `/api/send-operations/${id}` });
    assert.equal(progress.statusCode, 200);
    assert.deepEqual(JSON.parse(progress.body).progress, { queued: 2 });

    const resumed = await app.inject({ method: "POST", url: `/api/send-operations/${id}/resume` });
    assert.equal(resumed.statusCode, 200);
    assert.equal(JSON.parse(resumed.body).stopReason, "batch_limit");

    const cancelled = await app.inject({ method: "POST", url: `/api/send-operations/${id}/cancel` });
    assert.equal(cancelled.statusCode, 202);
    assert.deepEqual(calls, ["create", "get", "execute", "cancel"]);
  } finally {
    await app.close();
  }
});
