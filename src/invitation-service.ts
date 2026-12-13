import { createHash, randomBytes } from "node:crypto";
import type { Pool } from "pg";
import { hashPassword, normalizeEmail } from "./auth.js";

export class InvitationError extends Error {
  constructor(public readonly code: "invalid" | "expired" | "used" | "email_mismatch" | "account_exists") {
    super(code);
    this.name = "InvitationError";
  }
}

export interface CreatedInvitation {
  id: string;
  email: string;
  token: string;
  expiresAt: Date;
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function validEmail(email: string): boolean {
  return email.length <= 320 && /^\S+@\S+\.\S+$/.test(email);
}

export class InvitationService {
  constructor(private readonly pool: Pool) {}

  async create(emailInput: string, createdBy: string, ttlHours = 72): Promise<CreatedInvitation> {
    const email = normalizeEmail(emailInput);
    if (!validEmail(email)) throw new Error("A valid invitation email address is required.");
    if (!createdBy.trim() || createdBy.length > 320) throw new Error("An invitation creator is required.");
    if (!Number.isInteger(ttlHours) || ttlHours < 1 || ttlHours > 168) {
      throw new Error("Invitation expiry must be between 1 and 168 hours.");
    }

    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(81024002)");
      const accounts = await client.query("SELECT count(*)::int AS count FROM app_account");
      if ((accounts.rows[0]?.count ?? 0) > 0) throw new InvitationError("account_exists");

      // A newly issued link supersedes any older unused link for this email.
      await client.query(
        `UPDATE account_signup_invitations
         SET revoked_at = now()
         WHERE email_normalized = $1 AND consumed_at IS NULL AND revoked_at IS NULL`,
        [email]
      );
      const result = await client.query<{ id: string }>(
        `INSERT INTO account_signup_invitations(email, token_hash, created_by, expires_at)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [email, tokenHash(token), createdBy.trim(), expiresAt]
      );
      const invitationId = result.rows[0]?.id;
      if (!invitationId) throw new Error("Invitation record was not created.");
      await client.query(
        `INSERT INTO audit_events(actor_type, event_type, entity_type, entity_id, details)
         VALUES ('system', 'signup_invitation_created', 'signup_invitation', $1, jsonb_build_object('email', $2::text))`,
        [invitationId, email]
      );
      await client.query("COMMIT");
      return { id: invitationId, email, token, expiresAt };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async revoke(invitationId: string, revokedBy: string): Promise<boolean> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `UPDATE account_signup_invitations
         SET revoked_at = now()
         WHERE id = $1 AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at > now()
         RETURNING id`,
        [invitationId]
      );
      if (result.rowCount) {
        await client.query(
          `INSERT INTO audit_events(actor_type, actor_id, event_type, entity_type, entity_id)
           VALUES ('system', $1, 'signup_invitation_revoked', 'signup_invitation', $2)`,
          [revokedBy, invitationId]
        );
      }
      await client.query("COMMIT");
      return (result.rowCount ?? 0) === 1;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async redeem(token: string, emailInput: string, password: string): Promise<void> {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new InvitationError("invalid");
    const email = normalizeEmail(emailInput);
    if (!validEmail(email)) throw new Error("A valid account email address is required.");
    if (password.length < 14 || password.length > 1024) {
      throw new Error("The password must contain at least 14 characters.");
    }

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      // Serialize account creation with invitation issuance so neither can race the single-account check.
      await client.query("SELECT pg_advisory_xact_lock(81024002)");
      const invitation = await client.query<{
        id: string; email_normalized: string; expires_at: Date;
        consumed_at: Date | null; revoked_at: Date | null;
      }>(
        `SELECT id, email_normalized, expires_at, consumed_at, revoked_at
         FROM account_signup_invitations WHERE token_hash = $1 FOR UPDATE`,
        [tokenHash(token)]
      );
      const row = invitation.rows[0];
      if (!row) throw new InvitationError("invalid");
      if (row.consumed_at) throw new InvitationError("used");
      if (row.revoked_at) throw new InvitationError("invalid");
      if (row.expires_at.getTime() <= Date.now()) throw new InvitationError("expired");
      if (row.email_normalized !== email) throw new InvitationError("email_mismatch");

      const existing = await client.query("SELECT count(*)::int AS count FROM app_account");
      if ((existing.rows[0]?.count ?? 0) > 0) throw new InvitationError("account_exists");

      const passwordHash = await hashPassword(password);
      const account = await client.query<{ id: string }>(
        "INSERT INTO app_account(email, password_hash, password_changed_at) VALUES ($1, $2, now()) RETURNING id",
        [email, passwordHash]
      );
      const accountId = account.rows[0]?.id;
      if (!accountId) throw new Error("Client account was not created.");
      await client.query(
        "UPDATE account_signup_invitations SET consumed_at = now() WHERE id = $1 AND consumed_at IS NULL AND revoked_at IS NULL",
        [row.id]
      );
      await client.query(
        `INSERT INTO audit_events(actor_type, event_type, entity_type, entity_id, details)
         VALUES ('system', 'client_account_created_from_invitation', 'account', $2, jsonb_build_object('invitation_id', $1::text))`,
        [row.id, accountId]
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
}
