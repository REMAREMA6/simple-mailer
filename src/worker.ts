import { randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool, type PoolClient } from "pg";
import { AccountContext, AccountScopedDatabase } from "./account-database.js";
import { GmailCredentialCipher } from "./gmail-credential-crypto.js";
import { GmailCredentialRepository } from "./gmail-credential-repository.js";
import { GmailSmtpService } from "./gmail-smtp.js";
import { GmailSubmissionService } from "./gmail-submission.js";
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

export async function startGmailWorker(): Promise<void> {
  const ownerDatabaseUrl = process.env.DATABASE_URL;
  const encryptionKey = process.env.GMAIL_CREDENTIAL_ENCRYPTION_KEY;
  const publicAppUrl = process.env.APP_BASE_URL;
  if (!ownerDatabaseUrl) throw new Error("DATABASE_URL is required for account discovery.");
  if (!encryptionKey) throw new Error("GMAIL_CREDENTIAL_ENCRYPTION_KEY is required for Gmail sending.");
  if (!publicAppUrl) throw new Error("APP_BASE_URL is required for secure unsubscribe links.");

  const pollIntervalMs = boundedInteger(process.env.BULK_WORKER_POLL_MS, 5000, 1000, 60000);
  const batchLimit = boundedInteger(process.env.BULK_WORKER_BATCH_LIMIT, 50, 1, 50);
  const operationLimit = boundedInteger(process.env.BULK_WORKER_OPERATION_LIMIT, 10, 1, 100);
  const dailyLimit = boundedInteger(process.env.GMAIL_DAILY_SEND_LIMIT, 480, 1, 10000);
  const sendingEnabled = isWorkerSendingEnabled(process.env);
  const runOnce = process.env.BULK_WORKER_ONCE === "true";
  if (runOnce && !sendingEnabled) throw new Error("GMAIL_SENDING_ENABLED=true is required for a one-shot GitHub Actions worker.");
  const workerId = process.env.BULK_WORKER_ID?.trim() || randomUUID();

  const ownerPool = new Pool({ connectionString: ownerDatabaseUrl, max: 2, ssl: { rejectUnauthorized: true } });
  // The owner web service and its queue worker share the same database connection.
  const appPool = ownerPool;

  const accountContext = new AccountContext();
  const accountDatabase = new AccountScopedDatabase(appPool, accountContext);
  const scopedClient = accountDatabase as unknown as PoolClient;
  const credentials = new GmailCredentialRepository(ownerPool, new GmailCredentialCipher(encryptionKey));
  const smtp = new GmailSmtpService();

  let stopping = false;
  const stop = () => { stopping = true; };
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
  console.info(JSON.stringify({
    event: "gmail_worker_started",
    workerId,
    mode: runOnce ? "one_shot" : sendingEnabled ? "sending_enabled" : "idle_sending_disabled",
    pollIntervalMs,
    batchLimit,
    operationLimit
  }));

  try {
    while (!stopping) {
      if (sendingEnabled) {
        try {
          const accounts = await ownerPool.query<{ id: string }>(
            "SELECT id FROM app_account ORDER BY created_at, id LIMIT 1"
          );
          for (const account of accounts.rows) {
            if (stopping) break;
            await accountContext.run(async () => {
              accountContext.setAccountId(account.id);
              const sender = new SenderService(new PostgresSenderRepository(scopedClient));
              const provider = new GmailSubmissionService(
                () => accountContext.current()?.accountId ?? null,
                credentials,
                sender,
                smtp
              );
              const operations = new PostgresSendOperationRepository(scopedClient);
              const unsubscribe = new UnsubscribeService(
                new PostgresUnsubscribeRepository(scopedClient),
                publicAppUrl
              );
              const execution = new DurableBulkExecutionService(
                provider,
                operations,
                dailyLimit,
                unsubscribe,
                120,
                `gmail-${account.id}`
              );
              let continueAccountWork = true;
              while (continueAccountWork) {
                const results = await execution.processRunnableOperations(workerId, operationLimit, batchLimit);
                continueAccountWork = results.some((item) => item.result?.stopReason === "batch_limit");
                for (const item of results) {
                  if (item.status === "error") {
                    throw new Error(`Queue processing failed for operation ${item.operationId}.`);
                  }
                  if (item.result) {
                    console.info(JSON.stringify({
                      event: "gmail_operation_batch_processed",
                      accountId: account.id,
                      operationId: item.operationId,
                      progress: item.result.progress,
                      stopReason: item.result.stopReason,
                      status: item.result.operation.status
                    }));
                  }
                }
                if (runOnce && results.length === 0) continueAccountWork = false;
              }
            });
          }
        } catch (error) {
          console.error(JSON.stringify({
            event: "gmail_worker_poll_error",
            message: error instanceof Error ? error.message : "Unknown worker error."
          }));
          if (runOnce) throw error;
        }
      }
      if (runOnce) break;
      if (!stopping) await delay(pollIntervalMs);
    }
  } finally {
    if (appPool !== ownerPool) await appPool.end();
    await ownerPool.end();
    console.info(JSON.stringify({ event: "gmail_worker_stopped", workerId }));
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startGmailWorker().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Background worker failed.");
    process.exitCode = 1;
  });
}
