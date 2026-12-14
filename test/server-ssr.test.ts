import test from "node:test";
import assert from "node:assert/strict";
import { buildServer } from "../src/server.js";
import { SESSION_COOKIE } from "../src/auth.js";

test("authenticated application pages receive server-rendered account data with no-store headers", async () => {
  const auth = {
    async login() { throw new Error("not used"); },
    async authenticate() {
      return { id: "session-1", account_id: "account-1", email: "rema@example.test" };
    },
    async logout() {}
  };
  const app = buildServer({
    auth,
    sender: {
      async getConfig() {
        return {
          display_name: "Rema Rema",
          sender_email: "rema@example.test",
          reply_to_email: "reply@example.test",
          sending_domain: "example.test",
          domain_verified: true,
          sender_verified: true,
          verification_status: "verified"
        };
      },
      async updateConfig() { throw new Error("not used"); },
      async refreshVerification() { throw new Error("not used"); }
    } as never,
    brevoAccount: {
      async getAccount() {
        return { connected: true, account: { email: "rema@example.test", firstName: "Rema", lastName: "Rema", companyName: "Rema", planType: "free", credits: 100 } };
      },
      async verifyApiKey() { return { connected: false }; }
    },
    recipients: {
      async listContacts() { return [{ id: "contact-1", email: "person@example.test" }]; },
      async listGroups() { return [{ id: "group-1", name: "Client list", member_count: 1 }]; }
    } as never,
    composition: {
      async getContext() { return { sender: { display_name: "Rema Rema" }, groups: [{ id: "group-1", name: "Client list" }] }; },
      async listDrafts() { return [{ id: "draft-1", subject: "Server draft" }]; },
      async listTemplates() { return [{ id: "template-1", name: "Welcome" }]; }
    } as never,
    bulkExecution: {
      async list() { return [{ operationId: "operation-1", subject: "Server history", status: "completed", recipientTotal: 1, createdAt: "2026-12-14T00:00:00.000Z" }]; }
    } as never
  });

  try {
    const pages = [
      { url: "/settings/sender", includes: ["Rema Rema", "rema@example.test", "Connected Brevo account"] },
      { url: "/settings/recipients", includes: ["person@example.test", "Client list"] },
      { url: "/compose", includes: ["Server draft", "Welcome"] },
      { url: "/history", includes: ["Server history"] }
    ];
    for (const page of pages) {
      const response = await app.inject({
        method: "GET",
        url: page.url,
        headers: { cookie: `${SESSION_COOKIE}=opaque-test-session` }
      });
      assert.equal(response.statusCode, 200, page.url);
      assert.match(response.headers["cache-control"] ?? "", /no-store/, page.url);
      for (const value of page.includes) assert.ok(response.body.includes(value), `${page.url} should include ${value}`);
      assert.ok(response.body.includes('id="ssr-state"'), `${page.url} should contain the server state block`);
    }
  } finally {
    await app.close();
  }
});
