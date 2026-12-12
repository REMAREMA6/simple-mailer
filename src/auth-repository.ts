import type { Pool, PoolClient } from "pg";
import type { Account, ActiveSession, AuthRepository } from "./auth.js";

export class PostgresAuthRepository implements AuthRepository {
  constructor(private readonly pool: Pool | PoolClient) {}

  async findAccountByEmail(email: string): Promise<Account | null> {
    const result = await this.pool.query<Account>(
      "SELECT id, email, password_hash FROM app_account WHERE email_normalized = $1 LIMIT 1",
      [email]
    );
    return result.rows[0] ?? null;
  }

  async getThrottle(email: string, ipHash: string): Promise<{ blockedUntil: Date | null }> {
    const result = await this.pool.query<{ blocked_until: Date | null }>(
      `SELECT max(blocked_until) AS blocked_until
       FROM auth_login_attempts
       WHERE email_normalized = $1 AND ip_hash IN ($2, repeat('0', 64))`,
      [email, ipHash]
    );
    return { blockedUntil: result.rows[0]?.blocked_until ?? null };
  }

  async recordFailure(email: string, ipHash: string): Promise<void> {
    await this.pool.query(
      `INSERT INTO auth_login_attempts
         (email_normalized, ip_hash, failed_attempts, window_started_at, blocked_until, updated_at)
       SELECT $1, attempt_keys.ip_hash, 1, now(), NULL, now()
       FROM unnest(ARRAY[$2::text, repeat('0', 64)]) AS attempt_keys(ip_hash)
       WHERE true
       ON CONFLICT (email_normalized, ip_hash) DO UPDATE SET
         failed_attempts = CASE
           WHEN auth_login_attempts.window_started_at < now() - interval '24 hours' THEN 1
           ELSE auth_login_attempts.failed_attempts + 1
         END,
         window_started_at = CASE
           WHEN auth_login_attempts.window_started_at < now() - interval '24 hours' THEN now()
           ELSE auth_login_attempts.window_started_at
         END,
         blocked_until = CASE
           WHEN (CASE
             WHEN auth_login_attempts.window_started_at < now() - interval '24 hours' THEN 1
             ELSE auth_login_attempts.failed_attempts + 1
           END) >= 20 THEN now() + interval '24 hours'
           WHEN (CASE
             WHEN auth_login_attempts.window_started_at < now() - interval '24 hours' THEN 1
             ELSE auth_login_attempts.failed_attempts + 1
           END) >= 10 THEN now() + interval '1 hour'
           WHEN (CASE
             WHEN auth_login_attempts.window_started_at < now() - interval '24 hours' THEN 1
             ELSE auth_login_attempts.failed_attempts + 1
           END) >= 5 THEN now() + interval '15 minutes'
           ELSE NULL
         END,
         updated_at = now()`,
      [email, ipHash]
    );
  }

  async clearFailures(email: string, ipHash: string): Promise<void> {
    await this.pool.query(
      "DELETE FROM auth_login_attempts WHERE email_normalized = $1 AND ip_hash IN ($2, repeat('0', 64))",
      [email, ipHash]
    );
  }

  async createSession(
    accountId: string,
    tokenHash: string,
    expiresAt: Date,
    userAgent: string | null
  ): Promise<void> {
    await this.pool.query(
      `INSERT INTO auth_sessions(account_id, token_hash, expires_at, user_agent)
       VALUES ($1, $2, $3, $4)`,
      [accountId, tokenHash, expiresAt, userAgent]
    );
  }

  async findActiveSession(tokenHash: string): Promise<ActiveSession | null> {
    const result = await this.pool.query<ActiveSession>(
      `SELECT s.id, s.account_id, a.email
       FROM auth_sessions s
       JOIN app_account a ON a.id = s.account_id
       WHERE s.token_hash = $1
         AND s.revoked_at IS NULL
         AND s.expires_at > now()
       LIMIT 1`,
      [tokenHash]
    );
    return result.rows[0] ?? null;
  }

  async touchSession(sessionId: string): Promise<void> {
    await this.pool.query(
      "UPDATE auth_sessions SET last_seen_at = now() WHERE id = $1 AND revoked_at IS NULL",
      [sessionId]
    );
  }

  async revokeSession(tokenHash: string): Promise<void> {
    await this.pool.query(
      "UPDATE auth_sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL",
      [tokenHash]
    );
  }
}
