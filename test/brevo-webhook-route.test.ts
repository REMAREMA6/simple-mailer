import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { buildServer } from "../src/server.js";
import { BrevoWebhookPayloadError } from "../src/brevo-webhook-service.js";

const token = "w".repeat(48);
const auth = {
  login: async () => { throw new Error("Not used."); },
  authenticate: async () => null,
  logout: async () => {}
};

test("Brevo webhook acknowledges duplicate events and retries unmatched callbacks", async () => {
  const app = buildServer({
    auth,
    webhookToken: token,
    webhook: {
      async handle(payload: unknown) {
        const body = payload as { event: string };
        return body.event === "delivered"
          ? { status: "duplicate" as const, attemptId: "attempt-1" }
          : { status: "unmatched" as const };
      }
    },
    publicDir: path.resolve(process.cwd(), "public")
  });
  try {
    await app.ready();
    const headers = { authorization: `Bearer ${token}` };
    const duplicate = await app.inject({ method: "POST", url: "/webhooks/brevo", headers, payload: { event: "delivered" } });
    assert.equal(duplicate.statusCode, 200);
    assert.deepEqual(duplicate.json(), { accepted: true, status: "duplicate" });

    const unmatched = await app.inject({ method: "POST", url: "/webhooks/brevo", headers, payload: { event: "delivered" } });
    assert.equal(unmatched.statusCode, 429);
    assert.deepEqual(unmatched.json(), { accepted: false, status: "unmatched" });
  } finally {
    await app.close();
  }
});

test("malformed authenticated Brevo webhook payloads are rejected without repository writes", async () => {
  let calls = 0;
  const app = buildServer({
    auth,
    webhookToken: token,
    webhook: {
      async handle() {
        calls += 1;
        throw new BrevoWebhookPayloadError("A valid provider message ID is required.");
      }
    },
    publicDir: path.resolve(process.cwd(), "public")
  });
  try {
    await app.ready();
    const response = await app.inject({
      method: "POST", url: "/webhooks/brevo",
      headers: { authorization: `Bearer ${token}` },
      payload: { event: "delivered" }
    });
    assert.equal(response.statusCode, 400);
    assert.equal(calls, 1);
  } finally {
    await app.close();
  }
});
