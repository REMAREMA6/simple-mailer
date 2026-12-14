import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool, type PoolClient } from "pg";
import { PostgresSendOperationRepository } from "../src/send-operation-repository.js";
import { DurableBulkExecutionService } from "../src/durable-bulk-execution.js";

const databaseUrl = process.env.DATABASE_URL;

async function setTestAccount(client: PoolClient): Promise<void> {
  const account = await client.query<{ id: string }>(
    "SELECT id FROM app_account ORDER BY created_at, id LIMIT 1"
  );
  const accountId = account.rows[0]?.id;
  if (!accountId) throw new Error("The isolated Neon test database needs an existing owner account.");
  await client.query("SELECT set_config('app.account_id', $1, true)", [accountId]);
}

test("bulk execution claims are quota-limited, cancellable, recover conservatively and report persisted progress", {
  skip: !databaseUrl
}, async () => {
  const pool = new Pool({ connectionString: databaseUrl, max: 2, ssl: { rejectUnauthorized: true } });
  const client = await pool.connect();
  const repository = new PostgresSendOperationRepository(client);
  const suffix = randomUUID();
  const quotaScope = `test_${suffix}`;
  let operationId = "";
  try {
    await client.query("BEGIN");
    await setTestAccount(client);
    const operation = await repository.createOperation({
      subject: `O-007 recovery ${suffix}`,
      bodyText: "Durable bulk recovery test.",
      replyToEmail: "reply@example.invalid",
      recipients: [
        { email: `one-${suffix}@example.invalid` },
        { email: `two-${suffix}@example.invalid` },
        { email: `three-${suffix}@example.invalid` }
      ]
    });
    operationId = operation.id;

    const first = await repository.claimNextAttempt(operation.id, "worker-a", 2, 120, quotaScope);
    const second = await repository.claimNextAttempt(operation.id, "worker-b", 2, 120, quotaScope);
    assert.equal(first.kind, "claimed");
    assert.equal(second.kind, "claimed");
    if (first.kind !== "claimed" || second.kind !== "claimed") throw new Error("Expected two claimed occurrences.");
    assert.notEqual(first.attempt.id, second.attempt.id, "two workers must not claim the same occurrence");

    const quota = await repository.claimNextAttempt(operation.id, "worker-c", 2, 120, quotaScope);
    assert.equal(quota.kind, "quota_exhausted");
    assert.equal(await repository.recordOutcome({
      operationId: operation.id, attemptId: first.attempt.id, state: "accepted", providerMessageId: "mock-accepted"
    }), true);
    assert.equal(await repository.recordOutcome({
      operationId: operation.id, attemptId: second.attempt.id, state: "failed", reason: "mock provider rejection"
    }), true);
    assert.equal(await repository.finalizeOperation(operation.id), "partial");
    const progress = await repository.getProgress(operation.id);
    assert.deepEqual(progress, {
      queued: 0, submitting: 0, accepted: 1, delivered: 0, failed: 1,
      not_attempted: 1, unknown: 0, bounced: 0
    });

    const operational = await repository.getOperationalSummary();
    assert.ok(operational.failedLast30Days >= 1, "recent provider rejections should be visible in the operational summary");
    assert.ok(operational.notSentLast30Days >= 1, "quota-blocked recipients should be visible as not sent");
    assert.ok(Number.isInteger(operational.processing) && Number.isInteger(operational.waiting));

    await client.query("DELETE FROM send_quota_usage WHERE quota_day = (now() AT TIME ZONE 'UTC')::date AND quota_scope = $1", [quotaScope]);

    const raisedScope = `raised_${suffix}`;
    const raisedOperation = await repository.createOperation({
      subject: `O-007 quota raise ${suffix}`, bodyText: "Quota limit can increase safely.", replyToEmail: "reply@example.invalid",
      recipients: [{ email: `raise-one-${suffix}@example.invalid` }, { email: `raise-two-${suffix}@example.invalid` }]
    });
    assert.equal((await repository.claimNextAttempt(raisedOperation.id, "worker-raise-a", 1, 120, raisedScope)).kind, "claimed");
    assert.equal((await repository.claimNextAttempt(raisedOperation.id, "worker-raise-b", 3, 120, raisedScope)).kind, "claimed");
    const raisedQuota = await client.query<{ daily_limit: number; reserved_count: number }>("SELECT daily_limit, reserved_count FROM send_quota_usage WHERE quota_day = (now() AT TIME ZONE 'UTC')::date AND quota_scope = $1", [raisedScope]);
    assert.deepEqual(raisedQuota.rows[0], { daily_limit: 3, reserved_count: 2 });
    const loweredScope = `lowered_${suffix}`;
    const loweredOperation = await repository.createOperation({
      subject: `O-007 quota lower ${suffix}`, bodyText: "Quota limit cannot invalidate existing reservations.", replyToEmail: "reply@example.invalid",
      recipients: [{ email: `lower-one-${suffix}@example.invalid` }, { email: `lower-two-${suffix}@example.invalid` }, { email: `lower-three-${suffix}@example.invalid` }]
    });
    assert.equal((await repository.claimNextAttempt(loweredOperation.id, "worker-lower-a", 3, 120, loweredScope)).kind, "claimed");
    assert.equal((await repository.claimNextAttempt(loweredOperation.id, "worker-lower-b", 3, 120, loweredScope)).kind, "claimed");
    assert.equal((await repository.claimNextAttempt(loweredOperation.id, "worker-lower-c", 1, 120, loweredScope)).kind, "quota_exhausted");
    const loweredQuota = await client.query<{ daily_limit: number; reserved_count: number }>("SELECT daily_limit, reserved_count FROM send_quota_usage WHERE quota_day = (now() AT TIME ZONE 'UTC')::date AND quota_scope = $1", [loweredScope]);
    assert.deepEqual(loweredQuota.rows[0], { daily_limit: 2, reserved_count: 2 });
    await client.query("DELETE FROM send_quota_usage WHERE quota_day = (now() AT TIME ZONE 'UTC')::date AND quota_scope IN ($1, $2)", [raisedScope, loweredScope]);

    const cancelledOperation = await repository.createOperation({
      subject: `O-007 cancellation ${suffix}`,
      bodyText: "Cancellation test.",
      replyToEmail: "reply@example.invalid",
      recipients: [
        { email: `cancel-one-${suffix}@example.invalid` },
        { email: `cancel-two-${suffix}@example.invalid` }
      ]
    });
    const inFlight = await repository.claimNextAttempt(cancelledOperation.id, "worker-cancel", 10, 120, quotaScope);
    assert.equal(inFlight.kind, "claimed");
    assert.equal(await repository.cancelOperation(cancelledOperation.id), true);
    const cancelling = await repository.getOperation(cancelledOperation.id);
    assert.equal(cancelling?.status, "cancelled");
    assert.equal(cancelling?.completed_at, null, "in-flight provider work must remain visible until it settles");
    if (inFlight.kind !== "claimed") throw new Error("Expected an in-flight attempt.");
    assert.equal(await repository.recordOutcome({
      operationId: cancelledOperation.id, attemptId: inFlight.attempt.id, state: "accepted", providerMessageId: "accepted-before-cancel"
    }), true);
    assert.equal(await repository.finalizeOperation(cancelledOperation.id), "cancelled");
    const cancelled = await repository.getOperation(cancelledOperation.id);
    assert.equal(cancelled?.attempts.filter((attempt) => attempt.status === "accepted").length, 1);
    assert.equal(cancelled?.attempts.filter((attempt) => attempt.status === "not_attempted").length, 1);

    const recoveryOperation = await repository.createOperation({
      subject: `O-007 restart ${suffix}`,
      bodyText: "Crash recovery test.",
      replyToEmail: "reply@example.invalid",
      recipients: [{ email: `restart-${suffix}@example.invalid` }]
    });
    const leased = await repository.claimNextAttempt(recoveryOperation.id, "worker-crash", 10, 120, quotaScope);
    assert.equal(leased.kind, "claimed");
    if (leased.kind !== "claimed") throw new Error("Expected a leased attempt.");
    await client.query("UPDATE recipient_attempts SET lease_expires_at = now() - interval '1 second' WHERE id = $1", [leased.attempt.id]);
    const resumed = await repository.claimNextAttempt(recoveryOperation.id, "worker-resume", 10, 120, quotaScope);
    assert.equal(resumed.kind, "unknown_reconciliation_required");
    const recovered = await repository.getOperation(recoveryOperation.id);
    assert.equal(recovered?.attempts[0]?.status, "unknown");
    assert.notEqual(recovered?.attempts[0]?.status, "queued", "an ambiguous attempt must never be blindly retried");
  } finally {
    await client.query("ROLLBACK");
    client.release();
    await pool.end();
  }
});

test("provider-reported remaining credits cap submissions and zero credits block without provider calls", {
  skip: !databaseUrl
}, async () => {
  const pool = new Pool({ connectionString: databaseUrl, max: 2, ssl: { rejectUnauthorized: true } });
  const client = await pool.connect();
  const repository = new PostgresSendOperationRepository(client);
  const suffix = randomUUID();
  const twoCreditScope = `provider_${suffix}`;
  const zeroCreditScope = `provider_zero_${suffix}`;
  let submitted = 0;
  try {
    await client.query("BEGIN");
    await setTestAccount(client);
    const twoCreditOperation = await repository.createOperation({
      subject: `O-007 provider cap ${suffix}`, bodyText: "Only two provider credits remain.", replyToEmail: "reply@example.invalid",
      recipients: [{ email: `provider-one-${suffix}@example.invalid` }, { email: `provider-two-${suffix}@example.invalid` }, { email: `provider-three-${suffix}@example.invalid` }]
    });
    const provider = {
      async submit(input: { recipients: Array<{ email: string }> }) {
        submitted += 1;
        return [{ recipient: input.recipients[0]!.email, state: "accepted" as const, providerMessageId: `provider-${submitted}`, reason: null }];
      }
    };
    const quota = {
      async getQuota() {
        return { planType: "free", planLabel: "Free", dailyLimit: 300, usedToday: 298, remainingCredits: 2, resetDescription: "Daily", periodEndsAt: null, checkedAt: "2026-12-14T02:00:00.000Z", cached: false, stale: false };
      }
    };
    const execution = new DurableBulkExecutionService(provider as never, repository, 300, { async issueForAttempt() { return "https://example.invalid/unsubscribe/token"; } }, 120, quota, twoCreditScope);
    const limited = await execution.execute(twoCreditOperation.id, "provider-cap-worker", 3);
    assert.equal(submitted, 2, "the worker must not submit more than Brevo credits remaining");
    assert.equal(limited.stopReason, "quota_exhausted");
    assert.equal(limited.progress.accepted, 2);
    assert.equal(limited.progress.not_attempted, 1);

    const zeroCreditOperation = await repository.createOperation({
      subject: `O-007 zero provider credits ${suffix}`, bodyText: "No provider credits remain.", replyToEmail: "reply@example.invalid",
      recipients: [{ email: `zero-one-${suffix}@example.invalid` }, { email: `zero-two-${suffix}@example.invalid` }]
    });
    const zeroQuota = {
      async getQuota() {
        return { planType: "free", planLabel: "Free", dailyLimit: 300, usedToday: 300, remainingCredits: 0, resetDescription: "Daily", periodEndsAt: null, checkedAt: "2026-12-14T02:01:00.000Z", cached: false, stale: false };
      }
    };
    const zeroExecution = new DurableBulkExecutionService(provider as never, repository, 300, { async issueForAttempt() { return "https://example.invalid/unsubscribe/token"; } }, 120, zeroQuota, zeroCreditScope);
    const blocked = await zeroExecution.execute(zeroCreditOperation.id, "provider-zero-worker", 3);
    assert.equal(submitted, 2, "zero credits must block before provider submission");
    assert.equal(blocked.stopReason, "quota_exhausted");
    assert.equal(blocked.progress.not_attempted, 2);

    const staleOperation = await repository.createOperation({
      subject: `O-007 stale provider quota ${suffix}`, bodyText: "Stale account snapshots must pause sends.", replyToEmail: "reply@example.invalid",
      recipients: [{ email: `stale-one-${suffix}@example.invalid` }]
    });
    const staleQuota = {
      async getQuota() {
        return { planType: "free", planLabel: "Free", dailyLimit: 300, usedToday: 0, remainingCredits: 300, resetDescription: "Daily", periodEndsAt: null, checkedAt: "2026-12-14T01:00:00.000Z", cached: true, stale: true };
      }
    };
    const staleExecution = new DurableBulkExecutionService(provider as never, repository, 300, { async issueForAttempt() { return "https://example.invalid/unsubscribe/token"; } }, 120, staleQuota, `provider_stale_${suffix}`);
    await assert.rejects(staleExecution.execute(staleOperation.id, "provider-stale-worker", 3), /stale/);
    assert.equal(submitted, 2, "stale provider credits must never reach the provider submission method");
    const stalePersisted = await repository.getOperation(staleOperation.id);
    assert.equal(stalePersisted?.attempts[0]?.status, "queued", "the pending recipient remains resumable after a provider quota outage");
  } finally {
    await client.query("ROLLBACK");
    client.release();
    await pool.end();
  }
});
test("concurrent workers cannot claim the same queued recipient occurrence", {
  skip: !databaseUrl
}, async () => {
  const pool = new Pool({ connectionString: databaseUrl, max: 4, ssl: { rejectUnauthorized: true } });
  const suffix = randomUUID();
  const quotaScope = `test_${suffix}`;
  let operationId = "";
  let createClient: PoolClient | undefined;
  const workerClients: PoolClient[] = [];
  try {
    createClient = await pool.connect();
    await createClient.query("BEGIN");
    await setTestAccount(createClient);
    const createRepository = new PostgresSendOperationRepository(createClient);
    const operation = await createRepository.createOperation({
      subject: `O-007 concurrency ${suffix}`,
      bodyText: "Two workers race for the same durable queue.",
      replyToEmail: "reply@example.invalid",
      recipients: [
        { email: `race-one-${suffix}@example.invalid` },
        { email: `race-two-${suffix}@example.invalid` }
      ]
    });
    operationId = operation.id;
    await createClient.query("COMMIT");
    createClient.release();
    createClient = undefined;

    const [workerA, workerB] = await Promise.all([pool.connect(), pool.connect()]);
    workerClients.push(workerA, workerB);
    await Promise.all(workerClients.map(async (client) => {
      await client.query("BEGIN");
      await setTestAccount(client);
    }));
    const [claimsA, claimsB] = await Promise.all([
      new PostgresSendOperationRepository(workerA).claimNextAttempt(operation.id, "concurrent-worker-a", 100, 120, quotaScope),
      new PostgresSendOperationRepository(workerB).claimNextAttempt(operation.id, "concurrent-worker-b", 100, 120, quotaScope)
    ]);
    const claims = [claimsA, claimsB];
    assert.ok(claims.every((claim) => claim.kind === "claimed"));
    const claimedIds = claims.flatMap((claim) => claim.kind === "claimed" ? [claim.attempt.id] : []);
    assert.equal(new Set(claimedIds).size, 2);
    assert.equal(claimedIds.length, 2);
  } finally {
    if (createClient) {
      await createClient.query("ROLLBACK").catch(() => undefined);
      createClient.release();
    }
    for (const client of workerClients) {
      await client.query("ROLLBACK").catch(() => undefined);
      client.release();
    }
    if (operationId) {
      const cleanup = await pool.connect();
      try {
        await cleanup.query("BEGIN");
        await setTestAccount(cleanup);
        await cleanup.query("DELETE FROM recipient_attempts WHERE operation_id = $1", [operationId]);
        await cleanup.query("DELETE FROM send_operations WHERE id = $1", [operationId]);
        await cleanup.query("DELETE FROM send_quota_usage WHERE quota_day = (now() AT TIME ZONE 'UTC')::date AND quota_scope = $1 AND reserved_count = 2", [quotaScope]);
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
