import test from "node:test";
import assert from "node:assert/strict";
import { GmailSmtpService } from "../src/gmail-smtp.js";

// Run only in the dedicated GitHub Actions job that injects the repository secret.
test("real Gmail SMTP sends a message using the app's production transport", {
  skip: process.env.RUN_LIVE_GMAIL_AUTH !== "true"
}, async () => {
  const email = "rema6rema6rema6@gmail.com";
  const appPassword = process.env.GMAIL_APP_PASSWORD ?? "";
  assert.ok(appPassword.trim(), "GITHUB secret GMAIL_APP_PASSWORD must be available to this workflow");
  const smtp = new GmailSmtpService();
  const verified = await smtp.verifyConnection({ email, appPassword });
  assert.deepEqual(verified, { connected: true, email });

  const sent = await smtp.sendOne(
    { email, appPassword },
    {
      fromName: "Simple Mailer production transport test",
      fromEmail: email,
      replyToEmail: email,
      to: "mifedike@gmail.com",
      subject: `Simple Mailer real Gmail send test ${new Date().toISOString()}`,
      text: "This is a real delivery test using the same Python smtplib Gmail transport used by the Simple Mailer application. Gmail accepted this message."
    }
  );
  assert.equal(sent.accepted, true);
  assert.match(sent.messageId, /@/);
});
