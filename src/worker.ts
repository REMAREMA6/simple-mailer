import { randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool, type PoolClient } from "pg";
import { AccountContext, AccountScopedDatabase } from "./account-database.js";
import { BrevoCredentialCipher } from "./brevo-credential-crypto.js";
import { BrevoCredentialRepository } from "./brevo-credential-repository.js";
import { BrevoSubmissionService, parseTestRecipientAllowlist } from "./brevo-submission.js";
import { isWorkerSendingEnabled } from "./worker-config.js";
import { DurableBulkExecutionService } from "./durable-bulk-execution.js";
import { PostgresSendOperationRepository } from "./send-operation-repository.js";
import { PostgresSenderRepository } from "./sender-repository.js";
import { SenderService } from "./sender.js";
import { PostgresUnsubscribeRepository } from "./unsubscribe-repository.js";
import { UnsubscribeService } from "./unsubscribe-service.js";

function boundedInteger(raw: string | undefined, fallback: number, min: number, max: number): number {
  const value = raw === undefined ? fallback : Number(raw);
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new Error(`Worker configuration must be an integer between ${min} and ${max}.`);
  }
  return value;
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  const appDatabaseUrl = process.env.DATABASE_APP_URL;
  const legacyApiKey = process.env.BREVO_API_KEY?.trim();
  const encryptionKey = process.env.BREVO_CREDENTIAL_ENCRYPTION_KEY;
  const publicAppUrl = process.env.APP_BASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required for the background worker.");
  if (!appDatabaseUrl) throw new Error("DATABASE_APP_URL is required for account-scoped worker queries.");
  if (!encryptionKey) throw new Error("BREVO_CREDENTIAL_ENCRYPTION_KEY is required for the background worker.");
  if (!publicAppUrl) throw new Error("APP_BASE_URL is required for secure unsubscribe links.");

  const pollIntervalMs = boundedInteger(process.env.BULK_WORKER_POLL_MS, 5000, 1000, 60000);
  const batchLimit = boundedInteger(process.env.BULK_WORKER_BATCH_LIMIT, 100, 1, 500);
  const operationLimit = boundedInteger(process.env.BULK_WORKER_OPERATION_LIMIT, 10, 1, 100);
  const dailyLimit = boundedInteger(process.env.BREVO_DAILY_SEND_LIMIT, 100, 1, 10000);
  const allowlist = parseTestRecipientAllowlist(process.env.BREVO_TEST_RECIPIENT_ALLOWLIST);
  const testSendingEnabled = isWorkerSendingEnabled(process.env);
  const workerId = process.env.BULK_WORKER_ID?.trim() || randomUUID();

  const pool = new Pool({ connectionString: databaseUrl, max: 5, ssl: { rejectUnauthorized: true } });
  const appPool = new Pool({ connectionString: appDatabaseUrl, max: 5, ssl: { rejectUnauthorized: true } });
  const accountContext = new AccountContext();
  const scopedDatabase = new AccountScopedDatabase(appPool, accountContext) as unknown as PoolClient;
  const credentialCipher = new BrevoCredentialCipher(encryptionKey);
  const credentials = new BrevoCredentialRepository(pool, credentialCipher, accountContext);
  await credentials.bootstrapLegacyCredential(legacyApiKey);
  const resolveApiKey = () => credentials.getCurrentAccountApiKey();
  const sender = new SenderService(new PostgresSenderRepository(scopedDatabase), resolveApiKey);
  const provider = new BrevoSubmissionService(sender, resolveApiKey, allowlist);
  const operations = new PostgresSendOperationRepository(scopedDatabase);
  const unsubscribe = new UnsubscribeService(new PostgresUnsubscribeRepository(pool), publicAppUrl);
  const execution = new DurableBulkExecutionService(provider, operations, dailyLimit, unsubscribe);

  let stopping = false;
  const stop = () => { stopping = true; };
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
  console.info(JSON.stringify({
    event: "bulk_worker_started",
    workerId,
    mode: testSendingEnabled ? "restricted_test_allowlist" : "idle_test_sending_disabled",
    pollIntervalMs,
    batchLimit,
    operationLimit
  }));

  try {
    while (!stopping) {
      if (testSendingEnabled) {
        try {
          const accounts = await pool.query<{ id: string }>("SELECT id FROM app_account ORDER BY created_at, id");
          for (const account of accounts.rows) {
            const results = await accountContext.run(async () => {
              accountContext.setAccountId(account.id);
              return execution.processRunnableOperations(workerId, operationLimit, batchLimit);
            });
            for (const item of results) {
            if (item.status === "error") {
              console.error(JSON.stringify({ event: "bulk_operation_worker_error", operationId: item.operationId }));
            } else if (item.result) {
              console.info(JSON.stringify({
                event: "bulk_operation_batch_processed",
                operationId: item.operationId,
                progress: item.result.progress,
                stopReason: item.result.stopReason,
                status: item.result.operation.status
              }));
            }
            }
          }
        } catch (error) {
          console.error(JSON.stringify({
            event: "bulk_worker_poll_error",
            message: error instanceof Error ? error.message : "Unknown worker error."
          }));
        }
      }
      if (!stopping) await delay(pollIntervalMs);
    }
  } finally {
    await Promise.all([pool.end(), appPool.end()]);
    console.info(JSON.stringify({ event: "bulk_worker_stopped", workerId }));
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Background worker failed.");
    process.exitCode = 1;
  });
}
