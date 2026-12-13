import { randomUUID } from "node:crypto";
import { Pool, type PoolClient } from "pg";

export type SubmissionOutcome = "accepted" | "failed" | "unknown";

export interface SendOperationRecipientInput {
  email: string;
  occurrenceKey?: string;
  contactId?: string | null;
}

export interface SendOperationInput {
  subject: string;
  bodyText: string;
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
  attempts: SendAttemptRecord[];
}

export class SendOperationRepositoryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SendOperationRepositoryError";
  }
}

/**
 * Minimal durable recording for the restricted O-006 test-send phase.
 * It records local submission outcomes only; provider acceptance is never
 * represented as delivery. Lease recovery and concurrent resume policy belong
 * to O-007.
 */
export class PostgresSendOperationRepository {
  constructor(private readonly database: Pool | PoolClient) {}

  private async withClient<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    if (!(this.database instanceof Pool)) return work(this.database);
    const client = await this.database.connect();
    try {
      return await work(client);
    } finally {
      client.release();
    }
  }

  private async withTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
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
        `INSERT INTO send_operations(status, subject_snapshot, body_snapshot, recipient_total)
         VALUES ('queued', $1, $2, $3)
         RETURNING id, status, subject_snapshot, body_snapshot, recipient_total,
                   created_at, started_at, completed_at`,
        [input.subject, input.bodyText, recipients.length]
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
           SET status = 'submitting', updated_at = now()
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
         SET status = $3,
             provider_message_id = $4,
             failure_reason = $5,
             updated_at = now()
         WHERE id = $1 AND operation_id = $2 AND status = 'submitting'`,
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
      const status = !terminal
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

  async getOperation(operationId: string): Promise<SendOperationRecord | null> {
    return this.withClient(async (client) => {
      const operation = await client.query<Omit<SendOperationRecord, "attempts">>(
        `SELECT id, status, subject_snapshot, body_snapshot, recipient_total,
                created_at, started_at, completed_at
         FROM send_operations WHERE id = $1`,
        [operationId]
      );
      const row = operation.rows[0];
      if (!row) return null;
      const attempts = await client.query<SendAttemptRecord>(
        `SELECT id, operation_id, occurrence_key, contact_id, recipient_email,
                status, provider_message_id, failure_reason
         FROM recipient_attempts
         WHERE operation_id = $1
         ORDER BY created_at, id`,
        [operationId]
      );
      return { ...row, attempts: attempts.rows };
    });
  }
}
