import type { Pool } from "pg";
import { GmailCredentialCipher, type EncryptedGmailCredential } from "./gmail-credential-crypto.js";

export interface StoredGmailCredentials {
  email: string;
  appPassword: string;
}

export interface GmailConnectionStatus {
  connected: boolean;
  email: string | null;
}

export class GmailCredentialRepository {
  constructor(
    private readonly pool: Pool,
    private readonly cipher: GmailCredentialCipher
  ) {}

  async save(accountId: string, emailInput: string, appPassword: string): Promise<void> {
    const email = emailInput.trim().toLowerCase();
    if (!accountId || !/^[0-9a-f-]{36}$/i.test(accountId)) {
      throw new Error("An authenticated account is required.");
    }
    if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 320) {
      throw new Error("A valid Gmail sender address is required.");
    }
    const encrypted = this.cipher.encrypt(appPassword);
    await this.pool.query(
      `INSERT INTO account_gmail_credentials(
         account_id, sender_email, encrypted_app_password, iv, auth_tag, key_version
       ) VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (account_id) DO UPDATE SET
         sender_email = EXCLUDED.sender_email,
         encrypted_app_password = EXCLUDED.encrypted_app_password,
         iv = EXCLUDED.iv,
         auth_tag = EXCLUDED.auth_tag,
         key_version = EXCLUDED.key_version,
         updated_at = now()`,
      [accountId, email, encrypted.ciphertext, encrypted.iv, encrypted.authTag, encrypted.keyVersion]
    );
  }

  async get(accountId: string): Promise<StoredGmailCredentials | null> {
    if (!accountId || !/^[0-9a-f-]{36}$/i.test(accountId)) {
      throw new Error("An authenticated account is required.");
    }
    const result = await this.pool.query<{
      sender_email: string;
      encrypted_app_password: string;
      iv: string;
      auth_tag: string;
      key_version: number;
    }>(
      `SELECT sender_email, encrypted_app_password, iv, auth_tag, key_version
       FROM account_gmail_credentials WHERE account_id = $1 LIMIT 1`,
      [accountId]
    );
    const row = result.rows[0];
    if (!row) return null;
    const encrypted: EncryptedGmailCredential = {
      ciphertext: row.encrypted_app_password,
      iv: row.iv,
      authTag: row.auth_tag,
      keyVersion: row.key_version as 1
    };
    return { email: row.sender_email, appPassword: this.cipher.decrypt(encrypted) };
  }

  async getStatus(accountId: string): Promise<GmailConnectionStatus> {
    const result = await this.pool.query<{ sender_email: string }>(
      "SELECT sender_email FROM account_gmail_credentials WHERE account_id = $1 LIMIT 1",
      [accountId]
    );
    const email = result.rows[0]?.sender_email ?? null;
    return { connected: Boolean(email), email };
  }

  async delete(accountId: string): Promise<void> {
    if (!accountId || !/^[0-9a-f-]{36}$/i.test(accountId)) {
      throw new Error("An authenticated account is required.");
    }
    await this.pool.query("DELETE FROM account_gmail_credentials WHERE account_id = $1", [accountId]);
  }
}
