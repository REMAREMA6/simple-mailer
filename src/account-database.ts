import { AsyncLocalStorage } from "node:async_hooks";
import type { Pool, PoolClient, QueryConfig, QueryResult, QueryResultRow } from "pg";

export interface AccountRequestContext {
  accountId: string | null;
  client: PoolClient | undefined;
}

export class AccountContext {
  private readonly storage = new AsyncLocalStorage<AccountRequestContext>();

  run<T>(callback: () => T): T {
    return this.storage.run({ accountId: null, client: undefined }, callback);
  }

  current(): AccountRequestContext | undefined {
    return this.storage.getStore();
  }

  setAccountId(accountId: string): void {
    const context = this.storage.getStore();
    if (!context) throw new Error("Account request context is unavailable.");
    context.accountId = accountId;
  }
}

const TENANT_TABLES = [
  "app_account", "account_gmail_credentials", "sender_config", "auth_sessions", "auth_login_attempts", "account_signup_invitations", "signup_verification_codes", "audit_events", "contacts", "recipient_groups", "group_members",
  "email_templates", "drafts", "send_operations", "recipient_attempts", "send_quota_usage",
  "suppression_entries", "unsubscribe_tokens", "unsubscribe_events", "provider_webhook_events", "send_quota_reservations"
];

/** Refuse startup if the app connection can bypass row-level security. */
export async function assertRowLevelSecurityEnforced(appPool: Pool): Promise<void> {
  const result = await appPool.query<{ name: string }>(
    "SELECT name FROM unnest($1::text[]) AS tenant(name) WHERE NOT row_security_active(name)",
    [TENANT_TABLES]
  );
  if (result.rows.length) {
    throw new Error(
      `DATABASE_APP_URL does not enforce account isolation on: ${result.rows.map((row) => row.name).join(", ")}. ` +
      "Use the dedicated non-owner, non-BYPASSRLS application database role."
    );
  }
}

/** Runs each tenant query in a transaction-local authenticated account context. */
export class AccountScopedDatabase {
  constructor(
    private readonly pool: Pool,
    private readonly context: AccountContext
  ) {}

  async query<R extends QueryResultRow = any>(
    query: string | QueryConfig,
    values?: unknown[]
  ): Promise<QueryResult<R>> {
    const state = this.context.current();
    if (!state?.accountId) throw new Error("An authenticated account context is required.");

    const sql = typeof query === "string" ? query : query.text ?? "";
    if (/^\s*BEGIN\b/i.test(sql)) {
      if (state.client) throw new Error("A tenant transaction is already active.");
      const client = await this.pool.connect();
      try {
        const result = await client.query("BEGIN");
        await client.query("SELECT set_config('app.account_id', $1, true)", [state.accountId]);
        state.client = client;
        return result as QueryResult<R>;
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        client.release();
        throw error;
      }
    }

    if (/^\s*(COMMIT|ROLLBACK)\b/i.test(sql)) {
      const client = state.client;
      if (!client) throw new Error("No tenant transaction is active.");
      try {
        return await client.query<R>(query as any, values as any[]);
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        state.client = undefined;
        client.release();
      }
    }

    if (state.client) return state.client.query<R>(query as any, values as any[]);

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT set_config('app.account_id', $1, true)", [state.accountId]);
      const result = await client.query<R>(query as any, values as any[]);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async cleanup(): Promise<void> {
    const state = this.context.current();
    const client = state?.client;
    if (!client) return;
    state.client = undefined;
    try {
      await client.query("ROLLBACK");
    } finally {
      client.release();
    }
  }
}
