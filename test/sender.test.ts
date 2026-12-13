import test from "node:test";
import assert from "node:assert/strict";
import {
  SenderError, SenderService, buildBrevoTransactionalPayload,
  type SenderConfig, type SenderRepository, type SenderVerification
} from "../src/sender.js";

class FakeSenderRepository implements SenderRepository {
  config: SenderConfig = {
    id: 1,
    display_name: "",
    sender_email: "",
    reply_to_email: "",
    sending_domain: "",
    domain_verified: false,
    sender_verified: false,
    brevo_sender_id: null,
    verification_checked_at: null,
    verification_status: "not_checked",
    verification_error: null,
    updated_at: new Date()
  };

  async getConfig() { return { ...this.config }; }

  async updateConfig(input: {
    displayName: string; senderEmail: string; replyToEmail: string; sendingDomain: string;
  }) {
    this.config = {
      ...this.config,
      display_name: input.displayName,
      sender_email: input.senderEmail,
      reply_to_email: input.replyToEmail,
      sending_domain: input.sendingDomain,
      domain_verified: false,
      sender_verified: false,
      brevo_sender_id: null,
      verification_checked_at: null,
      verification_status: "not_checked",
      verification_error: null
    };
    return { ...this.config };
  }

  async saveVerification(input: SenderVerification) {
    this.config = {
      ...this.config,
      domain_verified: input.domainVerified,
      sender_verified: input.senderVerified,
      brevo_sender_id: input.senderId,
      verification_checked_at: new Date(),
      verification_status: input.status,
      verification_error: input.error
    };
    return { ...this.config };
  }
}

async function configuredRepository() {
  const repository = new FakeSenderRepository();
  await repository.updateConfig({
    displayName: "Mailer Team",
    senderEmail: "mailer@example.com",
    replyToEmail: "replies@example.net",
    sendingDomain: "example.com"
  });
  return repository;
}

test("sender settings normalize values and reset stale verification", async () => {
  const repository = await configuredRepository();
  repository.config.domain_verified = true;
  repository.config.sender_verified = true;
  repository.config.verification_status = "verified";
  const service = new SenderService(repository, "brevo-test-key");

  const updated = await service.updateConfig({
    displayName: "  Example Team ",
    senderEmail: " MAILER@EXAMPLE.COM ",
    replyToEmail: " Replies@EXAMPLE.NET ",
    sendingDomain: "EXAMPLE.COM."
  });

  assert.equal(updated.display_name, "Example Team");
  assert.equal(updated.sender_email, "mailer@example.com");
  assert.equal(updated.reply_to_email, "replies@example.net");
  assert.equal(updated.sending_domain, "example.com");
  assert.equal(updated.domain_verified, false);
  assert.equal(updated.sender_verified, false);
  assert.equal(updated.verification_status, "not_checked");
});

test("sender email must belong to the configured sending domain", async () => {
  const service = new SenderService(new FakeSenderRepository(), "brevo-test-key");
  await assert.rejects(
    service.updateConfig({
      displayName: "Example",
      senderEmail: "mailer@example.com",
      replyToEmail: "reply@example.net",
      sendingDomain: "other.example"
    }),
    (error: unknown) => error instanceof SenderError && error.statusCode === 400
  );
});

test("Brevo domain and active sender statuses are both required for verification", async () => {
  const repository = await configuredRepository();
  const calls: Array<{ url: string; apiKey: string | undefined }> = [];
  const fetcher = async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, apiKey: new Headers(init?.headers).get("api-key") ?? undefined });
    if (url.endsWith("/senders/domains/example.com")) {
      return new Response(JSON.stringify({
        domain: "example.com", verified: true, authenticated: true
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
    return new Response(JSON.stringify({
      senders: [{ id: 42, email: "mailer@example.com", active: true }]
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  const service = new SenderService(repository, "brevo-secret-test", fetcher);
  const result = await service.refreshVerification();

  assert.equal(result.verification_status, "verified");
  assert.equal(result.domain_verified, true);
  assert.equal(result.sender_verified, true);
  assert.equal(result.brevo_sender_id, 42);
  const ready = await service.assertReadyForSend();
  assert.equal(ready.sender_email, "mailer@example.com");
  assert.equal(calls.length, 2);
  assert.ok(calls.every((call) => call.apiKey === "brevo-secret-test"));
  assert.ok(calls.some((call) => call.url.endsWith("/v3/senders/domains/example.com")));
  assert.ok(calls.some((call) => call.url.endsWith("/v3/senders")));
});

test("an unverified domain blocks sending even when the sender is active", async () => {
  const repository = await configuredRepository();
  const fetcher = async (input: string | URL | Request) => {
    const url = String(input);
    if (url.endsWith("/senders/domains/example.com")) {
      return new Response(JSON.stringify({
        domain: "example.com", verified: true, authenticated: false
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
    return new Response(JSON.stringify({
      senders: [{ id: 42, email: "mailer@example.com", active: true }]
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  const service = new SenderService(repository, "brevo-secret-test", fetcher);
  await service.refreshVerification();
  await assert.rejects(
    service.assertReadyForSend(),
    (error: unknown) => error instanceof SenderError && error.statusCode === 409
  );
  assert.equal(repository.config.sender_verified, true);
  assert.equal(repository.config.domain_verified, false);
});

test("a verified free-email sender is permitted only through the restricted test readiness method", async () => {
  const repository = await configuredRepository();
  const fetcher = async (input: string | URL | Request) => {
    const url = String(input);
    if (url.endsWith("/senders/domains/example.com")) {
      return new Response("not found", { status: 404 });
    }
    return new Response(JSON.stringify({
      senders: [{ id: 42, email: "mailer@example.com", active: true }]
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  const service = new SenderService(repository, "brevo-secret-test", fetcher);
  await service.refreshVerification();
  assert.equal(repository.config.sender_verified, true);
  assert.equal(repository.config.domain_verified, false);
  await assert.rejects(service.assertReadyForSend(), SenderError);
  const testReady = await service.assertReadyForTestSend();
  assert.equal(testReady.sender_email, "mailer@example.com");
});

test("missing Brevo API key fails closed and records unavailable status", async () => {
  const repository = await configuredRepository();
  let fetchCalled = false;
  const fetcher = async () => {
    fetchCalled = true;
    return new Response("{}", { status: 200 });
  };
  const service = new SenderService(repository, undefined, fetcher);
  const result = await service.refreshVerification();
  assert.equal(fetchCalled, false);
  assert.equal(result.verification_status, "unavailable");
  assert.equal(result.domain_verified, false);
  assert.equal(result.sender_verified, false);
  await assert.rejects(service.assertReadyForSend(), SenderError);
});

test("Brevo API failures do not preserve stale verification", async () => {
  const repository = await configuredRepository();
  repository.config.domain_verified = true;
  repository.config.sender_verified = true;
  repository.config.verification_status = "verified";
  const fetcher = async () => new Response("secret provider error body", { status: 401 });
  const service = new SenderService(repository, "invalid-key", fetcher);
  const result = await service.refreshVerification();
  assert.equal(result.verification_status, "unavailable");
  assert.equal(result.domain_verified, false);
  assert.equal(result.sender_verified, false);
  assert.equal(result.verification_error, "Brevo verification could not be checked (HTTP 401).");
});

test("Brevo payload keeps configured From separate from Reply-To override", () => {
  const sender: SenderConfig = {
    id: 1,
    display_name: "Example Team",
    sender_email: "mailer@example.com",
    reply_to_email: "replies@example.net",
    sending_domain: "example.com",
    domain_verified: true,
    sender_verified: true,
    brevo_sender_id: 42,
    verification_checked_at: new Date(),
    verification_status: "verified",
    verification_error: null,
    updated_at: new Date()
  };
  const payload = buildBrevoTransactionalPayload({
    sender,
    recipients: [{ email: "customer@example.org", name: "Customer" }],
    subject: "Hello",
    textContent: "A plain text message",
    replyToEmail: "support@example.net"
  });

  assert.deepEqual(payload.sender, { name: "Example Team", email: "mailer@example.com" });
  assert.deepEqual(payload.replyTo, { email: "support@example.net" });
  assert.deepEqual(payload.to, [{ email: "customer@example.org", name: "Customer" }]);
  assert.equal(payload.textContent, "A plain text message");
});

test("an unregistered domain is incomplete rather than an API outage", async () => {
  const repository = await configuredRepository();
  const fetcher = async (input: string | URL | Request) => {
    const url = String(input);
    if (url.endsWith("/senders/domains/example.com")) {
      return new Response("not found", { status: 404 });
    }
    return new Response(JSON.stringify({
      senders: [{ id: 42, email: "mailer@example.com", active: true }]
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  const service = new SenderService(repository, "brevo-secret-test", fetcher);
  const result = await service.refreshVerification();
  assert.equal(result.verification_status, "incomplete");
  assert.equal(result.domain_verified, false);
  assert.equal(result.sender_verified, true);
  assert.match(result.verification_error ?? "", /not registered/);
});

test("blank default Reply-To stays blank instead of inheriting the From address", async () => {
  const service = new SenderService(new FakeSenderRepository(), "brevo-test-key");
  const saved = await service.updateConfig({
    displayName: "Example Team",
    senderEmail: "mailer@example.com",
    replyToEmail: "",
    sendingDomain: "example.com"
  });
  assert.equal(saved.reply_to_email, "");
});

test("Brevo payload requires an explicit per-send Reply-To when no default exists", () => {
  const sender: SenderConfig = {
    id: 1,
    display_name: "Example Team",
    sender_email: "mailer@example.com",
    reply_to_email: "",
    sending_domain: "example.com",
    domain_verified: true,
    sender_verified: true,
    brevo_sender_id: 42,
    verification_checked_at: new Date(),
    verification_status: "verified",
    verification_error: null,
    updated_at: new Date()
  };
  assert.throws(
    () => buildBrevoTransactionalPayload({
      sender,
      recipients: [{ email: "customer@example.org" }],
      subject: "Hello",
      textContent: "Message"
    }),
    (error: unknown) => error instanceof SenderError && error.statusCode === 400
  );
});
