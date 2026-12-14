import test from "node:test";
import assert from "node:assert/strict";
import { buildServer } from "../src/server.js";

test("legacy Brevo production send gate route is no longer registered", async () => {
  const app = buildServer({
    auth: {
      async login() { throw new Error("Not used."); },
      async authenticate() { return { id: "session", account_id: "account", email: "owner@example.test" }; },
      async logout() {}
    }
  });
  try {
    const response = await app.inject({ method: "GET", url: "/api/sending/readiness" });
    assert.equal(response.statusCode, 404);
  } finally {
    await app.close();
  }
});
