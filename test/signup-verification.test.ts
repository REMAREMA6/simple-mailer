import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { SignupVerificationService } from "../src/signup-verification.js";

const pepper = "signup-test-pepper-with-at-least-thirty-two-characters";
const accountId = "123e4567-e89b-12d3-a456-426614174000";

function fakeDatabase() {
  const state: { row?: Record<string, unknown>; accountCreated: boolean; sessionCreated: boolean } = {
    accountCreated: false,
    sessionCreated: false
  };
  const pool = {
    async query(sql: string, values?: unknown[]) {
      if (sql.includes("SELECT count(*)::int AS count FROM signup_verification_codes")) return { rows: [{ count: 0 }], rowCount: 1 };
      if (sql.includes("SELECT 1 FROM app_account")) return { rows: [], rowCount: 0 };
      if (sql.includes("INSERT INTO signup_verification_codes")) {
        state.row = {
          id: "verification-1",
          email: values?.[0],
          display_name: values?.[1],
          password_hash: values?.[2],
          code_hash: values?.[3],
          attempts: 0,
          expires_at: values?.[5],
          consumed_at: null
        };
        return { rows: [{ id: "verification-1" }], rowCount: 1 };
      }
      throw new Error("Unexpected pool query: " + sql);
    },
    async connect() {
      return {
        async query(sql: string, values?: unknown[]) {
          if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return { rows: [], rowCount: 0 };
          if (sql.includes("FROM signup_verification_codes WHERE email_normalized")) {
            return { rows: state.row ? [state.row] : [], rowCount: state.row ? 1 : 0 };
          }
          if (sql.includes("INSERT INTO app_account")) {
            state.accountCreated = true;
            return { rows: [{ id: accountId }], rowCount: 1 };
          }
          if (sql.includes("UPDATE signup_verification_codes SET consumed_at")) {
            if (state.row) state.row.consumed_at = new Date();
            return { rows: [], rowCount: 1 };
          }
          if (sql.includes("INSERT INTO auth_sessions")) {
            state.sessionCreated = true;
            return { rows: [], rowCount: 1 };
          }
          throw new Error("Unexpected client query: " + sql);
        },
        release() {}
      };
    }
  };
  return { pool, state };
}

test("signup code is emailed and the account is created only after correct verification", async () => {
  const fake = fakeDatabase();
  let messageText = "";
  const service = new SignupVerificationService(
    fake.pool as never,
    {
      async sendOne(_credentials, message) {
        messageText = message.text;
        return { accepted: true, messageId: "signup-code-message" };
      }
    },
    { email: "signup@example.test", appPassword: "platform-app-password" },
    pepper
  );

  await service.requestCode({
    displayName: "New Client",
    email: "Client@Example.Test",
    password: "a-strong-test-password",
    ip: "127.0.0.1"
  });
  assert.match(messageText, /six-digit|verification code/i);
  assert.equal(fake.state.accountCreated, false);
  assert.equal(fake.state.sessionCreated, false);

  const code = messageText.match(/\b(\d{6})\b/)?.[1];
  assert.ok(code);
  const expectedHash = createHmac("sha256", pepper).update(`client@example.test: ${code}`).digest("hex");
  assert.equal(fake.state.row?.code_hash, expectedHash);

  const session = await service.verifyCode("client@example.test", code, "signup-test");
  assert.equal(session.accountId, accountId);
  assert.equal(session.email, "client@example.test");
  assert.equal(session.token.length, 43);
  assert.equal(fake.state.accountCreated, true);
  assert.equal(fake.state.sessionCreated, true);
});

test("signup code sending fails closed when platform SMTP is not configured", async () => {
  const fake = fakeDatabase();
  const service = new SignupVerificationService(
    fake.pool as never,
    { async sendOne() { throw new Error("Must not send."); } },
    { email: "", appPassword: "" },
    pepper
  );
  await assert.rejects(() => service.requestCode({
    displayName: "New Client",
    email: "client@example.test",
    password: "a-strong-test-password",
    ip: "127.0.0.1"
  }), /sender_unavailable/);
});
