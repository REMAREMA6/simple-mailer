import test from "node:test";
import assert from "node:assert/strict";
import { isWorkerSendingEnabled } from "../src/worker-config.js";

test("background worker processes queued work only when Gmail sending is switched on", () => {
  assert.equal(isWorkerSendingEnabled({ GMAIL_SENDING_ENABLED: "true" }), true);
  assert.equal(isWorkerSendingEnabled({ GMAIL_SENDING_ENABLED: "1" }), false);
  assert.equal(isWorkerSendingEnabled({ BREVO_TEST_SENDS_ENABLED: "true" }), false);
  assert.equal(isWorkerSendingEnabled({}), false);
});
