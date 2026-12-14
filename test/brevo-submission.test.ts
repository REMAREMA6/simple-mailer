import test from "node:test";
import assert from "node:assert/strict";
import {
  BrevoSubmissionError,
  BrevoSubmissionService
} from "../src/brevo-submission.js";
import {
  buildBrevoTransactionalPayload,
  SenderError,
  type SenderConfig
} from "../src/sender.js";
import { DurableBrevoSubmissionService } from "../src/durable-brevo-submission.js";
import { PostgresSendOperationRepository } from "../src/send-operation-repository.js";

const senderConfig: SenderConfig = {
  id: 1,
  company_name: "Example Company",
  display_name: "Owner Test Sender",
  sender_email: "mailer@example.invalid",
  reply_to_email: "reply@example.invalid",
  sending_domain: "example.invalid",
  domain_verified: true,
  sender_verified: true,
  brevo_sender_id: 1,
  verification_checked_at: new Date(),
  verification_status: "verified",
  verification_error: null,
  updated_at: new Date()
};

const readySender = {
  async assertReadyForSend() {
    return senderConfig;
  }
};

const baseInput = {
  recipients: [{ email: "allowed@example.invalid" }],
  subject: "A test subject",
  textContent: "A plain-text test message.",
  replyToEmail: "reply@example.invalid"
};

function makeService(fetcher: (input: string | URL | Request, init?: RequestInit) => Promise<Response>, apiKey: string | undefined = "unit-test-key") {
  return new BrevoSubmissionService(readySender, apiKey, fetcher);
}

test("bulk submission sends one recipient per provider request with configured From and per-send Reply-To", async () => {
  const requests: Array<{ url: string; payload: Record<string, unknown>; apiKey: string | null }> = [];
  const service = makeService(async (url, init) => {
    requests.push({
      url: String(url),
      payload: JSON.parse(String(init?.body)) as Record<string, unknown>,
      apiKey: new Headers(init?.headers).get("api-key")
    });
    return new Response(JSON.stringify({ messageId: "provider-message-" + requests.length }), {
      status: 201,
      headers: { "content-type": "application/json" }
    });
  });

  const results = await service.submit({
    ...baseInput,
    recipients: [
      { email: "ALLOWED@example.invalid", name: "First" },
      { email: "second@example.invalid", name: "Second" }
    ],
    replyToEmail: "custom-reply@example.invalid",
    htmlContent: '<p>A plain-text test message.</p><p><a href="https://example.invalid/unsubscribe/token">Unsubscribe</a></p>'
  });

  assert.equal(results.length, 2);
  assert.ok(results.every((result) => result.state === "accepted"));
  assert.deepEqual(results.map((result) => result.providerMessageId), ["provider-message-1", "provider-message-2"]);
  assert.equal(requests.length, 2);
  for (const request of requests) {
    assert.equal(request.url, "https://api.brevo.com/v3/smtp/email");
    assert.equal(request.apiKey, "unit-test-key");
    const payload = request.payload as {
      sender: { name: string; email: string };
      to: Array<{ email: string }>;
      replyTo: { email: string };
      textContent: string;
      htmlContent?: string;
      cc?: unknown;
      bcc?: unknown;
    };
    assert.deepEqual(payload.sender, { name: "Owner Test Sender", email: "mailer@example.invalid" });
    assert.equal(payload.to.length, 1);
    assert.equal(payload.replyTo.email, "custom-reply@example.invalid");
    assert.equal(payload.textContent, "A plain-text test message.");
    assert.ok(payload.htmlContent?.includes('<a href="https://example.invalid/unsubscribe/token">Unsubscribe</a>'));
    assert.equal(payload.cc, undefined);
    assert.equal(payload.bcc, undefined);
  }
});

test("provider rejection is failed while server errors and network failures are unknown and never retried", async () => {
  const statuses = [400, 503];
  let calls = 0;
  const service = makeService(async () => {
    const status = statuses[calls] ?? 201;
    calls += 1;
    return new Response("provider response", { status });
  });
  const results = await service.submit({
    ...baseInput,
    recipients: [
      { email: "allowed@example.invalid" },
      { email: "allowed@example.invalid" }
    ]
  });
  assert.deepEqual(results.map((result) => result.state), ["failed", "unknown"]);
  assert.equal(calls, 2, "Ambiguous provider outcomes must not be retried.");

  let networkCalls = 0;
  const networkService = makeService(async () => {
    networkCalls += 1;
    throw new Error("network failure");
  });
  const networkResult = await networkService.submit(baseInput);
  assert.equal(networkResult[0]?.state, "unknown");
  assert.equal(networkCalls, 1);
});

test("provider rejection reasons distinguish credentials, credits, sender, recipient, rate limits and outages", async () => {
  const cases = [
    { status: 401, message: "Invalid API key", state: "failed", phrase: "API key" },
    { status: 402, message: "Insufficient credits", state: "failed", phrase: "send credits" },
    { status: 400, message: "Sender domain is not authenticated", state: "failed", phrase: "authenticate the sending domain" },
    { status: 400, message: "Invalid recipient secret@example.invalid", state: "failed", phrase: "recipient address" },
    { status: 429, message: "Too many requests", state: "unknown", phrase: "rate limit" },
    { status: 503, message: "Temporary service outage", state: "unknown", phrase: "temporary server response" }
  ] as const;
  for (const scenario of cases) {
    const service = makeService(async () => new Response(JSON.stringify({ message: scenario.message }), {
      status: scenario.status, headers: { "content-type": "application/json" }
    }));
    const [result] = await service.submit(baseInput);
    assert.equal(result?.state, scenario.state, `HTTP ${scenario.status} should map to ${scenario.state}.`);
    assert.ok(result?.reason?.includes(scenario.phrase), `HTTP ${scenario.status} should provide an actionable explanation.`);
    assert.equal(result?.reason?.includes("secret@example.invalid"), false, "Provider error bodies must not echo recipient addresses.");
  }
});
test("missing API key and unverified sender both fail before provider access", async () => {
  let calls = 0;
  const fetcher = async () => {
    calls += 1;
    return new Response("{}", { status: 201 });
  };
  const missingKey = makeService(fetcher, "   ");
  await assert.rejects(
    missingKey.submit(baseInput),
    (error: unknown) => error instanceof BrevoSubmissionError && error.statusCode === 503
  );

  const unverified = new BrevoSubmissionService({
    async assertReadyForSend() {
      throw new SenderError(409, "Sender is not verified.");
    }
  }, "unit-test-key", fetcher);
  await assert.rejects(
    unverified.submit(baseInput),
    (error: unknown) => error instanceof BrevoSubmissionError && error.statusCode === 409
  );
  assert.equal(calls, 0);
});

test("payload builder refuses multi-recipient To lists", () => {
  assert.throws(
    () => buildBrevoTransactionalPayload({
      sender: senderConfig,
      recipients: [
        { email: "allowed@example.invalid" },
        { email: "second@example.invalid" }
      ],
      subject: "Subject",
      textContent: "Body",
      replyToEmail: "reply@example.invalid"
    }),
    (error: unknown) => error instanceof SenderError && error.statusCode === 400
  );
});


test("durable test-send feature flag blocks provider access when disabled", async () => {
  let calls = 0;
  const provider = new BrevoSubmissionService(readySender, "mock-only-key", async () => {
    calls += 1;
    return new Response(JSON.stringify({ messageId: "must-not-send" }), { status: 201 });
  });
  const disabled = new DurableBrevoSubmissionService(
    provider,
    new PostgresSendOperationRepository({} as never),
    false
  );
  await assert.rejects(
    disabled.submit(baseInput),
    (error: unknown) => error instanceof BrevoSubmissionError && error.statusCode === 503
  );
  assert.equal(calls, 0);
});
