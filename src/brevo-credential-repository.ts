import type { Pool } from "pg";
import type { AccountContext } from "./account-database.js";
import { BrevoCredentialCipher, type EncryptedBrevoCredential } from "./brevo-credential-crypto.js";

export class BrevoCredentialRepository {
  constructor(
    private readonly pool: Pool,
    private readonly cipher: BrevoCredentialCipher,
    private readonly context: AccountContext
  ) {}

  async save(accountId: string, apiKey: string): Promise<void> {
    const encrypted = this.cipher.encrypt(apiKey);
    await this.pool.query(
      `INSERT INTO account_brevo_credentials(account_id, encrypted_api_key, iv, auth_tag, key_version)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (account_id) DO UPDATE SET
         encrypted_api_key = EXCLUDED.encrypted_api_key,
         iv = EXCLUDED.iv,
         auth_tag = EXCLUDED.auth_tag,
         key_version = EXCLUDED.key_version,
         updated_at = now()`,
      [accountId, encrypted.encryptedApiKey, encrypted.iv, encrypted.authTag, encrypted.keyVersion]
    );
  }

  async getForAccount(accountId: string): Promise<string | undefined> {
    const result = await this.pool.query<{
      encrypted_api_key: string; iv: string; auth_tag: string; key_version: number;
    }>(
      `SELECT encrypted_api_key, iv, auth_tag, key_version
       FROM account_brevo_credentials WHERE account_id = $1 LIMIT 1`,
      [accountId]
    );
    const row = result.rows[0];
    if (!row) return undefined;
    return this.cipher.decrypt({
      encryptedApiKey: row.encrypted_api_key,
      iv: row.iv,
      authTag: row.auth_tag,
      keyVersion: row.key_version as 1
    } satisfies EncryptedBrevoCredential);
  }

  async getCurrentAccountApiKey(): Promise<string | undefined> {
    const accountId = this.context.current()?.accountId;
    if (!accountId) throw new Error("An authenticated account is required to access Brevo.");
    return this.getForAccount(accountId);
  }

  /**
   * One-time compatibility bridge: the legacy global key is assigned only when
   * there is exactly one account and that account has no stored credential.
   * If multiple accounts exist, startup fails closed rather than guessing.
   */
  async bootstrapLegacyCredential(legacyApiKey: string | undefined): Promise<{ bootstrapped: boolean }> {
    if (!legacyApiKey?.trim()) return { bootstrapped: false };
    const existing = await this.pool.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM account_brevo_credentials"
    );
    if (Number(existing.rows[0]?.count ?? 0) > 0) return { bootstrapped: false };

    const accounts = await this.pool.query<{ id: string }>(
      "SELECT id FROM app_account ORDER BY created_at, id LIMIT 2"
    );
    if (accounts.rows.length !== 1) {
      throw new Error("Legacy Brevo credential migration requires exactly one existing account; no account was changed.");
    }
    await this.save(accounts.rows[0]!.id, legacyApiKey);
    return { bootstrapped: true };
  }
}
