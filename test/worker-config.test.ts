import test from "node:test";
import assert from "node:assert/strict";
import { isWorkerSendingEnabled } from "../src/worker-config.js";

test("background worker remains idle when the test-send feature flag is absent", () => {
  assert.equal(isWorkerSendingEnabled({
    BREVO_TEST_RECIPIENT_ALLOWLIST: "owner@example.test"
  }), false);
});

test("background worker remains idle when the allowlist is empty even if the flag is enabled", () => {
  assert.equal(isWorkerSendingEnabled({
    BREVO_TEST_SENDS_ENABLED: "true",
    BREVO_TEST_RECIPIENT_ALLOWLIST: ""
  }), false);
});

test("background worker processes queued work only with both the test flag and a non-empty allowlist", () => {
  assert.equal(isWorkerSendingEnabled({
    BREVO_TEST_SENDS_ENABLED: "true",
    BREVO_TEST_RECIPIENT_ALLOWLIST: "owner@example.test"
  }), true);
});

test("background worker remains idle when the test flag is any value other than exact true", () => {
  assert.equal(isWorkerSendingEnabled({
    BREVO_TEST_SENDS_ENABLED: "1",
    BREVO_TEST_RECIPIENT_ALLOWLIST: "owner@example.test"
  }), false);
});
