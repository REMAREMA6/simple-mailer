import test from "node:test";
import assert from "node:assert/strict";
import { GithubRunnerBatchService } from "../src/github-runner-batch.js";

test("failed GitHub workflow dispatch releases claimed recipients and quota", async () => {
  const statements: string[] = [];
  const attemptId = "11111111-1111-4111-8111-111111111111";
  let claimCount = 0;
  const db = {
    async query(sql: string) {
      statements.push(sql);
      return { rows: [], rowCount: 1 };
    }
  };
  const operations = {
    async getOperation() {
      return {
        id: "operation-id",
        cancelled_at: null,
        include_unsubscribe_link: false,
        body_snapshot: "test body",
        subject_snapshot: "test subject",
        reply_to_email_snapshot: "reply@example.com"
      };
    },
    async getDailyQuotaUsage() { return { reservedCount: 0 }; },
    async claimNextAttempt() {
      claimCount += 1;
      return claimCount === 1
        ? { kind: "claimed", attempt: { id: attemptId, recipient_email: "mifedike@gmail.com" } }
        : { kind: "empty" };
    },
    async recordOutcome() { return true; },
    async finalizeOperation() { return true; }
  };
  const service = new GithubRunnerBatchService(
    { query: db.query } as never,
    { query: db.query } as never,
    { list: async () => [{ id: "credential-id", email: "sender@example.com", appPassword: "secret" }], getById: async () => null } as never,
    operations as never,
    { getConfig: async () => ({ display_name: "Simple Mailer", reply_to_email: "reply@example.com" }) } as never,
    { issueForAttempt: async () => null } as never,
    480,
    async () => { throw new Error("GitHub dispatch failed"); }
  );

  await assert.rejects(() => service.createAndDispatch("account-id", "operation-id"), /GitHub dispatch failed/);
  assert.ok(statements.some((sql) => /UPDATE recipient_attempts[\s\S]*status = 'queued'/.test(sql)));
  assert.ok(statements.some((sql) => /DELETE FROM send_quota_reservations/.test(sql)));
  assert.ok(statements.some((sql) => /UPDATE github_runner_batches[\s\S]*status = 'failed'/.test(sql)));
  assert.ok(statements.some((sql) => sql.includes("dispatch_token_expires_at <= now()") && sql.includes("claimed_at IS NULL")));
});
