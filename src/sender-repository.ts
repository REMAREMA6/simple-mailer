import type { Pool, PoolClient } from "pg";
import type { SenderConfig, SenderRepository, SenderVerification } from "./sender.js";

export class PostgresSenderRepository implements SenderRepository {
  constructor(private readonly pool: Pool | PoolClient) {}

  private async ensureRow(): Promise<void> {
    await this.pool.query("INSERT INTO sender_config DEFAULT VALUES ON CONFLICT (account_id, id) DO NOTHING");
  }

  private mapRow(row: SenderConfig): SenderConfig {
    return {
      ...row,
      brevo_sender_id: row.brevo_sender_id === null ? null : Number(row.brevo_sender_id)
    };
  }

  async getConfig(): Promise<SenderConfig> {
    await this.ensureRow();
    const result = await this.pool.query<SenderConfig>(
      `SELECT id, company_name, display_name, sender_email, reply_to_email, sending_domain,
              domain_verified, sender_verified, brevo_sender_id,
              verification_checked_at, verification_status, verification_error, updated_at
       FROM sender_config WHERE id = 1`
    );
    const row = result.rows[0];
    if (!row) throw new Error("Sender configuration row could not be loaded.");
    return this.mapRow(row);
  }

  async updateConfig(input: {
    companyName: string;
    displayName: string;
    senderEmail: string;
    replyToEmail: string;
    sendingDomain: string;
  }): Promise<SenderConfig> {
    await this.ensureRow();
    const result = await this.pool.query<SenderConfig>(
      `UPDATE sender_config
       SET company_name = $1,
           display_name = $2,
           sender_email = $3,
           reply_to_email = $4,
           sending_domain = $5,
           domain_verified = false,
           sender_verified = false,
           brevo_sender_id = NULL,
           verification_checked_at = NULL,
           verification_status = 'not_checked',
           verification_error = NULL,
           updated_at = now()
       WHERE id = 1
       RETURNING id, company_name, display_name, sender_email, reply_to_email, sending_domain,
                 domain_verified, sender_verified, brevo_sender_id,
                 verification_checked_at, verification_status, verification_error, updated_at`,
      [input.companyName, input.displayName, input.senderEmail, input.replyToEmail, input.sendingDomain]
    );
    const row = result.rows[0];
    if (!row) throw new Error("Sender configuration could not be updated.");
    return this.mapRow(row);
  }

  async saveVerification(input: SenderVerification): Promise<SenderConfig> {
    await this.ensureRow();
    const result = await this.pool.query<SenderConfig>(
      `UPDATE sender_config
       SET domain_verified = $1,
           sender_verified = $2,
           brevo_sender_id = $3,
           verification_status = $4,
           verification_error = $5,
           verification_checked_at = now(),
           updated_at = now()
       WHERE id = 1
       RETURNING id, company_name, display_name, sender_email, reply_to_email, sending_domain,
                 domain_verified, sender_verified, brevo_sender_id,
                 verification_checked_at, verification_status, verification_error, updated_at`,
      [input.domainVerified, input.senderVerified, input.senderId, input.status, input.error]
    );
    const row = result.rows[0];
    if (!row) throw new Error("Sender verification state could not be saved.");
    return this.mapRow(row);
  }
}
