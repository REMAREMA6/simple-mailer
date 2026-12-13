import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { buildServer } from "../src/server.js";

test("sending readiness is authenticated and exposes safe fail-closed blockers", async () => {
  const app = buildServer({
    auth: {
      login: async () => { throw new Error("Not used."); },
      authenticate: async () => ({ id: "session", account_id: "account", email: "owner@example.invalid" }),
      logout: async () => {}
    },
    publicDir: path.resolve(process.cwd(), "public")
  });
  try {
    await app.ready();
    const response = await app.inject({ method: "GET", url: "/api/sending/readiness" });
    assert.equal(response.statusCode, 200);
    const body = JSON.parse(response.body) as {
      mode: string;
      liveSendingEnabled: boolean;
      canEnableLiveSending: boolean;
      testSendingConfigured: boolean;
      blockers: string[];
    };
    assert.equal(body.mode, "test-only");
    assert.equal(body.liveSendingEnabled, false);
    assert.equal(body.canEnableLiveSending, false);
    assert.ok(body.blockers.length > 0);
    assert.ok(body.blockers.some((reason) => reason.includes("paid always-on")));
    assert.equal(response.body.includes("BREVO_API_KEY"), false);
    assert.equal(response.body.includes("DATABASE_URL"), false);
  } finally {
    await app.close();
  }
});

test("sending readiness rejects unauthenticated requests", async () => {
  const app = buildServer({
    auth: {
      login: async () => { throw new Error("Not used."); },
      authenticate: async () => null,
      logout: async () => {}
    },
    publicDir: path.resolve(process.cwd(), "public")
  });
  try {
    await app.ready();
    const response = await app.inject({ method: "GET", url: "/api/sending/readiness" });
    assert.equal(response.statusCode, 401);
  } finally {
    await app.close();
  }
});
