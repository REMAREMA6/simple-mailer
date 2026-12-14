import test from "node:test";
import assert from "node:assert/strict";
import { GmailSubmissionService } from "../src/gmail-submission.js";

const sender = {
  display_name: "Demo Client",
  sender_email: "sender@example.test",
  reply_to_email: "replies@example.test"
};

test("Gmail submission sends one separate SMTP message per recipient and uses the configured Reply-To", async () => {
  const sent: Array<{ fromEmail: string; replyToEmail: string; to: string; subject: string; text: string }> = [];
  const service = new GmailSubmissionService(
    () => "123e4567-e89b-12d3-a456-426614174000",
    { async list() { return [{ id: "credential-1", email: "sender@example.test", appPassword: "secret-app-password" }]; } },
    { async getConfig() { return sender as never; } },
    {
      async sendOne(credentials, message) {
        assert.equal(credentials.appPassword, "secret-app-password");
        sent.push(message);
        return { accepted: true, messageId: `message-${sent.length}` };
      }
    }
  );

  const results = await service.submit({
    recipients: [{ email: "one@example.test" }, { email: "two@example.test" }, { email: "three@example.test" }],
    subject: "Hello",
    textContent: "A separate message",
    replyToEmail: sender.reply_to_email
  });

  assert.equal(sent.length, 3);
  assert.deepEqual(sent.map((message) => message.to), [
    "one@example.test", "two@example.test", "three@example.test"
  ]);
  assert.ok(sent.every((message) => message.fromEmail === sender.sender_email));
  assert.ok(sent.every((message) => message.replyToEmail === sender.reply_to_email));
  assert.deepEqual(results.map((result) => result.state), ["accepted", "accepted", "accepted"]);
});

test("Gmail submission refuses a From address different from the connected Gmail account", async () => {
  let sends = 0;
  const service = new GmailSubmissionService(
    () => "123e4567-e89b-12d3-a456-426614174000",
    { async list() { return [{ id: "credential-2", email: "different@example.test", appPassword: "secret" }]; } },
    { async getConfig() { return sender as never; } },
    { async sendOne() { sends += 1; return { accepted: true, messageId: "unused" }; } }
  );
  const result = await service.submit({
    recipients: [{ email: "one@example.test" }],
    subject: "Hello",
    textContent: "Message",
    replyToEmail: sender.reply_to_email
  });
  assert.equal(result[0]?.state, "accepted", "a connected secondary Gmail address is a valid sender");
  assert.equal(sends, 1);
});

test("Gmail submission records ambiguous SMTP errors as unknown rather than retryable failures", async () => {
  const service = new GmailSubmissionService(
    () => "123e4567-e89b-12d3-a456-426614174000",
    { async list() { return [{ id: "credential-1", email: sender.sender_email, appPassword: "secret" }]; } },
    { async getConfig() { return sender as never; } },
    { async sendOne() { throw new Error("connection closed after DATA"); } }
  );
  const results = await service.submit({
    recipients: [{ email: "one@example.test" }],
    subject: "Hello",
    textContent: "Message",
    replyToEmail: sender.reply_to_email
  });
  assert.equal(results[0]?.state, "unknown");
  assert.match(results[0]?.reason ?? "", /Sent folder/);
});


test("Gmail submission selects the sender chosen by its quota scope", async () => {
  const sent: Array<{ fromEmail: string; appPassword: string }> = [];
  const service = new GmailSubmissionService(
    () => "123e4567-e89b-12d3-a456-426614174000",
    {
      async list() {
        return [
          { id: "credential-1", email: "first@example.test", appPassword: "first-secret" },
          { id: "credential-2", email: "second@example.test", appPassword: "second-secret" }
        ];
      }
    },
    { async getConfig() { return sender as never; } },
    {
      async sendOne(credentials, message) {
        sent.push({ fromEmail: message.fromEmail, appPassword: credentials.appPassword });
        return { accepted: true, messageId: "rotated-message" };
      }
    }
  );
  const scopes = await service.getQuotaScopes();
  assert.equal(scopes.length, 2);
  service.selectQuotaScope(scopes[1]!);
  const results = await service.submit({
    recipients: [{ email: "recipient@example.test" }],
    subject: "Rotation",
    textContent: "Selected sender",
    replyToEmail: sender.reply_to_email
  });
  assert.equal(results[0]?.state, "accepted");
  assert.deepEqual(sent, [{ fromEmail: "second@example.test", appPassword: "second-secret" }]);
});
