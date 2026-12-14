import test from "node:test";
import assert from "node:assert/strict";
import { GmailSmtpService } from "../src/gmail-smtp.js";

// This is deliberately a real Gmail authentication check, not a mocked transport.
// GitHub Actions supplies GMAIL_APP_PASSWORD from the repository secret store.
test("real Gmail SMTP authentication accepts the configured sender", async () => {
  const email = "rema6rema6rema6@gmail.com";
  const appPassword = process.env.GMAIL_APP_PASSWORD ?? "";
  assert.ok(appPassword.trim(), "GITHUB secret GMAIL_APP_PASSWORD must be available to this workflow");
  const result = await new GmailSmtpService().verifyConnection({ email, appPassword });
  assert.deepEqual(result, { connected: true, email });
});
