import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { DurableBulkExecutionService } from "../src/durable-bulk-execution.js";
import type { PostgresSendOperationRepository, SendOperationRecord, SendAttemptRecord } from "../src/send-operation-repository.js";

function fixture(recipientCount = 2) {
  const now = new Date();
  const operationId = randomUUID();
  const attempts: SendAttemptRecord[] = Array.from({ length: recipientCount }, () => "owner@example.invalid").map((email) => ({
    id: randomUUID(), operation_id: operationId, occurrence_key: randomUUID(), contact_id: null,
    recipient_email: email, status: "queued", provider_message_id: null, failure_reason: null
  }));
  const operation: SendOperationRecord = {
    id: operationId, status: "queued", subject_snapshot: "Queued demo", body_snapshot: "Plain text",
    reply_to_email_snapshot: "reply@example.invalid", include_unsubscribe_link: true, recipient_total: attempts.length,
    created_at: now, started_at: null, completed_at: null, attempts
  };
  const calls: Array<{
    recipients: Array<{ email: string }>;
    replyToEmail: string;
    textContent: string;
    htmlContent?: string;
    correlationId?: string;
  }> = [];
  const repository = {
    async listRunnableOperations() { return [operation.id]; },
    async findSuppressedRecipients() { return []; },
    async isSuppressed() { return false; },
    async markClaimedNotAttempted() { return true; },
    async createOperation() { return operation; },
    async getOperation() { return operation; },
    async claimNextAttempt() {
      const next = attempts.find((attempt) => attempt.status === "queued");
      if (!next) return { kind: "idle" as const };
      next.status = "submitting";
      return { kind: "claimed" as const, attempt: next };
    },
    async recordOutcome(input: { attemptId: string; state: string; providerMessageId?: string | null; reason?: string | null }) {
      const attempt = attempts.find((item) => item.id === input.attemptId);
      if (!attempt || attempt.status !== "submitting") return false;
      attempt.status = input.state;
      attempt.provider_message_id = input.providerMessageId ?? null;
      attempt.failure_reason = input.reason ?? null;
      return true;
    },
    async finalizeOperation() { operation.status = "completed"; return "completed"; },
    async getProgress() {
      return {
        queued: attempts.filter((x) => x.status === "queued").length,
        submitting: attempts.filter((x) => x.status === "submitting").length,
        accepted: attempts.filter((x) => x.status === "accepted").length,
        delivered: 0, failed: 0, not_attempted: 0, unknown: 0, bounced: 0
      };
    },
    async cancelOperation() { return true; }
  } as unknown as PostgresSendOperationRepository;
  const provider = {
    assertRecipientsAllowed(recipients: Array<{ email: string }>) { return recipients; },
    async submit(input: {
      recipients: Array<{ email: string }>;
      replyToEmail: string;
      textContent: string;
      htmlContent?: string;
      correlationId?: string;
    }) {
      calls.push(input);
      return [{
        recipient: input.recipients[0]!.email,
        state: "accepted" as const,
        providerMessageId: `gmail-${calls.length}`,
        reason: null
      }];
    }
  };
  return { operation, attempts, calls, repository, provider };
}

test("durable Gmail worker submits one separate message per recipient and persists accepted outcomes", async () => {
  const f = fixture();
  const service = new DurableBulkExecutionService(f.provider, f.repository, 10, {
    async issueForAttempt() { return "https://demo.example.invalid/unsubscribe/mock-token"; }
  });
  const result = await service.execute(f.operation.id, "worker-unit-test", 10);
  assert.equal(f.calls.length, 2);
  assert.ok(f.calls.every((call) => call.recipients.length === 1));
  assert.ok(f.calls.every((call) => call.recipients[0]?.email === "owner@example.invalid"));
  assert.ok(f.calls.every((call) => call.replyToEmail === "reply@example.invalid"));
  assert.ok(f.calls.every((call) => call.textContent.includes("https://demo.example.invalid/unsubscribe/")));
  assert.ok(f.calls.every((call) => call.textContent === "Plain text\n\nUnsubscribe: https://demo.example.invalid/unsubscribe/mock-token"));
  assert.ok(f.calls.every((call) => call.htmlContent?.includes('<a href="https://demo.example.invalid/unsubscribe/mock-token"')));
  assert.ok(f.calls.every((call) => call.htmlContent?.includes("Unsubscribe</a>")));
  assert.deepEqual(f.calls.map((call) => call.correlationId), f.attempts.map((attempt) => attempt.id));
  assert.deepEqual(f.attempts.map((attempt) => attempt.status), ["accepted", "accepted"]);
  assert.deepEqual(result.progress, {
    queued: 0, submitting: 0, accepted: 2, delivered: 0, failed: 0, not_attempted: 0, unknown: 0, bounced: 0
  });
  assert.equal(result.operation.status, "completed");
});

test("durable Gmail worker omits unsubscribe token and link when the sender opts out", async () => {
  const f = fixture();
  f.operation.include_unsubscribe_link = false;
  let issued = 0;
  const service = new DurableBulkExecutionService(f.provider, f.repository, 10, {
    async issueForAttempt() { issued += 1; return "https://demo.example.invalid/unsubscribe/should-not-exist"; }
  });
  await service.execute(f.operation.id, "worker-no-unsubscribe-test", 10);
  assert.equal(issued, 0, "No unsubscribe token should be created when the option is off.");
  assert.ok(f.calls.every((call) => call.textContent === "Plain text"));
  assert.ok(f.calls.every((call) => !call.htmlContent?.includes("Unsubscribe")));
});

test("background Gmail worker polls queued operations and processes them through the durable execution service", async () => {
  const f = fixture();
  const service = new DurableBulkExecutionService(f.provider, f.repository, 10, {
    async issueForAttempt() { return "https://demo.example.invalid/unsubscribe/worker-token"; }
  });
  const results = await service.processRunnableOperations("worker-background-test", 5, 10);
  assert.equal(results.length, 1);
  assert.equal(results[0]?.operationId, f.operation.id);
  assert.equal(results[0]?.status, "processed");
  assert.equal(results[0]?.result?.operation.status, "completed");
  assert.equal(f.calls.length, 2);
});

test("Gmail queue processing stops after each 50-recipient internal batch", async () => {
  const f = fixture(51);
  const service = new DurableBulkExecutionService(
    f.provider,
    f.repository,
    500,
    { async issueForAttempt() { return "https://demo.example.invalid/unsubscribe/mock-token"; } }
  );
  const result = await service.execute(f.operation.id, "worker-fifty-batch-test", 50);
  assert.equal(f.calls.length, 50);
  assert.equal(f.attempts.filter((attempt) => attempt.status === "accepted").length, 50);
  assert.equal(f.attempts.filter((attempt) => attempt.status === "queued").length, 1);
  assert.equal(result.stopReason, "batch_limit");
  assert.equal(result.progress.queued, 1);
});


test("durable execution rotates to the next Gmail sender when one sender quota is exhausted", async () => {
  const f = fixture(1);
  const attemptedScopes: string[] = [];
  const submittedScopes: string[] = [];
  const originalClaim = f.repository.claimNextAttempt.bind(f.repository);
  const operations = {
    ...f.repository,
    async claimNextAttempt(operationId: string, workerId: string, dailyLimit: number, leaseSeconds: number, quotaScope: string) {
      attemptedScopes.push(quotaScope);
      if (quotaScope === "gmail-owner-first") return { kind: "quota_exhausted" as const };
      return originalClaim(operationId, workerId, dailyLimit, leaseSeconds, quotaScope);
    }
  } as unknown as PostgresSendOperationRepository;
  const provider = {
    ...f.provider,
    async getQuotaScopes() { return ["gmail-owner-first", "gmail-owner-second"]; },
    async submit(input: { recipients: Array<{ email: string }>; replyToEmail: string; textContent: string; htmlContent?: string; correlationId?: string; quotaScope?: string }) {
      submittedScopes.push(input.quotaScope ?? "");
      return f.provider.submit(input);
    }
  };
  const service = new DurableBulkExecutionService(
    provider as never,
    operations,
    480,
    { async issueForAttempt() { return "https://example.invalid/unsubscribe/token"; } }
  );
  const result = await service.execute(f.operation.id, "rotating-worker", 1);
  assert.deepEqual(attemptedScopes, ["gmail-owner-first", "gmail-owner-second"]);
  assert.deepEqual(submittedScopes, ["gmail-owner-second"]);
  assert.equal(f.calls.length, 1);
  assert.equal(result.progress.accepted, 1);
});
