import test from "node:test";
import assert from "node:assert/strict";
import { buildServer } from "../src/server.js";
import { SESSION_COOKIE } from "../src/auth.js";

const accountId = "123e4567-e89b-12d3-a456-426614174000";

function auth() {
  return {
    async login() { throw new Error("not used"); },
    async authenticate() { return { id: "session-1", account_id: accountId, email: "owner@example.test" }; },
    async logout() {}
  };
}

test("Gmail settings are authenticated, no-store, and never return the App Password", async () => {
  const saved: Array<{ accountId: string; email: string; appPassword: string }> = [];
  let connected = true;
  const app = buildServer({
    auth: auth(),
    gmailConnection: {
      async getStatus(id) {
        assert.equal(id, accountId);
        return { connected, email: connected ? "sender@example.test" : null, accounts: connected ? [{ id: "credential-1", email: "sender@example.test" }] : [] };
      },
      async connect(id, email, appPassword) {
        saved.push({ accountId: id, email, appPassword });
        connected = true;
        return { connected: true, email, accounts: [{ id: "credential-1", email }] };
      },
      async disconnect(id, email) {
        assert.equal(id, accountId);
        connected = false;
      }
    }
  });

  try {
    const cookie = { cookie: `${SESSION_COOKIE}=opaque-test-session` };
    const page = await app.inject({ method: "GET", url: "/settings/gmail", headers: cookie });
    assert.equal(page.statusCode, 200);
    assert.match(page.headers["cache-control"] ?? "", /private, no-store/);
    assert.match(page.body, /Gmail App Password/);

    const status = await app.inject({ method: "GET", url: "/api/gmail/connection", headers: cookie });
    assert.deepEqual(status.json(), { connected: true, email: "sender@example.test", accounts: [{ id: "credential-1", email: "sender@example.test" }] });

    const secret = "mock-app-password-never-return-this";
    const savedResponse = await app.inject({
      method: "PUT",
      url: "/api/gmail/connection",
      headers: { ...cookie, "content-type": "application/json" },
      payload: { email: "sender@example.test", appPassword: secret }
    });
    assert.equal(savedResponse.statusCode, 200);
    assert.deepEqual(savedResponse.json(), { connected: true, email: "sender@example.test", accounts: [{ id: "credential-1", email: "sender@example.test" }] });
    assert.equal(saved.length, 1);
    assert.equal(saved[0]?.accountId, accountId);
    assert.equal(saved[0]?.appPassword, secret);
    assert.equal(savedResponse.body.includes(secret), false);

    const disconnected = await app.inject({ method: "DELETE", url: "/api/gmail/connection?email=sender%40example.test", headers: cookie });
    assert.equal(disconnected.statusCode, 204);
  } finally {
    await app.close();
  }
});

test("Gmail settings endpoints are not available without a configured credential service", async () => {
  const app = buildServer({ auth: auth() });
  try {
    const response = await app.inject({
      method: "GET",
      url: "/api/gmail/connection",
      headers: { cookie: `${SESSION_COOKIE}=opaque-test-session` }
    });
    assert.equal(response.statusCode, 503);
  } finally {
    await app.close();
  }
});
