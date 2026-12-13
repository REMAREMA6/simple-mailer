import { Pool, type PoolClient } from "pg";

export interface UnsubscribeTokenRecord {
  id: string;
  email_normalized: string;
  expires_at: Date | null;
  consumed_at: Date | null;
  status: "valid" | "expired" | "already_unsubscribed";
}

export type UnsubscribeConfirmationResult =
  | { status: "unsubscribed" }
  | { status: "already_unsubscribed" }
  | { status: "invalid" }
  | { status: "expired" };

export class PostgresUnsubscribeRepository {
  constructor(private readonly database: Pool | PoolClient) {}

  private async withClient<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    if (!(this.database instanceof Pool)) return work(this.database);
    const client = await this.database.connect();
    try { return await work(client); }
    finally { client.release(); }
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

  async createToken(input: {
    recipientAttemptId: string;
    email: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<string> {
    return this.withClient(async (client) => {
      const result = await client.query<{ id: string }>(
        "INSERT INTO unsubscribe_tokens(recipient_attempt_id, email, token_hash, expires_at) VALUES ($1, $2, $3, $4) RETURNING id",
        [input.recipientAttemptId, input.email, input.tokenHash, input.expiresAt]
      );
      const id = result.rows[0]?.id;
      if (!id) throw new Error("Unsubscribe token insert returned no ID.");
      return id;
    });
  }

  async getToken(tokenHash: string): Promise<UnsubscribeTokenRecord | null> {
    return this.withClient(async (client) => {
      const result = await client.query<UnsubscribeTokenRecord>(
        "SELECT id, email_normalized, expires_at, consumed_at, CASE WHEN consumed_at IS NOT NULL THEN 'already_unsubscribed' WHEN expires_at IS NOT NULL AND expires_at <= now() THEN 'expired' ELSE 'valid' END AS status FROM unsubscribe_tokens WHERE token_hash = $1",
        [tokenHash]
      );
      return result.rows[0] ?? null;
    });
  }

  async confirm(tokenHash: string): Promise<UnsubscribeConfirmationResult> {
    return this.withTransaction(async (client) => {
      const selected = await client.query<{
        id: string; email: string; email_normalized: string; expires_at: Date | null; consumed_at: Date | null;
      }>(
        "SELECT id, email, email_normalized, expires_at, consumed_at FROM unsubscribe_tokens WHERE token_hash = $1 FOR UPDATE",
        [tokenHash]
      );
      const token = selected.rows[0];
      if (!token) return { status: "invalid" as const };
      if (token.consumed_at) return { status: "already_unsubscribed" as const };
      if (token.expires_at && token.expires_at.getTime() <= Date.now()) return { status: "expired" as const };

      const inserted = await client.query<{ id: string }>(
        "INSERT INTO suppression_entries(email, reason, source) VALUES ($1, 'unsubscribe', 'recipient') ON CONFLICT (email_normalized) WHERE removed_at IS NULL DO NOTHING RETURNING id",
        [token.email]
      );
      let suppressionId = inserted.rows[0]?.id;
      const wasAlreadySuppressed = !suppressionId;
      if (!suppressionId) {
        const existing = await client.query<{ id: string }>(
          "SELECT id FROM suppression_entries WHERE email_normalized = $1 AND removed_at IS NULL",
          [token.email_normalized]
        );
        suppressionId = existing.rows[0]?.id;
      }
      if (!suppressionId) throw new Error("Suppression row could not be confirmed.");

      await client.query("UPDATE unsubscribe_tokens SET consumed_at = COALESCE(consumed_at, now()) WHERE id = $1", [token.id]);
      const event = await client.query<{ id: string }>(
        "INSERT INTO unsubscribe_events(token_id, email_normalized, event_type) VALUES ($1, $2, 'unsubscribed') ON CONFLICT (token_id, event_type) WHERE token_id IS NOT NULL DO NOTHING RETURNING id",
        [token.id, token.email_normalized]
      );
      if (event.rows[0]) {
        await client.query(
          "INSERT INTO audit_events(actor_type, actor_id, event_type, entity_type, entity_id, details) VALUES ('recipient', $1, 'recipient_unsubscribed', 'suppression_entry', $2, jsonb_build_object('token_id', $3::text))",
          [token.email_normalized, suppressionId, token.id]
        );
      }
      return wasAlreadySuppressed ? { status: "already_unsubscribed" as const } : { status: "unsubscribed" as const };
    });
  }
}
