import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Pool } from "pg";

const databaseUrl = process.env.INVITATION_TEST_DATABASE_URL;
const baseUrl = process.env.BASE_URL?.replace(/\/$/, "");
if (!databaseUrl || !baseUrl) {
  throw new Error("INVITATION_TEST_DATABASE_URL and BASE_URL are required.");
}

// This runner is intentionally bound to the isolated Neon test branch secret in GitHub Actions.
// The live test runner uses only the isolated staging Neon connection.
const pool = new Pool({ connectionString: databaseUrl, max: 2 });
const token = randomBytes(32).toString("base64url");
const tokenHash = createHash("sha256").update(token).digest("hex");
const email = `staging-e2e-${randomUUID()}@example.invalid`;
const password = `${randomBytes(24).toString("base64url")}A1!`;
let invitationId;
let accountId;

async function request(path, init = {}) {
  return fetch(`${baseUrl}${path}`, {
    ...init,
    headers: { ...(init.headers ?? {}) }
  });
}

async function expectStatus(response, expected, label) {
  assert.equal(response.status, expected, `${label}: expected HTTP ${expected}, got ${response.status}`);
}

async function counts() {
  const result = await pool.query(`
    SELECT
      (SELECT count(*)::int FROM app_account) AS accounts,
      (SELECT count(*)::int FROM account_signup_invitations) AS invitations,
      (SELECT count(*)::int FROM audit_events) AS audit_events,
      (SELECT count(*)::int FROM contacts) AS contacts
  `);
  return result.rows[0];
}

try {
  const baseline = await counts();
  assert.deepEqual(
    Object.fromEntries(Object.entries(baseline).map(([key, value]) => [key, Number(value)])),
    { accounts: 0, invitations: 0, audit_events: 0, contacts: 0 },
    "The isolated staging branch must be empty before the disposable live test."
  );

  const health = await request("/health");
  await expectStatus(health, 200, "database-ready health");
  const healthBody = await health.json();
  assert.equal(healthBody.status, "ok");

  const signupPage = await request("/signup");
  await expectStatus(signupPage, 200, "signup page");
  assert.match(signupPage.headers.get("cache-control") ?? "", /no-store/i);
  assert.match(signupPage.headers.get("referrer-policy") ?? "", /no-referrer/i);
  assert.match(await signupPage.text(), /Create your account/);

  const adminPage = await request("/admin/invitations");
  await expectStatus(adminPage, 200, "administrator page");
  assert.match(adminPage.headers.get("cache-control") ?? "", /no-store/i);
  assert.match(adminPage.headers.get("referrer-policy") ?? "", /no-referrer/i);
  assert.match(await adminPage.text(), /Create a client signup link/);

  const adminReject = await request("/admin/api/invitations", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, ttlHours: 1 })
  });
  await expectStatus(adminReject, 401, "unauthenticated invitation creation");

  const contactsReject = await request("/api/contacts");
  await expectStatus(contactsReject, 401, "unauthenticated contacts API");

  const invalidSignup = await request("/auth/signup", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token: "", email, password })
  });
  await expectStatus(invalidSignup, 400, "invalid invitation token");

  const created = await pool.query(
    `INSERT INTO account_signup_invitations(email, token_hash, created_by, expires_at)
     VALUES ($1, $2, $3, now() + interval '1 hour')
     RETURNING id`,
    [email, tokenHash, "github-actions-staging-e2e"]
  );
  invitationId = created.rows[0]?.id;
  assert.ok(invitationId, "Disposable invitation row was created.");

  await pool.query(
    `INSERT INTO audit_events(actor_type, event_type, entity_type, entity_id, details)
     VALUES ('system', 'signup_invitation_created', 'signup_invitation', $1, jsonb_build_object('test_run', true))`,
    [invitationId]
  );

  const mismatch = await request("/auth/signup", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token, email: `wrong-${email}`, password })
  });
  await expectStatus(mismatch, 400, "email-bound invitation");
  const beforeRedeem = await pool.query(
    "SELECT consumed_at FROM account_signup_invitations WHERE id = $1",
    [invitationId]
  );
  assert.equal(beforeRedeem.rows[0]?.consumed_at, null, "Email mismatch must not consume the invitation.");

  const signup = await request("/auth/signup", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token, email, password })
  });
  await expectStatus(signup, 201, "valid invitation redemption");

  const replay = await request("/auth/signup", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token, email, password })
  });
  await expectStatus(replay, 400, "replayed invitation");

  const login = await request("/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password })
  });
  await expectStatus(login, 200, "login after invitation signup");
  const setCookie = login.headers.get("set-cookie") ?? "";
  const cookie = setCookie.split(";")[0];
  assert.match(cookie, /^simple_mailer_session=/, "Login must issue the application session cookie.");

  const session = await request("/auth/session", { headers: { cookie } });
  await expectStatus(session, 200, "authenticated session");
  const sessionBody = await session.json();
  assert.equal(sessionBody.authenticated, true);
  assert.equal(sessionBody.email, email);

  const protectedContacts = await request("/api/contacts", { headers: { cookie } });
  await expectStatus(protectedContacts, 200, "contacts API with valid session");

  const persisted = await pool.query(
    "SELECT id, email, password_hash FROM app_account WHERE email_normalized = $1",
    [email]
  );
  assert.equal(persisted.rowCount, 1, "Exactly one disposable account must persist.");
  accountId = persisted.rows[0].id;
  assert.match(persisted.rows[0].password_hash, /^\$argon2id\$/, "Password must be stored as Argon2id hash.");

  const invitationState = await pool.query(
    "SELECT token_hash, consumed_at, revoked_at FROM account_signup_invitations WHERE id = $1",
    [invitationId]
  );
  assert.equal(invitationState.rowCount, 1);
  assert.equal(invitationState.rows[0].token_hash, tokenHash, "Only the token hash must be stored.");
  assert.ok(invitationState.rows[0].consumed_at, "Successful signup must consume the invitation.");
  assert.equal(invitationState.rows[0].revoked_at, null);

  console.log("PASS: staging health, signup/admin pages, security headers, unauthenticated rejection, email binding, one-time redemption, replay rejection, Argon2id persistence, login, session and protected contacts API.");
} finally {
  try {
    const createdAccount = await pool.query(
      "SELECT id FROM app_account WHERE email_normalized = $1",
      [email]
    );
    accountId = accountId ?? createdAccount.rows[0]?.id;
    if (accountId) {
      await pool.query("DELETE FROM auth_sessions WHERE account_id = $1", [accountId]);
      await pool.query("DELETE FROM auth_login_attempts WHERE email_normalized = $1", [email]);
      await pool.query("DELETE FROM app_account WHERE id = $1", [accountId]);
    }
    if (invitationId) {
      await pool.query("DELETE FROM audit_events WHERE entity_id = $1", [invitationId]);
      if (accountId) {
        await pool.query("DELETE FROM audit_events WHERE entity_id = $1", [accountId]);
      }
      await pool.query("DELETE FROM account_signup_invitations WHERE id = $1", [invitationId]);
    }
    const after = await counts();
    assert.deepEqual(
      Object.fromEntries(Object.entries(after).map(([key, value]) => [key, Number(value)])),
      { accounts: 0, invitations: 0, audit_events: 0, contacts: 0 },
      "Disposable staging records must be fully cleaned up."
    );
    console.log("PASS: isolated Neon staging branch returned to zero accounts, invitations, audit events and contacts.");
  } finally {
    await pool.end();
  }
}
