import test from "node:test";
import assert from "node:assert/strict";
import { GmailSmtpService } from "../src/gmail-smtp.js";

// Run only in the dedicated GitHub Actions job that injects the repository secret.
test("real Gmail SMTP authentication accepts the configured sender", {
  skip: process.env.RUN_LIVE_GMAIL_AUTH !== "true"
}, async () => {
  const email = "rema6rema6rema6@gmail.com";
  const appPassword = process.env.GMAIL_APP_PASSWORD ?? "";
  assert.ok(appPassword.trim(), "GITHUB secret GMAIL_APP_PASSWORD must be available to this workflow");
  const result = await new GmailSmtpService().verifyConnection({ email, appPassword });
  assert.deepEqual(result, { connected: true, email });
});
