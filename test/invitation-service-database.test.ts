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
  const invitationIds: string[] = [];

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
      service.redeem(mismatch.token, `other-${suffix}@example.invalid`, "integration-password-14", "Integration Client"),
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
      service.redeem(first.token, first.email, "integration-password-14", "Integration Client"),
      (error: unknown) => error instanceof InvitationError && error.code === "invalid"
    );

    // Expired links are rejected.
    const expired = await service.create(expiredEmail, "integration-test", 24);
    invitationIds.push(expired.id);
    await pool.query(
      "UPDATE account_signup_invitations SET created_at = now() - interval '2 minutes', expires_at = now() - interval '1 minute' WHERE id = $1",
      [expired.id]
    );
    await assert.rejects(
      service.redeem(expired.token, expired.email, "integration-password-14", "Integration Client"),
      (error: unknown) => error instanceof InvitationError && error.code === "expired"
    );

    // Explicit revocation blocks redemption.
    const revoked = await service.create(revokedEmail, "integration-test", 24);
    invitationIds.push(revoked.id);
    assert.equal(await service.revoke(revoked.id, "integration-test"), true);
    assert.equal(await service.revoke(revoked.id, "integration-test"), false);
    await assert.rejects(
      service.redeem(revoked.token, revoked.email, "integration-password-14", "Integration Client"),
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

    await service.redeem(success.token, success.email.toUpperCase(), "integration-password-14", "Integration Client");
    const createdAccount = await pool.query<{ id: string; email: string; password_hash: string }>(
      "SELECT id, email, password_hash FROM app_account WHERE email = $1",
      [success.email]
    );
    assert.equal(createdAccount.rowCount, 1);
    assert.equal(createdAccount.rows[0]?.email, success.email);
    assert.match(createdAccount.rows[0]?.password_hash ?? "", /^\$argon2id\$/);

    const consumed = await pool.query(
      "SELECT consumed_at FROM account_signup_invitations WHERE id = $1",
      [success.id]
    );
    assert.ok(consumed.rows[0]?.consumed_at instanceof Date);

    // Concurrent replay attempts must not create another account or consume twice.
    const replayResults = await Promise.allSettled([
      service.redeem(success.token, success.email, "integration-password-14", "Integration Client"),
      service.redeem(success.token, success.email, "integration-password-14", "Integration Client")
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
    try {
      await pool.query("BEGIN");
      await pool.query(
        "DELETE FROM audit_events WHERE entity_id = ANY($1::text[]) OR entity_id IN (SELECT id::text FROM app_account WHERE email = $2) OR details->>'invitation_id' = ANY($1::text[])",
        [invitationIds, successEmail]
      );
      await pool.query("DELETE FROM app_account WHERE email = $1", [successEmail]);
      await pool.query("DELETE FROM account_signup_invitations WHERE id = ANY($1::uuid[])", [invitationIds]);
      await pool.query("COMMIT");
    } catch (error) {
      await pool.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      await pool.end();
    }
  }
});


test("administrator and signup HTTP routes complete the real PostgreSQL invitation lifecycle", {
  skip: !databaseUrl
}, async () => {
  const { randomBytes } = await import("node:crypto");
  const path = await import("node:path");
  const { buildServer } = await import("../src/server.js");
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 2,
    ssl: { rejectUnauthorized: true }
  });
  const acceptanceLock = await pool.connect();
  await acceptanceLock.query("SELECT pg_advisory_lock(hashtext($1))", ["simple-mailer-staging-live-acceptance"]);
  const service = new InvitationService(pool);
  const email = "http-e2e-" + randomUUID() + "@example.invalid";
  const adminToken = randomBytes(32).toString("base64url");
  const invitationIds: string[] = [];
  const app = buildServer({
    auth: {
      login: async () => { throw new Error("Login is not part of this signup test."); },
      authenticate: async () => null,
      logout: async () => {}
    },
    invitations: service,
    invitationAdminToken: adminToken,
    // Stand-in for Brevo: reports the invited address as the account email.
    brevoAccount: {
      getAccount: async () => ({ connected: false }),
      verifyApiKey: async () => ({
        connected: true,
        account: { email, firstName: null, lastName: null, companyName: null, planType: null, credits: null }
      })
    },
    publicAppUrl: "https://simple-mailer-test.invalid",
    publicDir: path.resolve(process.cwd(), "public"),
    production: true
  });

  try {
    const preflight = await pool.query(
      "SELECT (SELECT count(*)::int FROM app_account) AS accounts, (SELECT count(*)::int FROM account_signup_invitations) AS invitations"
    );
    assert.equal(preflight.rows[0]?.accounts, 0, "HTTP integration database must start without an account");
    assert.equal(preflight.rows[0]?.invitations, 0, "HTTP integration database must start without invitations");
    await app.ready();

    const adminPage = await app.inject({ method: "GET", url: "/admin/invitations" });
    assert.equal(adminPage.statusCode, 200);
    assert.equal(adminPage.headers["cache-control"], "no-store");
    assert.equal(adminPage.headers["referrer-policy"], "no-referrer");
    assert.match(adminPage.body, /Create a client signup link/);

    const unauthorized = await app.inject({
      method: "POST",
      url: "/admin/api/invitations",
      payload: { email, ttlHours: 24 }
    });
    assert.equal(unauthorized.statusCode, 401);

    const created = await app.inject({
      method: "POST",
      url: "/admin/api/invitations",
      headers: { authorization: "Bearer " + adminToken },
      payload: { email, ttlHours: 24 }
    });
    assert.equal(created.statusCode, 201, created.body);
    const invitation = JSON.parse(created.body) as { id: string; email: string; url: string; expiresAt: string };
    invitationIds.push(invitation.id);
    assert.equal(invitation.email, email);
    assert.match(invitation.url, /^https:\/\/simple-mailer-test\.invalid\/signup#token=/);
    const tokenMatch = new URL(invitation.url).hash.match(/^#token=([A-Za-z0-9_-]{43})$/);
    assert.ok(tokenMatch, "administrator response must contain a URL-fragment signup token");
    const token = tokenMatch[1];

    const stored = await pool.query(
      "SELECT token_hash FROM account_signup_invitations WHERE id = $1",
      [invitation.id]
    );
    assert.equal(stored.rowCount, 1);
    assert.notEqual(stored.rows[0]?.token_hash, token);

    const signupPage = await app.inject({ method: "GET", url: "/signup" });
    assert.equal(signupPage.statusCode, 200);
    assert.equal(signupPage.headers["cache-control"], "no-store");
    assert.equal(signupPage.headers["referrer-policy"], "no-referrer");
    assert.match(signupPage.body, /location\.hash/);

    const mismatch = await app.inject({
      method: "POST",
      url: "/auth/signup",
      payload: { token, email: "wrong-" + email, password: "integration-password-14", displayName: "Integration Client" }
    });
    assert.equal(mismatch.statusCode, 400);
    assert.match(mismatch.body, /Brevo account email must match/);

    const redeemed = await app.inject({
      method: "POST",
      url: "/auth/signup",
      payload: { token, email: email.toUpperCase(), password: "integration-password-14", displayName: "Integration Client" }
    });
    assert.equal(redeemed.statusCode, 201, redeemed.body);
    assert.equal(redeemed.headers["cache-control"], "no-store");

    const account = await pool.query<{ id: string; email: string; password_hash: string }>(
      "SELECT id, email, password_hash FROM app_account WHERE email = $1",
      [email]
    );
    assert.equal(account.rowCount, 1);
    assert.equal(account.rows[0]?.email, email);
    assert.match(account.rows[0]?.password_hash ?? "", /^\$argon2id\$/);

    const consumed = await pool.query(
      "SELECT consumed_at FROM account_signup_invitations WHERE id = $1",
      [invitation.id]
    );
    assert.ok(consumed.rows[0]?.consumed_at instanceof Date);

    const replay = await app.inject({
      method: "POST",
      url: "/auth/signup",
      payload: { token, email, password: "integration-password-14", displayName: "Integration Client" }
    });
    assert.equal(replay.statusCode, 400);
    assert.match(replay.body, /already been used/);

    const secondInvitation = await app.inject({
      method: "POST",
      url: "/admin/api/invitations",
      headers: { authorization: "Bearer " + adminToken },
      payload: { email: "second-" + email, ttlHours: 24 }
    });
    assert.equal(secondInvitation.statusCode, 201, "a second client can be invited");
    invitationIds.push((JSON.parse(secondInvitation.body) as { id: string }).id);
  } finally {
    await app.close();
    try {
      await pool.query("BEGIN");
      await pool.query(
        "DELETE FROM audit_events WHERE entity_id = ANY($1::text[]) OR entity_id IN (SELECT id::text FROM app_account WHERE email = $2) OR details->>'invitation_id' = ANY($1::text[])",
        [invitationIds, email]
      );
      await pool.query("DELETE FROM app_account WHERE email = $1", [email]);
      await pool.query("DELETE FROM account_signup_invitations WHERE id = ANY($1::uuid[])", [invitationIds]);
      await pool.query("COMMIT");
    } catch (error) {
      await pool.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      await acceptanceLock.query("SELECT pg_advisory_unlock(hashtext($1))", ["simple-mailer-staging-live-acceptance"]);
      acceptanceLock.release();
      await pool.end();
    }
  }
});
