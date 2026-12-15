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

test("test-send API creates a queued operation and dispatches one site-prepared batch", async () => {
  let received: unknown;
  const operationId = randomUUID();
  const operation = { id: operationId, status: "queued", recipient_total: 1 };
  const bulkExecution = {
    async create(input: unknown) { received = input; return operation; },
    async execute() { throw new Error("The Vercel route must not send email."); },
    async cancel() { return true; },
    async get() { return { operation, progress: { queued: 1 }, providerEvents: [] }; },
    async list() { return []; }
  } as unknown as Pick<DurableBulkExecutionService, "create" | "execute" | "cancel" | "get" | "list">;
  const runnerBatches = {
    async createAndDispatch(accountId: string, id: string) {
      assert.equal(accountId, "account-id");
      assert.equal(id, operationId);
      return { batchId: randomUUID(), recipientCount: 1 };
    }
  };
  const app = buildServer({ auth: authSession(), bulkExecution, runnerBatches: runnerBatches as never, publicDir: path.resolve(process.cwd(), "public") });

  try {
    await app.ready();
    const occurrenceKey = randomUUID();
    const response = await app.inject({
      method: "POST",
      url: "/api/test-sends",
      payload: {
        recipients: [{ email: "OWNER@example.invalid", occurrenceKey }],
        subject: "Owner test",
        textContent: "Plain text",
        replyToEmail: "reply@example.invalid"
      }
    });
    assert.equal(response.statusCode, 202);
    assert.deepEqual(received, {
      recipients: [{ email: "OWNER@example.invalid", occurrenceKey }],
      subject: "Owner test",
      textContent: "Plain text",
      replyToEmail: "reply@example.invalid",
      includeUnsubscribeLink: false
    });
    const body = JSON.parse(response.body) as {
      operationId: string; status: string; recipientTotal: number; dispatch: string; batchRecipientCount: number;
    };
    assert.equal(body.operationId, operationId);
    assert.equal(body.status, "queued");
    assert.equal(body.recipientTotal, 1);
    assert.equal(body.dispatch, "queued");
    assert.equal(body.batchRecipientCount, 1);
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


test("GitHub runner claim establishes the account context before loading its credential", async () => {
  const { AccountContext } = await import("../src/account-database.js");
  const context = new AccountContext();
  const batchId = randomUUID();
  let claimed = false;
  const runnerBatches = {
    async getBatchAccountId(id: string, token: string) {
      assert.equal(id, batchId);
      assert.equal(token, "a".repeat(48));
      return "account-id";
    },
    async claim(id: string, token: string) {
      assert.equal(id, batchId);
      assert.equal(token, "a".repeat(48));
      assert.equal(context.current()?.accountId, "account-id");
      claimed = true;
      return {
        batchId,
        sessionToken: "b".repeat(48),
        sender: { email: "sender@example.com", displayName: "Test", replyTo: "reply@example.com", appPassword: "not-returned-to-logs" },
        messages: []
      };
    },
    async report() { throw new Error("Not used."); },
    async fail() { throw new Error("Not used."); }
  };
  const app = buildServer({
    auth: authSession(),
    accountContext: context,
    runnerBatches: runnerBatches as never,
    publicDir: path.resolve(process.cwd(), "public")
  });

  try {
    await app.ready();
    const response = await app.inject({
      method: "POST",
      url: `/api/internal/github-runner/batches/${batchId}/claim`,
      headers: { authorization: `Bearer ${"a".repeat(48)}` }
    });
    assert.equal(response.statusCode, 200);
    assert.equal(claimed, true);
    assert.equal(JSON.parse(response.body).batchId, batchId);
  } finally {
    await app.close();
  }
});
