import { createHmac, randomInt, randomBytes } from "node:crypto";
import type { Pool } from "pg";
import { hashPassword, hashSessionToken, normalizeEmail, SESSION_TTL_SECONDS } from "./auth.js";
import type { GmailCredentials, GmailSmtpService } from "./gmail-smtp.js";

export class SignupVerificationError extends Error {
  constructor(
    public readonly code: "invalid_email" | "invalid_name" | "invalid_password" | "account_exists" |
      "cooldown" | "invalid_code" | "expired_code" | "too_many_attempts" | "sender_unavailable"
  ) {
    super(code);
    this.name = "SignupVerificationError";
  }
}

export interface SignupRequestInput {
  displayName: string;
  email: string;
  password: string;
  ip: string;
}

export interface SignupSession {
  token: string;
  accountId: string;
  email: string;
  expiresAt: Date;
}

function validEmail(email: string): boolean {
  return email.length <= 320 && /^\S+@\S+\.\S+$/.test(email);
}

export class SignupVerificationService {
  constructor(
    private readonly pool: Pool,
    private readonly smtp: Pick<GmailSmtpService, "sendOne">,
    private readonly platformSender: GmailCredentials,
    private readonly pepper: string
  ) {
    if (pepper.length < 32) throw new Error("RATE_LIMIT_PEPPER must contain at least 32 characters.");
  }

  private codeHash(email: string, code: string): string {
    return createHmac("sha256", this.pepper).update(`${email}: ${code}`).digest("hex");
  }

  async requestCode(input: SignupRequestInput): Promise<void> {
    const displayName = input.displayName.trim();
    const email = normalizeEmail(input.email);
    if (!displayName || displayName.length > 70 || /[\r\n\u0000-\u001f]/.test(displayName)) {
      throw new SignupVerificationError("invalid_name");
    }
    if (!validEmail(email)) throw new SignupVerificationError("invalid_email");
    if (input.password.length < 14 || input.password.length > 1024) {
      throw new SignupVerificationError("invalid_password");
    }
    if (!this.platformSender.email || !this.platformSender.appPassword) {
      throw new SignupVerificationError("sender_unavailable");
    }

    const ipHash = createHmac("sha256", this.pepper).update(input.ip).digest("hex");
    const recentRequests = await this.pool.query<{ count: number }>(
      "SELECT count(*)::int AS count FROM signup_verification_codes WHERE ip_hash = $1 AND last_sent_at >= now() - interval '1 hour'",
      [ipHash]
    );
    if ((recentRequests.rows[0]?.count ?? 0) >= 10) throw new SignupVerificationError("cooldown");

    const existing = await this.pool.query("SELECT 1 FROM app_account WHERE email_normalized = $1 LIMIT 1", [email]);
    if (existing.rowCount) throw new SignupVerificationError("account_exists");

    const code = String(randomInt(100000, 1000000));
    const passwordHash = await hashPassword(input.password);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    const inserted = await this.pool.query(
      `INSERT INTO signup_verification_codes(
         email, display_name, password_hash, code_hash, ip_hash, attempts, expires_at, last_sent_at, consumed_at
       ) VALUES ($1, $2, $3, $4, $5, 0, $6, now(), NULL)
       ON CONFLICT (email_normalized) DO UPDATE SET
         email = EXCLUDED.email,
         display_name = EXCLUDED.display_name,
         password_hash = EXCLUDED.password_hash,
         code_hash = EXCLUDED.code_hash,
         ip_hash = EXCLUDED.ip_hash,
         attempts = 0,
         expires_at = EXCLUDED.expires_at,
         last_sent_at = now(),
         consumed_at = NULL,
         created_at = now()
       WHERE signup_verification_codes.consumed_at IS NOT NULL
          OR signup_verification_codes.expires_at <= now()
          OR signup_verification_codes.last_sent_at <= now() - interval '60 seconds'
       RETURNING id`,
      [email, displayName, passwordHash, this.codeHash(email, code), ipHash, expiresAt]
    );
    if (!inserted.rowCount) throw new SignupVerificationError("cooldown");

    try {
      await this.smtp.sendOne(this.platformSender, {
        fromName: "Simple Mailer",
        fromEmail: this.platformSender.email,
        replyToEmail: this.platformSender.email,
        to: email,
        subject: "Your Simple Mailer verification code",
        text: `Your Simple Mailer verification code is ${code}. It expires in 10 minutes. If you did not request this, ignore this email.`
      });
    } catch {
      await this.pool.query(
        "DELETE FROM signup_verification_codes WHERE email_normalized = $1 AND code_hash = $2",
        [email, this.codeHash(email, code)]
      );
      throw new SignupVerificationError("sender_unavailable");
    }
  }

  async verifyCode(emailInput: string, codeInput: string, userAgent: string | null): Promise<SignupSession> {
    const email = normalizeEmail(emailInput);
    const code = codeInput.trim();
    if (!validEmail(email) || !/^\d{6}$/.test(code)) throw new SignupVerificationError("invalid_code");

    const client = await this.pool.connect();
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
    try {
      await client.query("BEGIN");
      const result = await client.query<{
        id: string; email: string; display_name: string; password_hash: string;
        code_hash: string; attempts: number; expires_at: Date; consumed_at: Date | null;
      }>(
        `SELECT id, email, display_name, password_hash, code_hash, attempts, expires_at, consumed_at
         FROM signup_verification_codes WHERE email_normalized = $1 FOR UPDATE`,
        [email]
      );
      const row = result.rows[0];
      if (!row || row.consumed_at) {
        await client.query("ROLLBACK");
        throw new SignupVerificationError("invalid_code");
      }
      if (row.expires_at.getTime() <= Date.now()) {
        await client.query("ROLLBACK");
        throw new SignupVerificationError("expired_code");
      }
      if (row.attempts >= 5) {
        await client.query("ROLLBACK");
        throw new SignupVerificationError("too_many_attempts");
      }
      if (row.code_hash !== this.codeHash(email, code)) {
        await client.query(
          "UPDATE signup_verification_codes SET attempts = attempts + 1 WHERE id = $1",
          [row.id]
        );
        await client.query("COMMIT");
        throw new SignupVerificationError(row.attempts + 1 >= 5 ? "too_many_attempts" : "invalid_code");
      }

      const account = await client.query<{ id: string }>(
        `INSERT INTO app_account(email, password_hash, password_changed_at, display_name)
         VALUES ($1, $2, now(), $3) RETURNING id`,
        [row.email, row.password_hash, row.display_name]
      );
      const accountId = account.rows[0]?.id;
      if (!accountId) throw new Error("Account creation failed.");
      await client.query("UPDATE signup_verification_codes SET consumed_at = now() WHERE id = $1", [row.id]);
      await client.query(
        "INSERT INTO auth_sessions(account_id, token_hash, expires_at, user_agent) VALUES ($1, $2, $3, $4)",
        [accountId, hashSessionToken(token), expiresAt, userAgent?.slice(0, 512) ?? null]
      );
      await client.query("COMMIT");
      return { token, accountId, email: row.email, expiresAt };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }
}
