import test from "node:test";
import assert from "node:assert/strict";
import { buildServer } from "../src/server.js";
import { SESSION_COOKIE } from "../src/auth.js";

const auth = {
  async login() { throw new Error("Not used."); },
  async authenticate() { return null; },
  async logout() {}
};

test("public signup sends an email code without creating an account immediately", async () => {
  let requested: unknown;
  const app = buildServer({
    auth,
    signup: {
      async requestCode(input) { requested = input; },
      async verifyCode() { throw new Error("Not used."); }
    }
  });
  try {
    const response = await app.inject({
      method: "POST",
      url: "/auth/signup/request-code",
      payload: {
        displayName: "New Client",
        email: "client@example.test",
        password: "a-strong-test-password"
      }
    });
    assert.equal(response.statusCode, 202);
    assert.deepEqual(response.json(), { codeSent: true });
    assert.equal((requested as { displayName: string }).displayName, "New Client");
    assert.equal((requested as { email: string }).email, "client@example.test");
    assert.equal(typeof (requested as { ip: string }).ip, "string");
  } finally {
    await app.close();
  }
});

test("public signup verification creates a session and directs the user to onboarding", async () => {
  const app = buildServer({
    auth,
    signup: {
      async requestCode() {},
      async verifyCode(email, code, userAgent) {
        assert.equal(email, "client@example.test");
        assert.equal(code, "123456");
        assert.equal(userAgent, "signup-test");
        return {
          token: "s".repeat(48),
          accountId: "123e4567-e89b-12d3-a456-426614174000",
          email,
          expiresAt: new Date(Date.now() + 60_000)
        };
      }
    }
  });
  try {
    const response = await app.inject({
      method: "POST",
      url: "/auth/signup/verify",
      headers: { "user-agent": "signup-test" },
      payload: { email: "client@example.test", code: "123456" }
    });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { verified: true, redirect: "/onboarding" });
    assert.match(String(response.headers["set-cookie"]), new RegExp(`^${SESSION_COOKIE}=`));
  } finally {
    await app.close();
  }
});

test("public signup routes fail closed when platform email verification is not configured", async () => {
  const app = buildServer({ auth });
  try {
    const response = await app.inject({
      method: "POST",
      url: "/auth/signup/request-code",
      payload: { displayName: "New Client", email: "client@example.test", password: "a-strong-test-password" }
    });
    assert.equal(response.statusCode, 503);
  } finally {
    await app.close();
  }
});
