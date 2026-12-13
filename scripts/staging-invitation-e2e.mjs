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
const acceptanceLock = await pool.connect();
await acceptanceLock.query("SELECT pg_advisory_lock(hashtext($1))", ["simple-mailer-staging-live-acceptance"]);
const token = randomBytes(32).toString("base64url");
const tokenHash = createHash("sha256").update(token).digest("hex");
const email = `staging-e2e-${randomUUID()}@example.invalid`;
const password = `${randomBytes(24).toString("base64url")}A1!`;
let invitationId;
let accountId;
let draftId;
let templateId;

async function request(path, init = {}) {
  return fetch(`${baseUrl}${path}`, {
    ...init,
    headers: { ...(init.headers ?? {}) }
  });
}

async function expectStatus(response, expected, label) {
  assert.equal(response.status, expected, `${label}: expected HTTP ${expected}, got ${response.status}`);
}

try {
  const preflight = await pool.query(
    `SELECT
       (SELECT count(*)::int FROM app_account WHERE email_normalized = lower($1)) AS accounts,
       (SELECT count(*)::int FROM account_signup_invitations WHERE lower(email) = lower($1) OR token_hash = $2) AS invitations`,
    [email, tokenHash]
  );
  assert.deepEqual(
    preflight.rows[0],
    { accounts: 0, invitations: 0 },
    "This unique disposable test identity must not already exist."
  );

  const health = await request("/health");
  await expectStatus(health, 200, "database-ready health");
  const healthBody = await health.json();
  assert.equal(healthBody.status, "ok");

  const demoPage = await request("/demo");
  await expectStatus(demoPage, 200, "public interactive demo");
  assert.match(demoPage.headers.get("cache-control") ?? "", /no-store/i);
  assert.match(demoPage.headers.get("referrer-policy") ?? "", /no-referrer/i);
  assert.match(demoPage.headers.get("x-robots-tag") ?? "", /noindex, nofollow/i);
  assert.equal(demoPage.headers.get("x-content-type-options"), "nosniff");
  const demoHtml = await demoPage.text();
  assert.match(demoHtml, /Interactive demo/);
  assert.match(demoHtml, /fictional sample data/i);
  assert.match(demoHtml, /updates@demo\.example\.invalid/);
  assert.match(demoHtml, /Sending is disabled in this demo/);

  const signedOutHome = await request("/");
  await expectStatus(signedOutHome, 302, "signed-out root redirect");
  assert.equal(signedOutHome.headers.get("location"), "/demo");

  const loginPage = await request("/login");
  await expectStatus(loginPage, 200, "login page");
  assert.match(await loginPage.text(), /Open the interactive demo/);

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

  const composePage = await request("/compose", { headers: { cookie } });
  await expectStatus(composePage, 200, "authenticated composer page");
  const composeHtml = await composePage.text();
  assert.match(composeHtml, /Compose a message/);
  assert.match(composeHtml, /Plain-text message/);
  assert.doesNotMatch(composeHtml, /<input[^>]+type=["']file/i, "Composer must not expose attachment controls.");
  assert.doesNotMatch(composeHtml, /contenteditable=["']true/i, "Composer must not expose rich-text editing.");

  const contextResponse = await request("/api/composition/context", { headers: { cookie } });
  await expectStatus(contextResponse, 200, "authenticated composition context");
  const context = await contextResponse.json();
  assert.equal(context.sender.verification_status, "not_checked");
  assert.ok(Array.isArray(context.groups));

  const previewResponse = await request("/api/composition/preview", {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({
      mode: "individual",
      recipientEmail: "preview-" + randomUUID() + "@example.invalid",
      recipientGroupIds: [],
      replyToEmail: "reply-" + randomUUID() + "@example.invalid",
      subject: "Disposable live preview",
      bodyText: "Plain text only. This is a preview and must not send."
    })
  });
  await expectStatus(previewResponse, 200, "authenticated plain-text preview");
  const preview = await previewResponse.json();
  assert.equal(preview.mode, "individual");
  assert.equal(preview.recipientCount, 1);
  assert.equal(preview.messageCount, 1);
  assert.equal(preview.sender.ready, false, "Unverified sender must remain blocked.");
  assert.ok(preview.sendBlockedReasons.some((reason) => reason.includes("Sender identity")));
  assert.equal(preview.bodyText, "Plain text only. This is a preview and must not send.");

  const draftInput = {
    mode: "individual",
    recipientEmail: "draft-" + randomUUID() + "@example.invalid",
    recipientGroupIds: [],
    replyToEmail: "draft-reply-" + randomUUID() + "@example.invalid",
    subject: "Staging composition draft",
    bodyText: "Draft persistence check."
  };
  const draftCreate = await request("/api/drafts", {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify(draftInput)
  });
  await expectStatus(draftCreate, 201, "create disposable draft");
  const draft = await draftCreate.json();
  draftId = draft.id;
  assert.ok(draftId);
  const storedDraft = await pool.query("SELECT subject, body_text, recipient_email FROM drafts WHERE id = $1", [draftId]);
  assert.equal(storedDraft.rowCount, 1);
  assert.equal(storedDraft.rows[0].subject, draftInput.subject);
  assert.equal(storedDraft.rows[0].body_text, draftInput.bodyText);

  const draftRead = await request("/api/drafts/" + draftId, { headers: { cookie } });
  await expectStatus(draftRead, 200, "read persisted draft");
  assert.equal((await draftRead.json()).subject, draftInput.subject);

  const draftUpdate = await request("/api/drafts/" + draftId, {
    method: "PATCH",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ ...draftInput, subject: "Updated staging draft", bodyText: "Updated draft body." })
  });
  await expectStatus(draftUpdate, 200, "update persisted draft");
  assert.equal((await draftUpdate.json()).subject, "Updated staging draft");

  const templateInput = {
    name: "Staging template " + randomUUID(),
    subject: "Reusable staging subject",
    bodyText: "Reusable plain-text template."
  };
  const templateCreate = await request("/api/templates", {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify(templateInput)
  });
  await expectStatus(templateCreate, 201, "create disposable template");
  const template = await templateCreate.json();
  templateId = template.id;
  assert.ok(templateId);
  const storedTemplate = await pool.query("SELECT name, subject, body_text FROM email_templates WHERE id = $1", [templateId]);
  assert.equal(storedTemplate.rowCount, 1);
  assert.equal(storedTemplate.rows[0].body_text, templateInput.bodyText);

  const templateUpdate = await request("/api/templates/" + templateId, {
    method: "PATCH",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ ...templateInput, subject: "Updated template subject" })
  });
  await expectStatus(templateUpdate, 200, "update persisted template");
  assert.equal((await templateUpdate.json()).subject, "Updated template subject");

  const templatesList = await request("/api/templates", { headers: { cookie } });
  await expectStatus(templatesList, 200, "list persisted templates");
  assert.ok((await templatesList.json()).some((item) => item.id === templateId));

  const draftDelete = await request("/api/drafts/" + draftId, { method: "DELETE", headers: { cookie } });
  await expectStatus(draftDelete, 204, "delete disposable draft");
  const templateDelete = await request("/api/templates/" + templateId, { method: "DELETE", headers: { cookie } });
  await expectStatus(templateDelete, 204, "delete disposable template");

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

  console.log("PASS: staging invitation/signup/login, protected contacts, authenticated composition preview, draft/template persistence and CRUD; no send was attempted.");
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
      if (draftId) await pool.query("DELETE FROM drafts WHERE id = $1", [draftId]);
      if (templateId) await pool.query("DELETE FROM email_templates WHERE id = $1", [templateId]);
      await pool.query("DELETE FROM app_account WHERE id = $1", [accountId]);
    }
    if (invitationId) {
      await pool.query("DELETE FROM audit_events WHERE entity_id = $1", [invitationId]);
      if (accountId) {
        await pool.query("DELETE FROM audit_events WHERE entity_id = $1", [accountId]);
      }
      await pool.query("DELETE FROM account_signup_invitations WHERE id = $1", [invitationId]);
    }
    const leftovers = await pool.query(
      `SELECT
         (SELECT count(*)::int FROM app_account WHERE email_normalized = lower($1)) AS accounts,
         (SELECT count(*)::int FROM account_signup_invitations WHERE lower(email) = lower($1) OR token_hash = $2) AS invitations,
         (SELECT count(*)::int FROM audit_events WHERE actor_id = lower($1) OR entity_id = ANY($3::text[])) AS audit_events,
         (SELECT count(*)::int FROM drafts WHERE id = $5) AS drafts,
         (SELECT count(*)::int FROM email_templates WHERE id = $6) AS templates,
         (SELECT count(*)::int FROM auth_sessions WHERE account_id = $4) AS sessions,
         (SELECT count(*)::int FROM auth_login_attempts WHERE email_normalized = lower($1)) AS login_attempts`,
      [email, tokenHash, [invitationId, accountId].filter(Boolean), accountId ?? null, draftId ?? null, templateId ?? null]
    );
    assert.deepEqual(
      leftovers.rows[0],
      { accounts: 0, invitations: 0, audit_events: 0, drafts: 0, templates: 0, sessions: 0, login_attempts: 0 },
      "This run's disposable staging records must be fully cleaned up."
    );
    console.log("PASS: this run's invitation, account, session, draft, template and audit fixtures were cleaned up.");
  } finally {
    await acceptanceLock.query("SELECT pg_advisory_unlock(hashtext($1))", ["simple-mailer-staging-live-acceptance"]);
    acceptanceLock.release();
    await pool.end();
  }
}
