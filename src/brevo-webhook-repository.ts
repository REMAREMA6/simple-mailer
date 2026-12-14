import { Pool, type PoolClient } from "pg";

export type BrevoDeliveryEventType = "delivered" | "hard_bounce" | "soft_bounce";

export interface BrevoDeliveryEventInput {
  eventFingerprint: string;
  eventType: BrevoDeliveryEventType;
  providerWebhookId: string | null;
  providerMessageId: string;
  emailNormalized: string;
  providerEventAt: Date;
  payloadDigest: string;
  attemptId: string | null;
}

export type BrevoDeliveryEventResult =
  | { status: "applied"; attemptId: string }
  | { status: "duplicate"; attemptId: string }
  | { status: "stale"; attemptId: string }
  | { status: "unmatched" };

export class PostgresBrevoWebhookRepository {
  constructor(private readonly database: Pool | PoolClient) {}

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

  async applyEvent(input: BrevoDeliveryEventInput): Promise<BrevoDeliveryEventResult> {
    return this.withTransaction(async (client) => {
      const selected = input.attemptId
        ? await client.query<{
            id: string; account_id: string; recipient_email: string; provider_message_id: string | null;
            status: string; provider_event_at: Date | null;
          }>(
            "SELECT id, account_id, recipient_email, provider_message_id, status, provider_event_at FROM recipient_attempts WHERE id = $1 FOR UPDATE",
            [input.attemptId]
          )
        : await client.query<{
            id: string; account_id: string; recipient_email: string; provider_message_id: string | null;
            status: string; provider_event_at: Date | null;
          }>(
            "SELECT id, account_id, recipient_email, provider_message_id, status, provider_event_at FROM recipient_attempts WHERE provider_message_id = $1 AND lower(btrim(recipient_email)) = $2 ORDER BY created_at DESC LIMIT 1 FOR UPDATE",
            [input.providerMessageId, input.emailNormalized]
          );
      const attempt = selected.rows[0];
      if (!attempt
        || attempt.recipient_email.trim().toLowerCase() !== input.emailNormalized
        || (attempt.provider_message_id !== null && attempt.provider_message_id !== input.providerMessageId)) {
        return { status: "unmatched" as const };
      }

      const inserted = await client.query<{ id: string }>(
        "INSERT INTO provider_webhook_events(account_id, event_fingerprint, provider, event_type, provider_webhook_id, provider_message_id, email_normalized, provider_event_at, payload_digest, recipient_attempt_id) VALUES ($1, $2, 'brevo', $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (account_id, event_fingerprint) DO NOTHING RETURNING id",
        [attempt.account_id, input.eventFingerprint, input.eventType, input.providerWebhookId, input.providerMessageId, input.emailNormalized, input.providerEventAt, input.payloadDigest, attempt.id]
      );
      if (!inserted.rows[0]) return { status: "duplicate" as const, attemptId: attempt.id };

      if (attempt.provider_event_at && attempt.provider_event_at.getTime() > input.providerEventAt.getTime()) {
        return { status: "stale" as const, attemptId: attempt.id };
      }
      if (!["submitting", "accepted", "unknown", "delivered", "bounced"].includes(attempt.status)) {
        return { status: "stale" as const, attemptId: attempt.id };
      }

      const status = input.eventType === "delivered" ? "delivered" : "bounced";
      const reason = status === "bounced" ? `Brevo reported ${input.eventType.replace("_", " ")}.` : null;
      await client.query(
        "UPDATE recipient_attempts SET status = $2, provider_message_id = COALESCE(provider_message_id, $3), provider_event_at = $4, provider_event_type = $5, failure_reason = $6, lease_owner = NULL, lease_expires_at = NULL, updated_at = now() WHERE id = $1",
        [attempt.id, status, input.providerMessageId, input.providerEventAt, input.eventType, reason]
      );
      await client.query("UPDATE provider_webhook_events SET applied = true WHERE account_id = $1 AND event_fingerprint = $2", [attempt.account_id, input.eventFingerprint]);
      return { status: "applied" as const, attemptId: attempt.id };
    });
  }
}
