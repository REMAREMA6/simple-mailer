import test from "node:test";
import assert from "node:assert/strict";
import { BrevoAccountService } from "../src/brevo-account-service.js";

test("signup key verification returns only a safe Brevo account summary", async () => {
  let receivedKey: string | null = null;
  const service = new BrevoAccountService(async () => "current-account-key", async (_url, init) => {
    receivedKey = new Headers(init?.headers).get("api-key");
    return new Response(JSON.stringify({
      email: "client@example.test",
      firstName: "Client",
      lastName: "Owner",
      companyName: "Client Company",
      plan: [{ type: "free", credits: 120 }]
    }), { status: 200, headers: { "content-type": "application/json" } });
  });
  const result = await service.verifyApiKey("candidate-api-key");
  assert.equal(receivedKey, "candidate-api-key");
  assert.deepEqual(result, {
    connected: true,
    account: {
      email: "client@example.test",
      firstName: "Client",
      lastName: "Owner",
      companyName: "Client Company",
      planType: "free",
      credits: 120
    }
  });
  assert.equal(JSON.stringify(result).includes("candidate-api-key"), false);
});

test("invalid Brevo keys fail verification without exposing the credential", async () => {
  const service = new BrevoAccountService(async () => undefined, async () =>
    new Response("unauthorized", { status: 401 })
  );
  const result = await service.verifyApiKey("candidate-api-key");
  assert.equal(result.connected, false);
  assert.match(result.error ?? "", /rejected/);
  assert.equal(JSON.stringify(result).includes("candidate-api-key"), false);
});
