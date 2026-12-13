import { randomUUID } from "node:crypto";
import pg from "pg";
import { PostgresSendOperationRepository } from "../dist/src/send-operation-repository.js";
import { PostgresUnsubscribeRepository } from "../dist/src/unsubscribe-repository.js";
import { UnsubscribeService } from "../dist/src/unsubscribe-service.js";

const { Pool } = pg;
const databaseUrl = process.env.DATABASE_URL;
const baseUrl = process.env.BASE_URL?.replace(/\/+$/, "");
if (!databaseUrl || !baseUrl?.startsWith("https://")) {
  throw new Error("An isolated DATABASE_URL and HTTPS BASE_URL are required.");
}

const pool = new Pool({
  connectionString: databaseUrl,
  max: 3,
  ssl: { rejectUnauthorized: true }
});
const acceptanceLock = await pool.connect();
await acceptanceLock.query("SELECT pg_advisory_lock(hashtext($1))", ["simple-mailer-staging-live-acceptance"]);
const suffix = randomUUID();
const email = `unsubscribe-smoke-${suffix}@example.invalid`;
let operationId;
let attemptId;

async function requestWithWakeRetry(url, init) {
  let lastError;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      const response = await fetch(url, init);
      if (response.status !== 502 && response.status !== 503 && response.status !== 504) return response;
      lastError = new Error(`Staging returned HTTP ${response.status} while waking.`);
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 10000));
  }
  throw lastError ?? new Error("Staging did not become reachable.");
}

try {
  const health = await requestWithWakeRetry(`${baseUrl}/health`, { method: "GET" });
  const healthBody = await health.text();
  if (health.status !== 200 || !healthBody.includes('"status":"ok"')) {
    throw new Error(`Staging health did not become database-ready: HTTP ${health.status}.`);
  }

  const operations = new PostgresSendOperationRepository(pool);
  const unsubscribe = new UnsubscribeService(
    new PostgresUnsubscribeRepository(pool),
    baseUrl
  );
  const operation = await operations.createOperation({
    subject: "Automated unsubscribe acceptance fixture",
    bodyText: "This is a database-only fixture. No provider request is made.",
    replyToEmail: "reply@example.invalid",
    recipients: [{ email }]
  });
  operationId = operation.id;
  attemptId = operation.attempts[0]?.id;
  if (!attemptId) throw new Error("Fixture recipient attempt was not created.");

  const link = await unsubscribe.issueForAttempt(attemptId, email);
  const token = new URL(link).pathname.split("/").at(-1);
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new Error("Unsubscribe token format is invalid.");

  const preview = await requestWithWakeRetry(link, { method: "GET", redirect: "manual" });
  const previewHtml = await preview.text();
  if (preview.headers.get("cache-control") !== "no-store"
    || preview.headers.get("referrer-policy") !== "no-referrer"
    || preview.headers.get("x-robots-tag") !== "noindex, nofollow"
    || preview.headers.get("x-content-type-options") !== "nosniff"
    || !/default-src 'none'/.test(preview.headers.get("content-security-policy") ?? "")) {
    throw new Error("Unsubscribe preview is missing bearer-token page security headers.");
  }
  if (preview.status !== 200 || !previewHtml.includes("Confirm unsubscribe")) {
    throw new Error(`Unsubscribe preview failed: HTTP ${preview.status}.`);
  }
  const before = await pool.query(
    "SELECT count(*)::int AS count FROM suppression_entries WHERE email_normalized = lower($1) AND removed_at IS NULL",
    [email]
  );
  if (before.rows[0]?.count !== 0) throw new Error("GET unexpectedly applied suppression.");

  const confirmationUrl = `${baseUrl}/unsubscribe/${token}/confirm`;
  const first = await requestWithWakeRetry(confirmationUrl, { method: "POST", redirect: "manual" });
  const firstHtml = await first.text();
  if (first.headers.get("cache-control") !== "no-store"
    || first.headers.get("referrer-policy") !== "no-referrer"
    || first.headers.get("x-robots-tag") !== "noindex, nofollow"
    || first.headers.get("x-content-type-options") !== "nosniff") {
    throw new Error("Unsubscribe confirmation is missing bearer-token page security headers.");
  }
  if (first.status !== 200 || !firstHtml.includes("You are unsubscribed")) {
    throw new Error(`Explicit unsubscribe confirmation failed: HTTP ${first.status}.`);
  }
  const second = await requestWithWakeRetry(confirmationUrl, { method: "POST", redirect: "manual" });
  const secondHtml = await second.text();
  if (second.status !== 200 || !secondHtml.includes("Already unsubscribed")) {
    throw new Error("Repeated confirmation was not idempotent.");
  }

  const state = await pool.query(
    `SELECT
       (SELECT count(*)::int FROM suppression_entries WHERE email_normalized = lower($1) AND removed_at IS NULL) AS active_suppressions,
       (SELECT count(*)::int FROM unsubscribe_events e JOIN unsubscribe_tokens t ON t.id = e.token_id WHERE t.recipient_attempt_id = $2 AND e.event_type = 'unsubscribed') AS unsubscribe_events,
       (SELECT count(*)::int FROM audit_events WHERE actor_id = lower($1) AND event_type = 'recipient_unsubscribed') AS audit_events`,
    [email, attemptId]
  );
  const row = state.rows[0];
  if (row?.active_suppressions !== 1 || row?.unsubscribe_events !== 1 || row?.audit_events !== 1) {
    throw new Error("Persisted suppression/event/audit counts did not match exactly one.");
  }
  const probeMessageId = `staging-webhook-probe-${suffix}`;
  const webhookBefore = await pool.query(
    "SELECT count(*)::int AS count FROM provider_webhook_events WHERE provider_message_id = $1",
    [probeMessageId]
  );
  const webhook = await fetch(`${baseUrl}/webhooks/brevo`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer deliberately-invalid-staging-probe"
    },
    body: JSON.stringify({
      event: "delivered",
      email,
      "message-id": probeMessageId,
      ts_event: Math.floor(Date.now() / 1000),
      "X-Mailin-custom": `simple-mailer-attempt:${attemptId}`
    })
  });
  if (webhook.status !== 401 && webhook.status !== 503) {
    throw new Error(`Webhook fail-closed probe returned unexpected HTTP ${webhook.status}.`);
  }
  const webhookAfter = await pool.query(
    "SELECT count(*)::int AS count FROM provider_webhook_events WHERE provider_message_id = $1",
    [probeMessageId]
  );
  if (webhookAfter.rows[0]?.count !== webhookBefore.rows[0]?.count) {
    throw new Error("Unauthenticated webhook probe changed the provider event ledger.");
  }
  console.log(`Live staging unsubscribe lifecycle passed; unauthenticated Brevo webhook probe failed closed with HTTP ${webhook.status} and no ledger change.`);
} finally {
  if (operationId) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        "DELETE FROM unsubscribe_events WHERE token_id IN (SELECT id FROM unsubscribe_tokens WHERE recipient_attempt_id = $1)",
        [attemptId]
      );
      await client.query("DELETE FROM unsubscribe_tokens WHERE recipient_attempt_id = $1", [attemptId]);
      await client.query(
        "DELETE FROM audit_events WHERE actor_id = lower($1) AND event_type = 'recipient_unsubscribed'",
        [email]
      );
      await client.query(
        "DELETE FROM suppression_entries WHERE email_normalized = lower($1) AND source = 'recipient' AND reason = 'unsubscribe'",
        [email]
      );
      await client.query("DELETE FROM recipient_attempts WHERE operation_id = $1", [operationId]);
      await client.query("DELETE FROM send_operations WHERE id = $1", [operationId]);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      console.error("Fixture cleanup failed; inspect only the isolated test database.", error);
      throw error;
    } finally {
      client.release();
    }
  }
  await acceptanceLock.query("SELECT pg_advisory_unlock(hashtext($1))", ["simple-mailer-staging-live-acceptance"]);
  acceptanceLock.release();
  await pool.end();
}
