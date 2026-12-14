import test from "node:test";
import assert from "node:assert/strict";
import { buildServer } from "../src/server.js";

function fakeAuth() {
  let valid = false;
  let currentToken = "x".repeat(48);
  let loginCount = 0;
  return {
    async login() {
      valid = true;
      loginCount += 1;
      currentToken = String(loginCount).padStart(48, "0");
      return {
        token: currentToken,
        accountId: "account-1",
        email: "owner@example.test",
        expiresAt: new Date(Date.now() + 60_000)
      };
    },
    async authenticate(token: string | undefined) {
      return valid && token === currentToken
        ? { id: "session-1", account_id: "account-1", email: "owner@example.test" }
        : null;
    },
    async logout() { valid = false; }
  };
}

test("unauthenticated requests are rejected by default across app, data, send and recovery routes", async () => {
  const app = buildServer({ auth: fakeAuth(), webhookToken: "w".repeat(48) });
  app.get("/test/protected", async () => ({ private: true }));
  app.post("/api/send", async () => ({ sent: true }));
  app.post("/auth/recovery", async () => ({ recovered: true }));

  const checks = [
    ["GET", "/auth/session"],
    ["POST", "/api/send"],
    ["POST", "/api/send-operations/resume-pending"],
    ["GET", "/api/provider/quota"],
    ["GET", "/api/operational-summary"],
    ["POST", "/auth/recovery"],
    ["GET", "/api/sender"],
    ["POST", "/api/sender/verification/refresh"],
    ["GET", "/api/contacts"],
    ["POST", "/api/contacts"],
    ["GET", "/api/groups"],
    ["POST", "/api/groups/import/preview"],
    ["POST", "/api/groups/derived"],
    ["GET", "/static/sender.html"],
    ["GET", "/static/recipients.html"],
    ["GET", "/static/compose.html"],
    ["GET", "/api/composition/context"],
    ["POST", "/api/composition/preview"],
    ["GET", "/api/drafts"],
    ["POST", "/api/drafts"],
    ["GET", "/api/templates"],
    ["POST", "/api/templates"]
  ] as const;

  for (const [method, url] of checks) {
    const response = await app.inject({ method, url });
    assert.equal(response.statusCode, 401, `${method} ${url} must require a session`);
  }
  for (const url of ["/test/protected", "/settings/sender", "/settings/recipients", "/compose", "/history", "/register"]) {
    const response = await app.inject({ method: "GET", url });
    assert.equal(response.statusCode, 302, url + " should redirect signed-out visitors to sign in");
    assert.equal(response.headers.location, "/login");
  }
  await app.close();
});

test("foreground queue endpoint resumes bounded durable work for an authenticated browser", async () => {
  let processed = 0;
  let batchArguments: unknown[] = [];
  const app = buildServer({
    auth: { login: async () => { throw new Error("Not used."); }, authenticate: async () => ({ id: "session", account_id: "account", email: "owner@example.invalid" }), logout: async () => {} },
    bulkExecution: {
      async processRunnableOperations(...args: unknown[]) {
        processed += 1;
        batchArguments = args;
        return [{ operationId: "operation-1", status: "processed", result: { operation: { status: "running" }, progress: { queued: 1 }, stopReason: "batch_limit" } }];
      },
      async list() { return [{ status: "running" }]; }
    } as never
  });
  const response = await app.inject({ method: "POST", url: "/api/send-operations/resume-pending" });
  assert.equal(response.statusCode, 200);
  assert.equal(processed, 1);
  assert.equal(batchArguments[1], 3);
  assert.equal(batchArguments[2], 10);
  assert.deepEqual(response.json(), { processedOperations: 1, hasPending: true, shouldContinue: true, blocked: false });
  await app.close();
});

test("authenticated dashboard endpoints expose provider quota and persisted queue counts", async () => {
  const app = buildServer({
    auth: { login: async () => { throw new Error("Not used."); }, authenticate: async () => ({ id: "session", account_id: "account", email: "owner@example.invalid" }), logout: async () => {} },
    providerQuota: {
      async getQuota() {
        return { planType: "free", planLabel: "Free", dailyLimit: 300, usedToday: 0, remainingCredits: 300, resetDescription: "Daily reset", periodEndsAt: null, checkedAt: "2026-12-14T01:00:00.000Z", cached: false, stale: false };
      }
    },
    operationalSummary: {
      async getOperationalSummary() {
        return { processing: 2, waiting: 5, failedLast30Days: 1, notSentLast30Days: 3, unknownNeedsReview: 1 };
      }
    }
  });
  const quota = await app.inject({ method: "GET", url: "/api/provider/quota" });
  assert.equal(quota.statusCode, 200);
  assert.equal(quota.json().dailyLimit, 300);
  assert.equal(quota.json().remainingCredits, 300);
  assert.equal(quota.json().usedToday, 0);
  const summary = await app.inject({ method: "GET", url: "/api/operational-summary" });
  assert.equal(summary.statusCode, 200);
  assert.deepEqual(summary.json(), { processing: 2, waiting: 5, failedLast30Days: 1, notSentLast30Days: 3, unknownNeedsReview: 1 });
  await app.close();
});
test("composer context reports whether the durable send workflow is enabled", async () => {
  const auth = {
    async login() { return { token: "x".repeat(48), accountId: "account-1", email: "owner@example.test", expiresAt: new Date(Date.now() + 60_000) }; },
    async authenticate() { return { id: "session-1", account_id: "account-1", email: "owner@example.test" }; },
    async logout() {}
  };
  const composition = {
    async getContext() {
      return { sender: { sender_verified: true, display_name: "Owner", sender_email: "owner@example.test", reply_to_email: "reply@example.test" }, groups: [] };
    }
  };
  const disabledApp = buildServer({ auth: auth as never, composition: composition as never });
  const disabled = await disabledApp.inject({ method: "GET", url: "/api/composition/context" });
  assert.equal(disabled.statusCode, 200);
  assert.equal(disabled.json().sendEnabled, false);
  await disabledApp.close();

  const enabledApp = buildServer({ auth: auth as never, composition: composition as never, bulkExecution: { create: async () => ({}), execute: async () => ({}), cancel: async () => true, get: async () => ({}), list: async () => [] } as never });
  const enabled = await enabledApp.inject({ method: "GET", url: "/api/composition/context" });
  assert.equal(enabled.json().sendEnabled, true);
  await enabledApp.close();
});
test("signed-out visitors are sent to sign-in and the misleading public demo is disabled", async () => {
  const app = buildServer({ auth: fakeAuth() });
  const root = await app.inject({ method: "GET", url: "/" });
  assert.equal(root.statusCode, 302);
  assert.equal(root.headers.location, "/login");

  const login = await app.inject({ method: "GET", url: "/login" });
  assert.equal(login.statusCode, 200);
  assert.match(login.body, /Sign in/);
  assert.doesNotMatch(login.body, /interactive demo/i);

  const demo = await app.inject({ method: "GET", url: "/demo" });
  assert.equal(demo.statusCode, 302);
  assert.equal(demo.headers.location, "/login");
  await app.close();
});

test("login issues HttpOnly, SameSite and Secure cookies", async () => {
  const app = buildServer({ auth: fakeAuth(), webhookToken: "w".repeat(48), production: true });
  const response = await app.inject({
    method: "POST", url: "/auth/login",
    payload: { email: "owner@example.test", password: "valid-password" }
  });
  assert.equal(response.statusCode, 200);
  const cookie = response.headers["set-cookie"];
  assert.ok(cookie);
  assert.match(String(cookie), /HttpOnly/i);
  assert.match(String(cookie), /Secure/i);
  assert.match(String(cookie), /SameSite=Strict/i);
  await app.close();
});

test("protected session route requires a valid session cookie", async () => {
  const auth = fakeAuth();
  const app = buildServer({ auth, webhookToken: "w".repeat(48) });
  const denied = await app.inject({ method: "GET", url: "/auth/session" });
  assert.equal(denied.statusCode, 401);

  const login = await app.inject({
    method: "POST", url: "/auth/login",
    payload: { email: "owner@example.test", password: "valid-password" }
  });
  const cookie = String(login.headers["set-cookie"]).split(";")[0] ?? "";
  const accepted = await app.inject({
    method: "GET", url: "/auth/session",
    headers: { cookie }
  });
  assert.equal(accepted.statusCode, 200);
  assert.equal(accepted.json().email, "owner@example.test");
  const home = await app.inject({ method: "GET", url: "/", headers: { cookie } });
  assert.equal(home.statusCode, 200);
  assert.match(home.body, /Signed in as owner@example\.test/);
  await app.close();
});

test("logout revokes the session and clears the cookie", async () => {
  const auth = fakeAuth();
  const app = buildServer({ auth, webhookToken: "w".repeat(48) });
  const login = await app.inject({
    method: "POST", url: "/auth/login",
    payload: { email: "owner@example.test", password: "valid-password" }
  });
  const cookie = String(login.headers["set-cookie"]).split(";")[0] ?? "";
  const response = await app.inject({
    method: "POST", url: "/auth/logout",
    headers: { cookie }
  });
  assert.equal(response.statusCode, 204);
  assert.match(String(response.headers["set-cookie"]), /Max-Age=0/i);
  const afterLogout = await app.inject({
    method: "GET", url: "/auth/session",
    headers: { cookie }
  });
  assert.equal(afterLogout.statusCode, 401);
  await app.close();
});

test("public unsubscribe confirmation route does not require a session", async () => {
  let confirmations = 0;
  const app = buildServer({
    auth: fakeAuth(),
    webhookToken: "w".repeat(48),
    unsubscribe: {
      async getConfirmation() { return "valid" as const; },
      async confirm() { confirmations += 1; return { status: "unsubscribed" as const }; }
    }
  });
  const token = "u".repeat(43);
  const response = await app.inject({ method: "GET", url: `/unsubscribe/${token}` });
  assert.equal(response.statusCode, 200);
  assert.match(response.body, /Confirm unsubscribe/);
  assert.equal(confirmations, 0, "GET must not apply suppression");
  const confirmation = await app.inject({ method: "POST", url: `/unsubscribe/${token}/confirm` });
  assert.equal(confirmation.statusCode, 200);
  assert.match(confirmation.body, /You are unsubscribed/);
  assert.equal(confirmations, 1);
  await app.close();
});

test("Brevo webhook bypasses browser session only with valid bearer authentication", async () => {
  let calls = 0;
  const app = buildServer({
    auth: fakeAuth(),
    webhookToken: "w".repeat(48),
    webhook: { async handle() { calls += 1; return { status: "applied" as const, attemptId: "attempt-1" }; } }
  });
  const denied = await app.inject({ method: "POST", url: "/webhooks/brevo", payload: { event: "delivered" } });
  assert.equal(denied.statusCode, 401);
  assert.equal(calls, 0);

  const accepted = await app.inject({
    method: "POST", url: "/webhooks/brevo",
    headers: { authorization: "Bearer " + "w".repeat(48) },
    payload: { event: "delivered" }
  });
  assert.equal(accepted.statusCode, 200);
  assert.deepEqual(accepted.json(), { accepted: true, status: "applied" });
  assert.equal(calls, 1);
  await app.close();
});

test("health endpoint is public and missing webhook configuration fails closed", async () => {
  const app = buildServer({ auth: fakeAuth() });
  const health = await app.inject({ method: "GET", url: "/health" });
  assert.equal(health.statusCode, 200);
  const webhook = await app.inject({ method: "POST", url: "/webhooks/brevo", payload: {} });
  assert.equal(webhook.statusCode, 503);
  await app.close();
});

test("health endpoint reports database connectivity failures as unavailable", async () => {
  const app = buildServer({ auth: fakeAuth(), healthCheck: async () => { throw new Error("database unavailable"); } });
  const health = await app.inject({ method: "GET", url: "/health" });
  assert.equal(health.statusCode, 503);
  assert.deepEqual(health.json(), { status: "unavailable" });
  await app.close();
});

test("login page is public without creating a registration route", async () => {
  const app = buildServer({ auth: fakeAuth(), webhookToken: "w".repeat(48) });
  const response = await app.inject({ method: "GET", url: "/login" });
  assert.equal(response.statusCode, 200);
  assert.match(response.body, /Sign in/);
  await app.close();
});

test("each successful login rotates the opaque session token", async () => {
  const app = buildServer({ auth: fakeAuth(), webhookToken: "w".repeat(48) });
  const first = await app.inject({
    method: "POST", url: "/auth/login",
    payload: { email: "owner@example.test", password: "valid-password" }
  });
  const second = await app.inject({
    method: "POST", url: "/auth/login",
    payload: { email: "owner@example.test", password: "valid-password" }
  });
  const firstCookie = String(first.headers["set-cookie"]);
  const secondCookie = String(second.headers["set-cookie"]);
  assert.notEqual(firstCookie.split(";")[0], secondCookie.split(";")[0]);
  await app.close();
});

test("invitation signup page is public but protected by no-store and no-referrer headers", async () => {
  const app = buildServer({
    auth: fakeAuth(),
    invitations: { async redeem() {}, async create() { return { id: "invite-1", email: "client@example.test", token: "a".repeat(43), expiresAt: new Date(Date.now() + 3600000) }; }, async revoke() { return true; } }
  });
  const response = await app.inject({ method: "GET", url: "/signup" });
  assert.equal(response.statusCode, 200);
  assert.match(String(response.headers["cache-control"]), /no-store/i);
  assert.equal(response.headers["referrer-policy"], "no-referrer");
  assert.match(response.body, /Create your account/);
  assert.match(response.body, /<form id="signup" hidden>/);
  await app.close();
});

test("invitation signup endpoint redeems a link without requiring a prior session", async () => {
  const redeemed: string[] = [];
  const app = buildServer({
    auth: fakeAuth(),
    invitations: {
      async redeem(token: string, email: string, password: string) {
        redeemed.push(token, email, password);
      },
      async create() { return { id: "invite-1", email: "client@example.test", token: "a".repeat(43), expiresAt: new Date(Date.now() + 3600000) }; },
      async revoke() { return true; }
    }
  });
  const response = await app.inject({
    method: "POST",
    url: "/auth/signup",
    payload: {
      token: "a".repeat(43),
      email: "client@example.test",
      password: "a-strong-test-password"
    }
  });
  assert.equal(response.statusCode, 201);
  assert.deepEqual(redeemed, ["a".repeat(43), "client@example.test", "a-strong-test-password"]);
  await app.close();
});


test("administrator invitation API rejects requests without the admin key", async () => {
  let createCalls = 0;
  const app = buildServer({
    auth: fakeAuth(),
    invitationAdminToken: "k".repeat(64),
    publicAppUrl: "https://simple-mailer.example.test",
    invitations: {
      async redeem() {},
      async create() {
        createCalls += 1;
        return { id: "invite-1", email: "client@example.test", token: "a".repeat(43), expiresAt: new Date(Date.now() + 3600000) };
      },
      async revoke() { return true; }
    }
  });
  const denied = await app.inject({
    method: "POST", url: "/admin/api/invitations",
    payload: { email: "client@example.test", ttlHours: 72 }
  });
  assert.equal(denied.statusCode, 401);
  assert.equal(createCalls, 0);

  const accepted = await app.inject({
    method: "POST", url: "/admin/api/invitations",
    headers: { authorization: "Bearer " + "k".repeat(64) },
    payload: { email: "client@example.test", ttlHours: 72 }
  });
  assert.equal(accepted.statusCode, 201);
  assert.equal(accepted.json().url, "https://simple-mailer.example.test/signup#token=" + "a".repeat(43));
  assert.equal(createCalls, 1);

  const revokeDenied = await app.inject({ method: "POST", url: "/admin/api/invitations/invite-1/revoke" });
  assert.equal(revokeDenied.statusCode, 401);
  const revokeAccepted = await app.inject({
    method: "POST",
    url: "/admin/api/invitations/invite-1/revoke",
    headers: { authorization: "Bearer " + "k".repeat(64) }
  });
  assert.equal(revokeAccepted.statusCode, 204);
  await app.close();
});

test("administrator invitation page is non-cacheable and does not expose the admin key", async () => {
  const app = buildServer({
    auth: fakeAuth(),
    invitations: {
      async redeem() {},
      async create() { return { id: "invite-1", email: "client@example.test", token: "a".repeat(43), expiresAt: new Date() }; },
      async revoke() { return true; }
    }
  });
  const response = await app.inject({ method: "GET", url: "/admin/invitations" });
  assert.equal(response.statusCode, 200);
  assert.match(String(response.headers["cache-control"]), /no-store/i);
  assert.equal(response.headers["referrer-policy"], "no-referrer");
  assert.doesNotMatch(response.body, /INVITATION_ADMIN_TOKEN/);
  await app.close();
});



test("administrator invitation API fails closed when the admin key is missing or too short", async () => {
  let createCalls = 0;
  const invitations = {
    async redeem() {},
    async create() {
      createCalls += 1;
      return { id: "invite-1", email: "client@example.test", token: "a".repeat(43), expiresAt: new Date(Date.now() + 3600000) };
    },
    async revoke() { return true; }
  };

  const missingKeyApp = buildServer({
    auth: fakeAuth(),
    publicAppUrl: "https://simple-mailer.example.test",
    invitations
  });
  const missingKey = await missingKeyApp.inject({
    method: "POST",
    url: "/admin/api/invitations",
    headers: { authorization: "Bearer " + "k".repeat(64) },
    payload: { email: "client@example.test", ttlHours: 72 }
  });
  assert.equal(missingKey.statusCode, 503);
  await missingKeyApp.close();

  const shortKeyApp = buildServer({
    auth: fakeAuth(),
    invitationAdminToken: "too-short",
    publicAppUrl: "https://simple-mailer.example.test",
    invitations
  });
  const shortKey = await shortKeyApp.inject({
    method: "POST",
    url: "/admin/api/invitations",
    headers: { authorization: "Bearer too-short" },
    payload: { email: "client@example.test", ttlHours: 72 }
  });
  assert.equal(shortKey.statusCode, 503);
  assert.equal(createCalls, 0);
  await shortKeyApp.close();
});

test("public favicon is served without a session", async () => {
  const app = buildServer({ auth: fakeAuth(), webhookToken: "w".repeat(48) });
  const response = await app.inject({ method: "GET", url: "/static/favicon.svg" });
  assert.equal(response.statusCode, 200);
  assert.match(String(response.headers["content-type"]), /image\/svg\+xml/);
  assert.match(response.body, /<svg/);
  await app.close();
});

test("all HTML pages set baseline browser security headers", async () => {
  const app = buildServer({
    auth: {
      login: async () => { throw new Error("Not used."); },
      authenticate: async () => ({ id: "session", account_id: "account", email: "owner@example.invalid" }),
      logout: async () => {}
    },
    webhookToken: "w".repeat(48)
  });
  for (const url of ["/", "/login", "/signup", "/admin/invitations", "/compose", "/history", "/settings/sender", "/settings/recipients"]) {
    const response = await app.inject({ method: "GET", url });
    assert.equal(response.statusCode, 200, url + " should render");
    assert.match(String(response.headers["content-security-policy"]), /frame-ancestors 'none'/, url + " must set a framing CSP");
    assert.equal(response.headers["x-content-type-options"], "nosniff", url + " must set nosniff");
    assert.equal(response.headers["x-frame-options"], "DENY", url + " must set X-Frame-Options");
    assert.equal(response.headers["referrer-policy"], "no-referrer", url + " must set Referrer-Policy");
  }
  const login = await app.inject({ method: "GET", url: "/login" });
  assert.match(String(login.headers["cache-control"]), /no-store/i);
  await app.close();
});
