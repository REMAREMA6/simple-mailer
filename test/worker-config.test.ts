import test from "node:test";
import assert from "node:assert/strict";
import { isWorkerSendingEnabled } from "../src/worker-config.js";

test("sending is on by default and only paused by an explicit switch", () => {
  assert.equal(isWorkerSendingEnabled({}), true);
  assert.equal(isWorkerSendingEnabled({ BREVO_SENDING_DISABLED: "false" }), true);
  assert.equal(isWorkerSendingEnabled({ BREVO_SENDING_DISABLED: "true" }), false);
});
