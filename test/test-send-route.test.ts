import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { buildServer } from "../src/server.js";
import type { DurableBrevoSubmissionService } from "../src/durable-brevo-submission.js";

function authSession() {
  return {
    login: async () => { throw new Error("Not used by this route test."); },
    authenticate: async () => ({ id: "session-id", account_id: "account-id", email: "owner@example.invalid" }),
    logout: async () => {}
  };
}

test("test-send API requires an authenticated application session", async () => {
  let calls = 0;
  const testSubmission = {
    async submit() {
      calls += 1;
      throw new Error("The provider service must not be called.");
    }
  } as unknown as Pick<DurableBrevoSubmissionService, "submit">;
  const app = buildServer({
    auth: {
      login: async () => { throw new Error("Not used by this route test."); },
      authenticate: async () => null,
      logout: async () => {}
    },
    testSubmission,
    publicDir: path.resolve(process.cwd(), "public")
  });

  try {
    await app.ready();
    const response = await app.inject({
      method: "POST",
      url: "/api/test-sends",
      payload: {
        recipients: [{ email: "owner@example.invalid" }],
        subject: "Test",
        textContent: "Test body",
        replyToEmail: "reply@example.invalid"
      }
    });
    assert.equal(response.statusCode, 401);
    assert.equal(calls, 0);
  } finally {
    await app.close();
  }
});

test("test-send API returns only persisted recipient outcome fields and never labels acceptance as delivery", async () => {
  let received: unknown;
  const operationId = randomUUID();
  const attemptId = randomUUID();
  const now = new Date();
  const testSubmission = {
    async submit(input: unknown) {
      received = input;
      return {
        operation: {
          id: operationId,
          status: "completed",
          subject_snapshot: "Owner test",
          body_snapshot: "Plain text",
          recipient_total: 1,
          created_at: now,
          started_at: now,
          completed_at: now,
          attempts: [{
            id: attemptId,
            operation_id: operationId,
            occurrence_key: randomUUID(),
            contact_id: null,
            recipient_email: "owner@example.invalid",
            status: "accepted",
            provider_message_id: "brevo-reference-1",
            failure_reason: null
          }]
        },
        results: [{
          recipient: "owner@example.invalid",
          state: "accepted",
          providerMessageId: "brevo-reference-1",
          reason: null
        }]
      };
    }
  } as unknown as Pick<DurableBrevoSubmissionService, "submit">;
  const app = buildServer({
    auth: authSession(),
    testSubmission,
    publicDir: path.resolve(process.cwd(), "public")
  });

  try {
    await app.ready();
    const response = await app.inject({
      method: "POST",
      url: "/api/test-sends",
      payload: {
        recipients: [{ email: "OWNER@example.invalid", occurrenceKey: randomUUID() }],
        subject: "Owner test",
        textContent: "Plain text",
        replyToEmail: "reply@example.invalid"
      }
    });
    assert.equal(response.statusCode, 201);
    assert.deepEqual(received, {
      recipients: [{ email: "OWNER@example.invalid", occurrenceKey: (received as { recipients: Array<{ occurrenceKey: string }> }).recipients[0]!.occurrenceKey }],
      subject: "Owner test",
      textContent: "Plain text",
      replyToEmail: "reply@example.invalid"
    });
    const body = JSON.parse(response.body) as {
      operationId: string;
      status: string;
      recipientTotal: number;
      attempts: Array<{ status: string; providerMessageId: string | null }>;
    };
    assert.equal(body.operationId, operationId);
    assert.equal(body.status, "completed");
    assert.equal(body.recipientTotal, 1);
    assert.equal(body.attempts[0]?.status, "accepted");
    assert.equal(body.attempts[0]?.providerMessageId, "brevo-reference-1");
    assert.equal(JSON.stringify(body).includes("delivered"), false);
    assert.equal(JSON.stringify(body).includes("body_snapshot"), false);
  } finally {
    await app.close();
  }
});

test("test-send API fails closed when the submission service is not configured", async () => {
  const app = buildServer({
    auth: authSession(),
    publicDir: path.resolve(process.cwd(), "public")
  });

  try {
    await app.ready();
    const response = await app.inject({
      method: "POST",
      url: "/api/test-sends",
      payload: {
        recipients: [{ email: "owner@example.invalid" }],
        subject: "Test",
        textContent: "Test body",
        replyToEmail: "reply@example.invalid"
      }
    });
    assert.equal(response.statusCode, 503);
  } finally {
    await app.close();
  }
});
