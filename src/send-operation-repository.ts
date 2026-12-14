import { randomUUID } from "node:crypto";
import { Pool, type PoolClient } from "pg";
import { AccountScopedDatabase } from "./account-database.js";

export type SubmissionOutcome = "accepted" | "failed" | "unknown";

export interface SendOperationRecipientInput {
  email: string;
  occurrenceKey?: string;
  contactId?: string | null;
}

export interface SendOperationInput {
  subject: string;
  bodyText: string;
  replyToEmail?: string;
  includeUnsubscribeLink?: boolean;
  recipients: SendOperationRecipientInput[];
}

export interface SendAttemptRecord {
  id: string;
  operation_id: string;
  occurrence_key: string;
  contact_id: string | null;
  recipient_email: string;
  status: string;
  provider_message_id: string | null;
  failure_reason: string | null;
  created_at?: Date;
  updated_at?: Date;
  provider_event_at?: Date | null;
  provider_event_type?: string | null;
}

export interface SendOperationSummary {
  id: string;
  status: string;
  subject_snapshot: string;
  recipient_total: number;
  created_at: Date;
  started_at: Date | null;
  completed_at: Date | null;
  cancelled_at: Date | null;
}

export interface ProviderEventRecord {
  event_type: string;
  provider_message_id: string;
  email_normalized: string;
  provider_event_at: Date;
  received_at: Date;
  applied: boolean;
  recipient_attempt_id: string;
}

export interface OperationalSummary {
  processing: number;
  waiting: number;
  failedLast30Days: number;
  notSentLast30Days: number;
  unknownNeedsReview: number;
}

export interface SendOperationRecord {
  id: string;
  status: string;
  subject_snapshot: string;
  body_snapshot: string;
  recipient_total: number;
  created_at: Date;
  started_at: Date | null;
  completed_at: Date | null;
  cancelled_at?: Date | null;
  reply_to_email_snapshot?: string;
  include_unsubscribe_link?: boolean;
  attempts: SendAttemptRecord[];
}

export class SendOperationRepositoryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SendOperationRepositoryError";
  }
}

/**
 * Durable per-recipient operation ledger. Provider acceptance is never
 * represented as delivery. Claims are serialized per operation and quota row.
 */
export class PostgresSendOperationRepository {
  constructor(private readonly database: Pool | PoolClient | AccountScopedDatabase) {}

  private async withClient<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    if (this.database instanceof AccountScopedDatabase) {
      return work(this.database as unknown as PoolClient);
    }
    if (!(this.database instanceof Pool)) return work(this.database);
    const client = await this.database.connect();
    try {
      return await work(client);
    } finally {
      client.release();
    }
  }

  private async withTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    if (this.database instanceof AccountScopedDatabase) {
      await this.database.query("BEGIN");
      try {
        const result = await work(this.database as unknown as PoolClient);
        await this.database.query("COMMIT");
        return result;
      } catch (error) {
        await this.database.query("ROLLBACK");
        throw error;
      }
    }
    if (!(this.database instanceof Pool)) return work(this.database);
    const client = await this.database.connect();
    try {
      await client.query("BEGIN");
      const result = await work(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async createOperation(input: SendOperationInput): Promise<SendOperationRecord> {
    if (typeof input.subject !== "string" || !input.subject.trim() || input.subject.length > 255) {
      throw new SendOperationRepositoryError("A valid subject is required.");
    }
    if (typeof input.bodyText !== "string" || !input.bodyText.trim() || input.bodyText.length > 100000) {
      throw new SendOperationRepositoryError("A valid plain-text body is required.");
    }
    if (!Array.isArray(input.recipients) || input.recipients.length < 1 || input.recipients.length > 5000) {
      throw new SendOperationRepositoryError("The operation must contain between 1 and 5000 recipient occurrences.");
    }

    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const seenOccurrenceKeys = new Set<string>();
    const recipients = input.recipients.map((recipient) => {
      if (!recipient || typeof recipient.email !== "string" || !recipient.email.trim() || recipient.email.length > 254) {
        throw new SendOperationRepositoryError("Every recipient occurrence must have a valid email address.");
      }
      const occurrenceKey = recipient.occurrenceKey ?? randomUUID();
      if (!uuidPattern.test(occurrenceKey) || seenOccurrenceKeys.has(occurrenceKey)) {
        throw new SendOperationRepositoryError("Each recipient occurrence must have a unique valid occurrence key.");
      }
      seenOccurrenceKeys.add(occurrenceKey);
      if (recipient.contactId !== undefined && recipient.contactId !== null && !uuidPattern.test(recipient.contactId)) {
        throw new SendOperationRepositoryError("A recipient contact identifier is invalid.");
      }
      return { ...recipient, occurrenceKey };
    });

    return this.withTransaction(async (client) => {
      const operationResult = await client.query<Omit<SendOperationRecord, "attempts">>(
        `INSERT INTO send_operations(status, subject_snapshot, body_snapshot, reply_to_email_snapshot, include_unsubscribe_link, recipient_total)
         VALUES ('queued', $1, $2, $3, $4, $5)
         RETURNING id, status, subject_snapshot, body_snapshot, reply_to_email_snapshot, include_unsubscribe_link, recipient_total,
                   created_at, started_at, completed_at`,
        [input.subject, input.bodyText, input.replyToEmail ?? "", input.includeUnsubscribeLink === true, recipients.length]
      );
      const operation = operationResult.rows[0];
      if (!operation) throw new SendOperationRepositoryError("The send operation could not be created.");

      const attempts: SendAttemptRecord[] = [];
      for (const recipient of recipients) {
        const result = await client.query<SendAttemptRecord>(
          `INSERT INTO recipient_attempts(
             operation_id, occurrence_key, contact_id, recipient_email, status
           )
           VALUES ($1, $2, $3, $4, 'queued')
           RETURNING id, operation_id, occurrence_key, contact_id, recipient_email,
                     status, provider_message_id, failure_reason`,
          [operation.id, recipient.occurrenceKey, recipient.contactId ?? null, recipient.email]
        );
        const attempt = result.rows[0];
        if (!attempt) throw new SendOperationRepositoryError("A recipient attempt could not be created.");
        attempts.push(attempt);
      }

      return { ...operation, attempts };
    });
  }

  async markSubmitting(operationId: string, attemptId: string): Promise<boolean> {
    return this.withTransaction(async (client) => {
      const result = await client.query<{ id: string }>(
        `WITH claimed AS (
           UPDATE recipient_attempts
           SET status = 'submitting', lease_owner = 'legacy-test-submit', lease_expires_at = now() + interval '120 seconds', updated_at = now()
           WHERE id = $1 AND operation_id = $2 AND status = 'queued'
           RETURNING operation_id
         )
         UPDATE send_operations
         SET status = 'running', started_at = COALESCE(started_at, now())
         WHERE id = $2 AND id = (SELECT operation_id FROM claimed)
         RETURNING id`,
        [attemptId, operationId]
      );
      return (result.rowCount ?? 0) > 0;
    });
  }

  async recordOutcome(input: {
    operationId: string;
    attemptId: string;
    state: SubmissionOutcome;
    providerMessageId?: string | null;
    reason?: string | null;
  }): Promise<boolean> {
    if (input.providerMessageId && input.providerMessageId.length > 512) {
      throw new SendOperationRepositoryError("Provider message reference is too long.");
    }
    if (input.reason && input.reason.length > 2000) {
      throw new SendOperationRepositoryError("Submission reason is too long.");
    }

    return this.withTransaction(async (client) => {
      const result = await client.query(
        `UPDATE recipient_attempts
         SET status = CASE WHEN status IN ('delivered', 'bounced') THEN status ELSE $3 END,
             provider_message_id = COALESCE($4, provider_message_id),
             failure_reason = CASE WHEN status IN ('delivered', 'bounced') THEN failure_reason ELSE $5 END,
             lease_owner = NULL,
             lease_expires_at = NULL,
             updated_at = now()
         WHERE id = $1 AND operation_id = $2 AND status IN ('submitting', 'delivered', 'bounced')`,
        [
          input.attemptId,
          input.operationId,
          input.state,
          input.providerMessageId ?? null,
          input.reason ?? null
        ]
      );
      return (result.rowCount ?? 0) > 0;
    });
  }

  async finalizeOperation(operationId: string): Promise<string> {
    return this.withTransaction(async (client) => {
      const counts = await client.query<{ status: string; count: string }>(
        `SELECT status, count(*)::text AS count
         FROM recipient_attempts
         WHERE operation_id = $1
         GROUP BY status`,
        [operationId]
      );
      const totals = new Map(counts.rows.map((row) => [row.status, Number(row.count)]));
      const total = [...totals.values()].reduce((sum, count) => sum + count, 0);
      if (total === 0) throw new SendOperationRepositoryError("The send operation has no recipient attempts.");

      const pending = (totals.get("queued") ?? 0) + (totals.get("submitting") ?? 0);
      const failed = totals.get("failed") ?? 0;
      const unknown = totals.get("unknown") ?? 0;
      const notAttempted = totals.get("not_attempted") ?? 0;
      const terminal = pending === 0;
      const opState = await client.query<{ cancelled_at: Date | null }>("SELECT cancelled_at FROM send_operations WHERE id = $1 FOR UPDATE", [operationId]);
      const status = opState.rows[0]?.cancelled_at
        ? "cancelled"
        : !terminal
        ? "running"
        : failed === total
          ? "failed"
          : failed > 0 || unknown > 0 || notAttempted > 0
            ? "partial"
            : "completed";

      const result = await client.query(
        `UPDATE send_operations
         SET status = $2,
             completed_at = CASE WHEN $3 THEN now() ELSE NULL END
         WHERE id = $1
         RETURNING id`,
        [operationId, status, terminal]
      );
      if ((result.rowCount ?? 0) === 0) throw new SendOperationRepositoryError("The send operation was not found.");
      return status;
    });
  }

  /** Atomically claims one queued occurrence and reserves one unit of daily quota. */
  async claimNextAttempt(operationId: string, workerId: string, dailyLimit: number, leaseSeconds = 120, quotaScope = "global"): Promise<
    { kind: "claimed"; attempt: SendAttemptRecord } |
    { kind: "idle" | "cancelled" | "quota_exhausted" | "unknown_reconciliation_required" | "suppressed" }
  > {
    if (!workerId.trim() || workerId.length > 128) throw new SendOperationRepositoryError("A valid worker identifier is required.");
    if (!Number.isSafeInteger(dailyLimit) || dailyLimit < 0 || dailyLimit > 1000000) throw new SendOperationRepositoryError("A valid daily quota limit is required.");
    if (!Number.isSafeInteger(leaseSeconds) || leaseSeconds < 15 || leaseSeconds > 3600) throw new SendOperationRepositoryError("The claim lease must be between 15 and 3600 seconds.");
    if (!/^[A-Za-z0-9._:-]{1,128}$/.test(quotaScope)) throw new SendOperationRepositoryError("A valid quota scope is required.");
    return this.withTransaction(async (client) => {
      const op = await client.query<{ cancelled_at: Date | null }>("SELECT cancelled_at FROM send_operations WHERE id = $1 FOR UPDATE", [operationId]);
      if (!op.rows[0]) throw new SendOperationRepositoryError("The send operation was not found.");
      if (op.rows[0].cancelled_at) return { kind: "cancelled" as const };
      const suppressedQueued = await client.query(
        "UPDATE recipient_attempts a SET status = 'not_attempted', failure_reason = 'Recipient is actively suppressed; this occurrence was not submitted.', lease_owner = NULL, lease_expires_at = NULL, updated_at = now() WHERE a.operation_id = $1 AND a.status = 'queued' AND EXISTS (SELECT 1 FROM suppression_entries s WHERE s.email_normalized = lower(btrim(a.recipient_email)) AND s.removed_at IS NULL)",
        [operationId]);
      const expired = await client.query(
        "UPDATE recipient_attempts SET status = 'unknown', failure_reason = 'Worker lease expired after submission began; reconcile provider outcome before any retry.', lease_owner = NULL, lease_expires_at = NULL, updated_at = now() WHERE operation_id = $1 AND status = 'submitting' AND lease_expires_at <= now()",
        [operationId]);
      if ((expired.rowCount ?? 0) > 0) return { kind: "unknown_reconciliation_required" as const };
      if (dailyLimit === 0) {
        await client.query("UPDATE recipient_attempts SET status = 'not_attempted', failure_reason = 'Brevo reports no remaining send credits; no provider submission was attempted.', updated_at = now() WHERE operation_id = $1 AND status = 'queued'", [operationId]);
        return { kind: "quota_exhausted" as const };
      }      await client.query("INSERT INTO send_quota_usage(quota_day, quota_scope, daily_limit, reserved_count) VALUES ((now() AT TIME ZONE 'UTC')::date, $1, $2, 0) ON CONFLICT (account_id, quota_day, quota_scope) DO UPDATE SET daily_limit = GREATEST(send_quota_usage.reserved_count, EXCLUDED.daily_limit)", [quotaScope, dailyLimit]);
      const quota = await client.query<{ reserved_count: number; daily_limit: number }>("SELECT reserved_count, daily_limit FROM send_quota_usage WHERE quota_day = (now() AT TIME ZONE 'UTC')::date AND quota_scope = $1 FOR UPDATE", [quotaScope]);
      const effectiveLimit = Math.min(dailyLimit, quota.rows[0]?.daily_limit ?? dailyLimit);
      if ((quota.rows[0]?.reserved_count ?? effectiveLimit) >= effectiveLimit) {
        await client.query("UPDATE recipient_attempts SET status = 'not_attempted', failure_reason = 'Daily sending quota exhausted before submission.', updated_at = now() WHERE operation_id = $1 AND status = 'queued'", [operationId]);
        return { kind: "quota_exhausted" as const };
      }
      const claimed = await client.query<SendAttemptRecord>(
        "WITH next_attempt AS (SELECT id FROM recipient_attempts WHERE operation_id = $1 AND status = 'queued' ORDER BY created_at, id FOR UPDATE SKIP LOCKED LIMIT 1) UPDATE recipient_attempts a SET status = 'submitting', lease_owner = $2, lease_expires_at = now() + ($3::text || ' seconds')::interval, updated_at = now() FROM next_attempt n WHERE a.id = n.id RETURNING a.id, a.operation_id, a.occurrence_key, a.contact_id, a.recipient_email, a.status, a.provider_message_id, a.failure_reason",
        [operationId, workerId, leaseSeconds]);
      const attempt = claimed.rows[0];
      if (!attempt) return (suppressedQueued.rowCount ?? 0) > 0 ? { kind: "suppressed" as const } : { kind: "idle" as const };
      await client.query("UPDATE send_quota_usage SET reserved_count = reserved_count + 1, updated_at = now() WHERE quota_day = (now() AT TIME ZONE 'UTC')::date AND quota_scope = $1", [quotaScope]);
      await client.query("UPDATE send_operations SET status = 'running', started_at = COALESCE(started_at, now()) WHERE id = $1", [operationId]);
      return { kind: "claimed" as const, attempt };
    });
  }

  /** Cancellation is cooperative: already-submitting/accepted attempts are never rewritten. */
  async cancelOperation(operationId: string): Promise<boolean> {
    return this.withTransaction(async (client) => {
      const op = await client.query<{ id: string; status: string }>("SELECT id, status FROM send_operations WHERE id = $1 FOR UPDATE", [operationId]);
      if (!op.rows[0]) return false;
      if (op.rows[0].status === "cancelled") return true;
      if (["completed", "partial", "failed"].includes(op.rows[0].status)) return false;
      await client.query("UPDATE recipient_attempts SET status = 'not_attempted', failure_reason = 'Operation cancelled before this occurrence was submitted.', updated_at = now() WHERE operation_id = $1 AND status = 'queued'", [operationId]);
      await client.query("UPDATE send_operations SET cancelled_at = COALESCE(cancelled_at, now()), status = 'cancelled', completed_at = CASE WHEN EXISTS (SELECT 1 FROM recipient_attempts WHERE operation_id = $1 AND status = 'submitting') THEN NULL ELSE now() END WHERE id = $1", [operationId]);
      return true;
    });
  }

  /** Expired submitting attempts become unknown, never queued for automatic retry. */
  async recoverExpiredAttempts(operationId: string): Promise<number> {
    return this.withTransaction(async (client) => {
      const result = await client.query("UPDATE recipient_attempts SET status = 'unknown', failure_reason = 'Worker lease expired; provider outcome requires reconciliation.', lease_owner = NULL, lease_expires_at = NULL, updated_at = now() WHERE operation_id = $1 AND status = 'submitting' AND lease_expires_at <= now()", [operationId]);
      return result.rowCount ?? 0;
    });
  }

  async findSuppressedRecipients(emails: string[]): Promise<string[]> {
    const normalized = [...new Set(emails.map((email) => email.trim().toLowerCase()))];
    if (!normalized.length) return [];
    return this.withClient(async (client) => {
      const result = await client.query<{ email_normalized: string }>(
        "SELECT email_normalized FROM suppression_entries WHERE email_normalized = ANY($1::text[]) AND removed_at IS NULL",
        [normalized]
      );
      return result.rows.map((row) => row.email_normalized);
    });
  }

  async isSuppressed(email: string): Promise<boolean> {
    const normalized = email.trim().toLowerCase();
    return this.withClient(async (client) => {
      const result = await client.query(
        "SELECT 1 FROM suppression_entries WHERE email_normalized = $1 AND removed_at IS NULL LIMIT 1",
        [normalized]
      );
      return result.rowCount === 1;
    });
  }

  async markClaimedNotAttempted(operationId: string, attemptId: string, reason: string): Promise<boolean> {
    return this.withClient(async (client) => {
      const result = await client.query(
        "UPDATE recipient_attempts SET status = 'not_attempted', failure_reason = $3, lease_owner = NULL, lease_expires_at = NULL, updated_at = now() WHERE operation_id = $1 AND id = $2 AND status = 'submitting'",
        [operationId, attemptId, reason]
      );
      return result.rowCount === 1;
    });
  }

  async getDailyQuotaUsage(quotaScope = "global"): Promise<{ reservedCount: number; dailyLimit: number | null }> {
    if (!/^[A-Za-z0-9._:-]{1,128}$/.test(quotaScope)) throw new SendOperationRepositoryError("A valid quota scope is required.");
    return this.withClient(async (client) => {
      const result = await client.query<{ reserved_count: number; daily_limit: number }>(
        "SELECT reserved_count, daily_limit FROM send_quota_usage WHERE quota_day = (now() AT TIME ZONE 'UTC')::date AND quota_scope = $1",
        [quotaScope]
      );
      const row = result.rows[0];
      return { reservedCount: row?.reserved_count ?? 0, dailyLimit: row?.daily_limit ?? null };
    });
  }
  async getOperationalSummary(): Promise<OperationalSummary> {
    return this.withClient(async (client) => {
      const result = await client.query<OperationalSummary>(
        `SELECT
           count(*) FILTER (WHERE status = 'submitting')::int AS processing,
           count(*) FILTER (WHERE status = 'queued')::int AS waiting,
           count(*) FILTER (WHERE status = 'failed' AND updated_at >= now() - interval '30 days')::int AS "failedLast30Days",
           count(*) FILTER (WHERE status = 'not_attempted' AND updated_at >= now() - interval '30 days')::int AS "notSentLast30Days",
           count(*) FILTER (WHERE status = 'unknown')::int AS "unknownNeedsReview"
         FROM recipient_attempts`
      );
      return result.rows[0] ?? { processing: 0, waiting: 0, failedLast30Days: 0, notSentLast30Days: 0, unknownNeedsReview: 0 };
    });
  }
  async getProgress(operationId: string): Promise<Record<string, number>> {
    return this.withClient(async (client) => {
      const result = await client.query<{ status: string; count: string }>("SELECT status, count(*)::text AS count FROM recipient_attempts WHERE operation_id = $1 GROUP BY status", [operationId]);
      const progress: Record<string, number> = { queued: 0, submitting: 0, accepted: 0, delivered: 0, failed: 0, not_attempted: 0, unknown: 0, bounced: 0 };
      for (const row of result.rows) progress[row.status] = Number(row.count);
      return progress;
    });
  }

  async listRunnableOperations(limit = 10): Promise<string[]> {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      throw new SendOperationRepositoryError("Worker operation batch must be between 1 and 100.");
    }
    return this.withClient(async (client) => {
      const result = await client.query<{ id: string }>(
        `SELECT operation.id
         FROM send_operations operation
         WHERE operation.status IN ('queued', 'running')
           AND EXISTS (
             SELECT 1 FROM recipient_attempts attempt
             WHERE attempt.operation_id = operation.id
               AND (attempt.status = 'queued' OR (attempt.status = 'submitting' AND attempt.lease_expires_at <= now()))
           )
         ORDER BY operation.created_at ASC, operation.id ASC
         LIMIT $1`,
        [limit]
      );
      return result.rows.map((row) => row.id);
    });
  }

  async listOperations(limit = 50): Promise<SendOperationSummary[]> {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      throw new SendOperationRepositoryError("History page size must be between 1 and 100.");
    }
    return this.withClient(async (client) => {
      const result = await client.query<SendOperationSummary>(
        `SELECT id, status, subject_snapshot, recipient_total, created_at, started_at, completed_at, cancelled_at
         FROM send_operations ORDER BY created_at DESC, id DESC LIMIT $1`,
        [limit]
      );
      return result.rows;
    });
  }

  async getOperationEvents(attemptIds: string[]): Promise<ProviderEventRecord[]> {
    if (!attemptIds.length) return [];
    return this.withClient(async (client) => {
      const result = await client.query<ProviderEventRecord>(
        `SELECT event_type, provider_message_id, email_normalized, provider_event_at,
                received_at, applied, recipient_attempt_id
         FROM provider_webhook_events WHERE recipient_attempt_id = ANY($1::uuid[])
         ORDER BY provider_event_at, received_at`,
        [attemptIds]
      );
      return result.rows;
    });
  }

  async getOperation(operationId: string): Promise<SendOperationRecord | null> {
    return this.withClient(async (client) => {
      const operation = await client.query<Omit<SendOperationRecord, "attempts">>(
        `SELECT id, status, subject_snapshot, body_snapshot, recipient_total,
                created_at, started_at, completed_at, cancelled_at, reply_to_email_snapshot, include_unsubscribe_link
         FROM send_operations WHERE id = $1`,
        [operationId]
      );
      const row = operation.rows[0];
      if (!row) return null;
      const attempts = await client.query<SendAttemptRecord>(
        `SELECT id, operation_id, occurrence_key, contact_id, recipient_email,
                status, provider_message_id, failure_reason, created_at, updated_at,
                provider_event_at, provider_event_type
         FROM recipient_attempts
         WHERE operation_id = $1
         ORDER BY created_at, id`,
        [operationId]
      );
      return { ...row, attempts: attempts.rows };
    });
  }
}
