import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { InvitationError, InvitationService } from "../src/invitation-service.js";

const databaseUrl = process.env.INVITATION_TEST_DATABASE_URL;

test("invitation service integrates with an isolated PostgreSQL database", {
  skip: !databaseUrl
}, async () => {
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 2,
    ssl: { rejectUnauthorized: true }
  });
  const service = new InvitationService(pool);
  const suffix = randomUUID();
  const mismatchEmail = `mismatch-${suffix}@example.invalid`;
  const expiredEmail = `expired-${suffix}@example.invalid`;
  const revokedEmail = `revoked-${suffix}@example.invalid`;
  const successEmail = `success-${suffix}@example.invalid`;
  const emails = [mismatchEmail, expiredEmail, revokedEmail, successEmail];
  const invitationIds: string[] = [];
  let accountId: string | null = null;

  try {
    const preflight = await pool.query<{
      account_count: number;
      invitation_count: number;
      migration_applied: boolean;
    }>(`
      SELECT
        (SELECT count(*)::int FROM app_account) AS account_count,
        (SELECT count(*)::int FROM account_signup_invitations) AS invitation_count,
        EXISTS (SELECT 1 FROM schema_migrations WHERE version = '0006_client_signup_invitations') AS migration_applied
    `);
    assert.equal(preflight.rows[0]?.migration_applied, true, "invitation migration 0006 must be applied");
    assert.equal(preflight.rows[0]?.account_count, 0, "integration database must start without an account");
    assert.equal(preflight.rows[0]?.invitation_count, 0, "integration database must start without invitations");

    // Wrong email must fail without consuming the token.
    const mismatch = await service.create(mismatchEmail, "integration-test", 24);
    invitationIds.push(mismatch.id);
    await assert.rejects(
      service.redeem(mismatch.token, `other-${suffix}@example.invalid`, "integration-password-14"),
      (error: unknown) => error instanceof InvitationError && error.code === "email_mismatch"
    );
    const mismatchState = await pool.query(
      "SELECT consumed_at FROM account_signup_invitations WHERE id = $1",
      [mismatch.id]
    );
    assert.equal(mismatchState.rows[0]?.consumed_at, null);

    // Issuing a replacement revokes the earlier pending link for that email.
    const first = await service.create(`replace-${suffix}@example.invalid`, "integration-test", 24);
    invitationIds.push(first.id);
    const replacement = await service.create(`replace-${suffix}@example.invalid`, "integration-test", 24);
    invitationIds.push(replacement.id);
    const replacedState = await pool.query(
      "SELECT revoked_at FROM account_signup_invitations WHERE id = $1",
      [first.id]
    );
    assert.ok(replacedState.rows[0]?.revoked_at instanceof Date);
    await assert.rejects(
      service.redeem(first.token, first.email, "integration-password-14"),
      (error: unknown) => error instanceof InvitationError && error.code === "invalid"
    );

    // Expired links are rejected.
    const expired = await service.create(expiredEmail, "integration-test", 24);
    invitationIds.push(expired.id);
    await pool.query(
      "UPDATE account_signup_invitations SET expires_at = now() - interval '1 minute' WHERE id = $1",
      [expired.id]
    );
    await assert.rejects(
      service.redeem(expired.token, expired.email, "integration-password-14"),
      (error: unknown) => error instanceof InvitationError && error.code === "expired"
    );

    // Explicit revocation blocks redemption.
    const revoked = await service.create(revokedEmail, "integration-test", 24);
    invitationIds.push(revoked.id);
    assert.equal(await service.revoke(revoked.id, "integration-test"), true);
    assert.equal(await service.revoke(revoked.id, "integration-test"), false);
    await assert.rejects(
      service.redeem(revoked.token, revoked.email, "integration-password-14"),
      (error: unknown) => error instanceof InvitationError && error.code === "invalid"
    );

    // Successful redemption creates one account, consumes the token and writes audit evidence.
    const success = await service.create(successEmail, "integration-test", 24);
    invitationIds.push(success.id);
    const storedToken = await pool.query(
      "SELECT token_hash FROM account_signup_invitations WHERE id = $1",
      [success.id]
    );
    assert.notEqual(storedToken.rows[0]?.token_hash, success.token);
    assert.match(String(storedToken.rows[0]?.token_hash), /^[a-f0-9]{64}$/);

    await service.redeem(success.token, success.email.toUpperCase(), "integration-password-14");
    const createdAccount = await pool.query<{ id: string; email: string; password_hash: string }>(
      "SELECT id, email, password_hash FROM app_account WHERE email = $1",
      [success.email]
    );
    assert.equal(createdAccount.rowCount, 1);
    assert.equal(createdAccount.rows[0]?.email, success.email);
    assert.match(createdAccount.rows[0]?.password_hash ?? "", /^\\$argon2id\\$/);
    accountId = createdAccount.rows[0]?.id ?? null;

    const consumed = await pool.query(
      "SELECT consumed_at FROM account_signup_invitations WHERE id = $1",
      [success.id]
    );
    assert.ok(consumed.rows[0]?.consumed_at instanceof Date);

    // Concurrent replay attempts must not create another account or consume twice.
    const replayResults = await Promise.allSettled([
      service.redeem(success.token, success.email, "integration-password-14"),
      service.redeem(success.token, success.email, "integration-password-14")
    ]);
    assert.equal(replayResults.filter((result) => result.status === "fulfilled").length, 0);
    for (const result of replayResults) {
      assert.equal(result.status, "rejected");
      if (result.status === "rejected") {
        assert.ok(result.reason instanceof InvitationError);
        assert.equal(result.reason.code, "used");
      }
    }
    const finalAccountCount = await pool.query("SELECT count(*)::int AS count FROM app_account");
    assert.equal(finalAccountCount.rows[0]?.count, 1);
  } finally {
    // This test is opt-in and requires a clean, disposable database. Remove only its own records.
    await pool.query("BEGIN");
    try {
      await pool.query(
        "DELETE FROM audit_events WHERE entity_id = ANY($1::text[]) OR details->>'invitation_id' = ANY($1::text[])",
        [[...invitationIds, ...(accountId ? [accountId] : [])]]
      );
      if (accountId) await pool.query("DELETE FROM app_account WHERE id = $1", [accountId]);
      await pool.query("DELETE FROM account_signup_invitations WHERE id = ANY($1::uuid[])", [invitationIds]);
      await pool.query("COMMIT");
    } catch (error) {
      await pool.query("ROLLBACK");
      throw error;
    } finally {
      await pool.end();
    }
    const residue = await pool.query("SELECT 1").catch(() => null);
    assert.equal(residue, null);
  }
});
