import test from "node:test";
import assert from "node:assert/strict";
import { buildServer } from "../src/server.js";

const auth = {
  async login() { throw new Error("Not used."); },
  async authenticate() { return null; },
  async logout() {}
};

test("single-owner app disables public signup and invitation entry points", async () => {
  const app = buildServer({
    auth,
    signup: {
      async requestCode() { throw new Error("Signup must never be called."); },
      async verifyCode() { throw new Error("Signup must never be called."); }
    },
    invitations: {
      async create() { throw new Error("Invitations must never be called."); },
      async redeem() { throw new Error("Invitations must never be called."); },
      async revoke() { throw new Error("Invitations must never be called."); }
    },
    invitationAdminToken: "k".repeat(64),
    publicAppUrl: "https://simple-mailer.example.test"
  });
  try {
    for (const [method, url] of [
      ["GET", "/signup"],
      ["GET", "/static/signup.html"],
      ["GET", "/static/admin-invitations.html"],
      ["GET", "/static/sender.html"],
      ["POST", "/auth/signup"],
      ["POST", "/auth/signup/request-code"],
      ["POST", "/auth/signup/verify"],
      ["GET", "/admin/invitations"],
      ["POST", "/admin/api/invitations"],
      ["POST", "/admin/api/invitations/invite-id/revoke"]
    ] as const) {
      const response = await app.inject({ method, url, payload: {} });
      assert.equal(response.statusCode, 404, `${method} ${url} must be disabled`);
    }
    const login = await app.inject({ method: "GET", url: "/login" });
    assert.equal(login.statusCode, 200, "the existing owner's sign-in page remains available");
  } finally {
    await app.close();
  }
});
