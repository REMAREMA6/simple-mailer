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
  "account_brevo_credentials", "sender_config", "contacts", "recipient_groups", "group_members",
  "email_templates", "drafts", "send_operations", "recipient_attempts", "send_quota_usage",
  "suppression_entries", "unsubscribe_tokens", "unsubscribe_events", "provider_webhook_events"
];

/**
 * Tenant queries carry no account filter of their own, so row-level security is
 * what keeps accounts apart. PostgreSQL skips it for superusers, BYPASSRLS
 * roles and table owners. Refuse to start when DATABASE_APP_URL is one of those.
 */
export async function assertRowLevelSecurityEnforced(appPool: Pool): Promise<void> {
  const result = await appPool.query<{ name: string }>(
    "SELECT name FROM unnest($1::text[]) AS tenant(name) WHERE NOT row_security_active(name)",
    [TENANT_TABLES]
  );
  if (result.rows.length) {
    throw new Error(
      `DATABASE_APP_URL does not enforce account isolation on: ${result.rows.map((row) => row.name).join(", ")}. ` +
      "Use a role that is not a superuser, table owner or BYPASSRLS role (see db/migrations/0013)."
    );
  }
}

/**
 * Executes every tenant query in a transaction with a transaction-local account
 * identity. RLS policies use app.account_id; no account identifier comes from
 * request payloads or browser storage.
 */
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
