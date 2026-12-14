import test from "node:test";
import assert from "node:assert/strict";
import { GmailSmtpService, type GmailTransport, type GmailTransportFactory } from "../src/gmail-smtp.js";

function fakeTransport() {
  const sent: unknown[] = [];
  const options: unknown[] = [];
  let closed = false;
  const factory: GmailTransportFactory = (value) => {
    options.push(value);
    const transport: GmailTransport = {
      async verify() { return true; },
      async sendMail(message) {
        sent.push(message);
        return { messageId: "smtp-message-1", accepted: [message.to] };
      },
      close() { closed = true; }
    };
    return transport;
  };
  return { factory, sent, options, get closed() { return closed; } };
}

test("Gmail connection verification authenticates without sending a message", async () => {
  const fake = fakeTransport();
  const service = new GmailSmtpService(fake.factory);
  const result = await service.verifyConnection({
    email: "Sender@Example.com",
    appPassword: "abcd efgh ijkl mnop"
  });
  assert.deepEqual(result, { connected: true, email: "sender@example.com" });
  assert.equal(fake.sent.length, 0);
  assert.equal(fake.closed, true);
  assert.deepEqual(fake.options[0], {
    host: "smtp.gmail.com",
    port: 587,
    secure: false,
    requireTLS: true,
    auth: { user: "sender@example.com", pass: "abcdefghijklmnop" },
    tls: { minVersion: "TLSv1.2" }
  });
});

test("sending uses one recipient, the authenticated From address and a separate Reply-To", async () => {
  const fake = fakeTransport();
  const service = new GmailSmtpService(fake.factory);
  const result = await service.sendOne(
    { email: "sender@example.com", appPassword: "abcdefghijklmnop" },
    {
      fromName: "Sender",
      fromEmail: "sender@example.com",
      replyToEmail: "replies@example.net",
      to: "one@example.net",
      subject: "Hello",
      text: "One individual message."
    }
  );
  assert.deepEqual(result, { accepted: true, messageId: "smtp-message-1" });
  assert.equal(fake.sent.length, 1);
  assert.deepEqual(fake.sent[0], {
    from: { name: "Sender", address: "sender@example.com" },
    to: "one@example.net",
    replyTo: "replies@example.net",
    subject: "Hello",
    text: "One individual message."
  });
  assert.equal(fake.closed, true);
});

test("sending refuses arbitrary From addresses and header injection", async () => {
  const service = new GmailSmtpService(fakeTransport().factory);
  const credentials = { email: "sender@example.com", appPassword: "abcdefghijklmnop" };
  const message = {
    fromName: "Sender",
    fromEmail: "other@example.com",
    replyToEmail: "replies@example.net",
    to: "one@example.net",
    subject: "Hello",
    text: "Body"
  };
  await assert.rejects(() => service.sendOne(credentials, message), /From address must match/);
  await assert.rejects(() => service.sendOne(credentials, { ...message, fromEmail: "sender@example.com", subject: "Hello\r\nBcc: x@example.net" }), /subject/);
});

test("Gmail verification preserves safe SMTP authentication diagnostics", async () => {
  const factory: GmailTransportFactory = () => ({
    async verify() {
      throw Object.assign(new Error("private transport message"), {
        code: "EAUTH", responseCode: 535, command: "AUTH PLAIN"
      });
    },
    async sendMail() { throw new Error("not used"); },
    close() {}
  });
  const service = new GmailSmtpService(factory);
  await assert.rejects(
    () => service.verifyConnection({ email: "sender@gmail.com", appPassword: "secret-app-password" }),
    (error: unknown) => {
      assert.match((error as Error).message, /Google rejected SMTP authentication/);
      assert.match((error as Error).message, /EAUTH/);
      assert.match((error as Error).message, /SMTP 535/);
      assert.match((error as Error).message, /AUTH PLAIN/);
      assert.doesNotMatch((error as Error).message, /secret-app-password|private transport message/);
      return true;
    }
  );
});

test("Gmail verification distinguishes network failures from authentication failures", async () => {
  const factory: GmailTransportFactory = () => ({
    async verify() { throw Object.assign(new Error("socket timed out"), { code: "ETIMEDOUT" }); },
    async sendMail() { throw new Error("not used"); },
    close() {}
  });
  const service = new GmailSmtpService(factory);
  await assert.rejects(
    () => service.verifyConnection({ email: "sender@gmail.com", appPassword: "abcdefghijklmnop" }),
    /network, DNS, or TLS connection problem/
  );
});
