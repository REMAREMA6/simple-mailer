import test from "node:test";
import assert from "node:assert/strict";
import { BrevoAccountError, BrevoAccountService } from "../src/brevo-account.js";

const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "content-type": "application/json" }
});

test("Free plan quota uses the live Brevo remaining credits and documented 300/day allowance", async () => {
  let calls = 0;
  const service = new BrevoAccountService("test-api-key", async (input, init) => {
    calls += 1;
    assert.equal(String(input), "https://api.brevo.com/v3/account");
    assert.equal((init?.headers as Record<string, string>)["api-key"], "test-api-key");
    return response({ plan: [{ type: "free", creditsType: "sendLimit", credits: 294 }], email: "private@example.invalid" });
  }, 90_000, () => new Date("2026-12-14T01:00:00.000Z"));

  const quota = await service.getQuota();
  assert.equal(quota.planLabel, "Free");
  assert.equal(quota.dailyLimit, 300);
  assert.equal(quota.usedToday, 6);
  assert.equal(quota.remainingCredits, 294);
  assert.equal(quota.resetDescription.includes("exact reset time zone is not exposed"), true);
  assert.equal(quota.cached, false);
  assert.equal(JSON.stringify(quota).includes("private@example.invalid"), false);

  const cached = await service.getQuota();
  assert.equal(cached.cached, true);
  assert.equal(cached.stale, false);
  assert.equal(calls, 1);
});

test("subscription plans report provider credits and billing-period end without inventing a daily limit", async () => {
  const service = new BrevoAccountService("test-api-key", async () => response({
    plan: [
      { type: "subscription", creditsType: "sendLimit", credits: "1234", endDate: "2026-12-31T00:00:00.000Z" },
      { type: "sms", creditsType: "sendLimit", credits: 50 }
    ]
  }), 90_000, () => new Date("2026-12-14T01:00:00.000Z"));

  const quota = await service.getQuota();
  assert.equal(quota.planLabel, "Subscription");
  assert.equal(quota.dailyLimit, null);
  assert.equal(quota.usedToday, null);
  assert.equal(quota.remainingCredits, 1234);
  assert.equal(quota.periodEndsAt, "2026-12-31T00:00:00.000Z");
});

test("expired provider snapshots are returned as stale if Brevo is temporarily unavailable", async () => {
  let current = new Date("2026-12-14T01:00:00.000Z");
  let fail = false;
  let calls = 0;
  const service = new BrevoAccountService("test-api-key", async () => {
    calls += 1;
    if (fail) throw new Error("network unavailable");
    return response({ plan: [{ type: "free", creditsType: "sendLimit", credits: 294 }] });
  }, 10_000, () => current);

  await service.getQuota();
  current = new Date(current.getTime() + 11_000);
  fail = true;
  const stale = await service.getQuota();
  assert.equal(stale.cached, true);
  assert.equal(stale.stale, true);
  assert.equal(stale.remainingCredits, 294);
  const staleCached = await service.getQuota();
  assert.equal(staleCached.stale, true);
  assert.equal(calls, 2, "stale refresh failures should back off instead of hammering Brevo");
});

test("missing API credentials and malformed provider plans fail closed", async () => {
  const missing = new BrevoAccountService(undefined);
  await assert.rejects(missing.getQuota(), (error: unknown) =>
    error instanceof BrevoAccountError && error.statusCode === 503
  );

  const malformed = new BrevoAccountService("test-api-key", async () => response({ plan: [{ type: "sms", creditsType: "sendLimit", credits: 10 }] }));
  await assert.rejects(malformed.getQuota(), (error: unknown) =>
    error instanceof BrevoAccountError && error.statusCode === 502
  );
});
