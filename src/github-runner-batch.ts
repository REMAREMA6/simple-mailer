import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import type { GmailCredentialRepository } from "./gmail-credential-repository.js";
import type { PostgresSendOperationRepository } from "./send-operation-repository.js";
import type { SenderService } from "./sender.js";
import type { UnsubscribeService } from "./unsubscribe-service.js";

type RunnerMessage = {
  attemptId: string;
  to: string;
  subject: string;
  text: string;
  html: string;
};

type RunnerPayload = {
  sender: { email: string; displayName: string; replyTo: string };
  messages: RunnerMessage[];
};

function tokenHash(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function quotaScope(accountId: string, email: string): string {
  const emailHash = createHash("sha256").update(email.toLowerCase()).digest("hex").slice(0, 32);
  return `gmail-${accountId}-${emailHash}`;
}

export class GithubRunnerBatchService {
  constructor(
    private readonly lookupDb: Pick<Pool, "query">,
    private readonly db: Pick<PoolClient, "query">,
    private readonly credentials: Pick<GmailCredentialRepository, "list" | "getById">,
    private readonly operations: Pick<PostgresSendOperationRepository,
      "getOperation" | "claimNextAttempt" | "getDailyQuotaUsage" | "recordOutcome" | "finalizeOperation">,
    private readonly sender: Pick<SenderService, "getConfig">,
    private readonly unsubscribe: Pick<UnsubscribeService, "issueForAttempt">,
    private readonly dailyLimit: number,
    private readonly dispatch: (batchId: string, token: string) => Promise<void>
  ) {}

  async createAndDispatch(accountId: string, operationId: string): Promise<{ batchId: string; recipientCount: number } | null> {
    // A dispatched batch that expired without being claimed cannot have reached SMTP.
    // Expire it atomically, return its still-submitting attempts to the queue, and
    // release their quota reservations so the existing operation can be resumed.
    await this.db.query(
      `WITH expired_batches AS (
         UPDATE github_runner_batches
         SET status = 'expired', completed_at = now()
         WHERE account_id = $1 AND operation_id = $2 AND status = 'dispatched'
           AND claimed_at IS NULL AND dispatch_token_expires_at <= now()
         RETURNING attempt_ids
       ),
       requeued_attempts AS (
         UPDATE recipient_attempts AS attempt
         SET status = 'queued', lease_owner = NULL, lease_expires_at = NULL, updated_at = now()
         FROM expired_batches
         WHERE attempt.account_id = $1
           AND attempt.id = ANY(expired_batches.attempt_ids)
           AND attempt.status = 'submitting'
         RETURNING attempt.id
       )
       DELETE FROM send_quota_reservations AS reservation
       USING requeued_attempts
       WHERE reservation.account_id = $1
         AND reservation.attempt_id = requeued_attempts.id
      `,
      [accountId, operationId]
    );
    const operation = await this.operations.getOperation(operationId);
    if (!operation || operation.cancelled_at) return null;
    const available = await this.credentials.list(accountId);
    if (!available.length) throw new Error("Connect a Gmail account before sending.");
    const senderConfig = await this.sender.getConfig();
    if (!senderConfig.display_name.trim() || !senderConfig.reply_to_email.trim()) {
      throw new Error("Complete sender name and Reply-To settings before sending.");
    }

    const batchLimit = 25;
    for (const credential of available) {
      const scope = quotaScope(accountId, credential.email);
      const usage = await this.operations.getDailyQuotaUsage(scope);
      if (usage.reservedCount >= this.dailyLimit) continue;
      const messages: RunnerMessage[] = [];
      const attemptIds: string[] = [];
      for (let index = 0; index < batchLimit; index += 1) {
        const claim = await this.operations.claimNextAttempt(operationId, `github-${randomUUID()}`, this.dailyLimit, 1800, scope);
        if (claim.kind !== "claimed") break;
        const attempt = claim.attempt;
        const unsubscribeUrl = operation.include_unsubscribe_link !== false
          ? await this.unsubscribe.issueForAttempt(attempt.id, attempt.recipient_email)
          : null;
        const escapedBody = operation.body_snapshot.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
        const escapedUrl = unsubscribeUrl?.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
        const html = escapedBody.replace(/\r?\n/g, "<br>") + (escapedUrl
          ? `<p style="margin-top:24px;font-size:12px;color:#666"><a href="${escapedUrl}" style="color:#555;text-decoration:underline">Unsubscribe</a></p>`
          : "");
        messages.push({
          attemptId: attempt.id,
          to: attempt.recipient_email,
          subject: operation.subject_snapshot,
          text: operation.body_snapshot + (unsubscribeUrl ? `\n\nUnsubscribe: ${unsubscribeUrl}` : ""),
          html
        });
        attemptIds.push(attempt.id);
      }
      if (!messages.length) continue;

      const batchId = randomUUID();
      const token = randomBytes(32).toString("base64url");
      const payload: RunnerPayload = {
        sender: { email: credential.email, displayName: senderConfig.display_name, replyTo: operation.reply_to_email_snapshot || senderConfig.reply_to_email },
        messages
      };
      await this.db.query(
        `INSERT INTO github_runner_batches
           (id, operation_id, account_id, sender_credential_id, attempt_ids, payload,
            dispatch_token_hash, dispatch_token_expires_at)
         VALUES ($1, $2, $3, $4, $5::uuid[], $6::jsonb, $7, now() + interval '10 minutes')`,
        [batchId, operationId, accountId, credential.id, attemptIds, JSON.stringify(payload), tokenHash(token)]
      );
      try {
        await this.dispatch(batchId, token);
      } catch (error) {
        // GitHub rejected or could not accept the workflow dispatch. Nothing has
        // reached SMTP, so release the leases and quota reservations for retry.
        await this.db.query(
          `UPDATE recipient_attempts
           SET status = 'queued', lease_owner = NULL, lease_expires_at = NULL, updated_at = now()
           WHERE id = ANY($1::uuid[]) AND status = 'submitting'`,
          [attemptIds]
        );
        await this.db.query(
          "DELETE FROM send_quota_reservations WHERE attempt_id = ANY($1::uuid[])",
          [attemptIds]
        );
        await this.db.query(
          `UPDATE github_runner_batches
           SET status = 'failed', completed_at = now()
           WHERE id = $1 AND status = 'dispatched'`,
          [batchId]
        );
        throw error;
      }
      return { batchId, recipientCount: messages.length };
    }
    return null;
  }

  async claim(batchId: string, token: string): Promise<RunnerPayload & { batchId: string; sessionToken: string; sender: RunnerPayload["sender"] & { appPassword: string } }> {
    if (!/^[0-9a-f-]{36}$/i.test(batchId) || token.length < 32 || token.length > 256) {
      throw new Error("Invalid or expired batch hand-off.");
    }
    const sessionToken = randomBytes(32).toString("base64url");
    const result = await this.db.query<{
      id: string; account_id: string; sender_credential_id: string; payload: RunnerPayload;
    }>(
      `UPDATE github_runner_batches
       SET status = 'claimed', claimed_at = now(),
           session_token_hash = $3,
           session_token_expires_at = now() + interval '30 minutes'
       WHERE id = $1 AND dispatch_token_hash = $2
         AND status = 'dispatched' AND dispatch_token_expires_at > now()
       RETURNING id, account_id, sender_credential_id, payload`,
      [batchId, tokenHash(token), tokenHash(sessionToken)]
    );
    const batch = result.rows[0];
    if (!batch) throw new Error("Invalid, expired, or already-used batch token.");
    const credential = await this.credentials.getById(batch.account_id, batch.sender_credential_id);
    if (!credential) throw new Error("The selected Gmail sender is no longer connected.");
    return {
      ...batch.payload,
      batchId: batch.id,
      sessionToken,
      sender: { ...batch.payload.sender, appPassword: credential.appPassword }
    };
  }

  async getBatchAccountId(batchId: string, sessionToken: string): Promise<string | null> {
    if (!/^[0-9a-f-]{36}$/i.test(batchId) || sessionToken.length < 32 || sessionToken.length > 256) return null;
    // Resolve the account before entering its scoped database context.
    const result = await this.lookupDb.query<{ account_id: string }>(
      `SELECT account_id FROM github_runner_batches
       WHERE id = $1 AND (
         (session_token_hash = $2 AND status = 'claimed' AND session_token_expires_at > now())
         OR (dispatch_token_hash = $2 AND status = 'dispatched' AND dispatch_token_expires_at > now())
       )
       LIMIT 1`,
      [batchId, tokenHash(sessionToken)]
    );
    return result.rows[0]?.account_id ?? null;
  }

  async fail(batchId: string, sessionToken: string): Promise<{ operationId: string; accountId: string }> {
    const claimedResult = await this.db.query<{ operation_id: string; account_id: string; attempt_ids: string[] }>(
      `SELECT operation_id, account_id, attempt_ids
       FROM github_runner_batches
       WHERE id = $1 AND session_token_hash = $2
         AND status = 'claimed' AND session_token_expires_at > now()
       LIMIT 1`,
      [batchId, tokenHash(sessionToken)]
    );
    const claimed = claimedResult.rows[0];
    if (claimed) {
      for (const attemptId of claimed.attempt_ids) {
        const recorded = await this.operations.recordOutcome({
          operationId: claimed.operation_id,
          attemptId,
          state: "unknown",
          reason: "GitHub Actions stopped before reporting the final SMTP outcome. Check the sender's Sent folder before retrying."
        });
        if (!recorded) throw new Error("An interrupted recipient outcome could not be saved.");
      }
      await this.operations.finalizeOperation(claimed.operation_id);
      const updated = await this.db.query(
        `UPDATE github_runner_batches
         SET status = 'failed', completed_at = now(), session_token_hash = NULL
         WHERE id = $1 AND status = 'claimed'`,
        [batchId]
      );
      if ((updated.rowCount ?? 0) !== 1) throw new Error("The batch was already finalized.");
      return { operationId: claimed.operation_id, accountId: claimed.account_id };
    }

    const dispatchedResult = await this.db.query<{ operation_id: string; account_id: string; attempt_ids: string[] }>(
      `SELECT operation_id, account_id, attempt_ids
       FROM github_runner_batches
       WHERE id = $1 AND dispatch_token_hash = $2
         AND status = 'dispatched' AND dispatch_token_expires_at > now()
       LIMIT 1`,
      [batchId, tokenHash(sessionToken)]
    );
    const dispatched = dispatchedResult.rows[0];
    if (!dispatched) throw new Error("Invalid or expired runner session.");
    await this.db.query(
      `UPDATE recipient_attempts
       SET status = 'queued', lease_owner = NULL, lease_expires_at = NULL, updated_at = now()
       WHERE id = ANY($1::uuid[]) AND status = 'submitting'`,
      [dispatched.attempt_ids]
    );
    await this.db.query(
      "DELETE FROM send_quota_reservations WHERE attempt_id = ANY($1::uuid[])",
      [dispatched.attempt_ids]
    );
    await this.operations.finalizeOperation(dispatched.operation_id);
    const updated = await this.db.query(
      `UPDATE github_runner_batches
       SET status = 'failed', completed_at = now(), session_token_hash = NULL
       WHERE id = $1 AND status = 'dispatched'`,
      [batchId]
    );
    if ((updated.rowCount ?? 0) !== 1) throw new Error("The batch was already finalized.");
    return { operationId: dispatched.operation_id, accountId: dispatched.account_id };
  }

  async report(batchId: string, sessionToken: string, outcomes: Array<{
    attemptId: string; state: "accepted" | "failed" | "unknown"; providerMessageId?: string | null; reason?: string | null;
  }>): Promise<{ operationId: string; accountId: string }> {
    if (!/^[0-9a-f-]{36}$/i.test(batchId) || sessionToken.length < 32 || !Array.isArray(outcomes) || outcomes.length > 25) {
      throw new Error("Invalid batch report.");
    }
    const batchResult = await this.db.query<{ operation_id: string; account_id: string; attempt_ids: string[] }>(
      `SELECT operation_id, account_id, attempt_ids
       FROM github_runner_batches
       WHERE id = $1 AND session_token_hash = $2
         AND status = 'claimed' AND session_token_expires_at > now()
       LIMIT 1`,
      [batchId, tokenHash(sessionToken)]
    );
    const batch = batchResult.rows[0];
    if (!batch) throw new Error("Invalid or expired runner session.");
    const allowed = new Set(batch.attempt_ids);
    if (outcomes.length !== allowed.size || outcomes.some((item) => !allowed.has(item.attemptId))) {
      throw new Error("The report does not match the claimed batch.");
    }
    for (const outcome of outcomes) {
      const recorded = await this.operations.recordOutcome({
        operationId: batch.operation_id,
        attemptId: outcome.attemptId,
        state: outcome.state,
        providerMessageId: outcome.providerMessageId ?? null,
        reason: outcome.reason ?? null
      });
      if (!recorded) throw new Error("A recipient outcome could not be saved.");
    }
    await this.operations.finalizeOperation(batch.operation_id);
    const updated = await this.db.query(
      `UPDATE github_runner_batches
       SET status = 'completed', completed_at = now(), session_token_hash = NULL
       WHERE id = $1 AND status = 'claimed'`,
      [batchId]
    );
    if ((updated.rowCount ?? 0) !== 1) throw new Error("The batch report was already processed.");
    return { operationId: batch.operation_id, accountId: batch.account_id };
  }
}
