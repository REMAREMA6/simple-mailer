import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateProductionSendGate,
  assertProductionSendingAllowed,
  ProductionSendBlockedError
} from "../src/production-send-gate.js";

const required = [
  "RENDER_ALWAYS_ON_VERIFIED",
  "LIVE_SEND_ROUTE_IMPLEMENTED",
  "BREVO_ACCOUNT_ELIGIBILITY_VERIFIED",
  "BREVO_SENDER_AUTHENTICATION_VERIFIED",
  "BREVO_POLICY_REVIEWED",
  "O006_PROVIDER_SEND_ACCEPTED",
  "O007_RECOVERY_ACCEPTED",
  "O008_SUPPRESSION_ACCEPTED",
  "O009_EVENTS_ACCEPTED",
  "O010_HISTORY_ACCEPTED",
  "BREVO_WEBHOOKS_VERIFIED",
  "BREVO_UNSUBSCRIBE_VERIFIED"
];

test("production gate defaults to test-only and explains every missing prerequisite", () => {
  const gate = evaluateProductionSendGate({});
  assert.equal(gate.mode, "test-only");
  assert.equal(gate.liveSendingEnabled, false);
  assert.equal(gate.canEnableLiveSending, false);
  assert.equal(gate.testSendingConfigured, false);
  assert.ok(gate.blockers.some((reason) => reason.includes("paid always-on")));
  assert.ok(gate.blockers.some((reason) => reason.includes("production-recipient send route")));
  assert.throws(() => assertProductionSendingAllowed({}), ProductionSendBlockedError);
});

test("all prerequisites allow readiness but owner enablement remains a separate switch", () => {
  const environment = Object.fromEntries(required.map((key) => [key, "true"]));
  const gate = evaluateProductionSendGate(environment);
  assert.equal(gate.mode, "live-ready");
  assert.equal(gate.canEnableLiveSending, true);
  assert.equal(gate.liveSendingEnabled, false);
  assert.ok(gate.blockers.some((reason) => reason.includes("owner explicitly enables")));
});

test("production sending requires both every prerequisite and explicit owner enablement", () => {
  const environment = Object.fromEntries(required.map((key) => [key, "true"]));
  environment.BREVO_LIVE_SENDS_ENABLED = "true";
  const gate = evaluateProductionSendGate(environment);
  assert.equal(gate.mode, "live-enabled");
  assert.equal(gate.liveSendingEnabled, true);
  assert.equal(gate.blockers.length, 0);
  assert.doesNotThrow(() => assertProductionSendingAllowed(environment));
});

test("test sending reports only whether a restricted allowlist is configured, never its contents", () => {
  const gate = evaluateProductionSendGate({
    BREVO_TEST_SENDS_ENABLED: "true",
    BREVO_TEST_RECIPIENT_ALLOWLIST: "test@example.invalid"
  });
  assert.equal(gate.testSendingConfigured, true);
  assert.equal(JSON.stringify(gate).includes("test@example.invalid"), false);
});
