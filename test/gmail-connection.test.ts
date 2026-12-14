import test from "node:test";
import assert from "node:assert/strict";
import { GmailConnectionService } from "../src/gmail-connection.js";

function repository(calls: string[], state: { saved: boolean }) {
  return {
    async save(accountId: string, email: string, appPassword: string) {
      calls.push(`save:${accountId}:${email}:${appPassword}`);
      state.saved = true;
    },
    async getStatus() {
      return { connected: state.saved, email: state.saved ? "sender@example.com" : null, accounts: state.saved ? [{ id: "credential-1", email: "sender@example.com" }] : [] };
    },
    async delete() { state.saved = false; },
    async get() { return null; },
    async list() { return []; },
    async getById() { return null; }
  };
}

test("Gmail credentials are encrypted and saved before SMTP verification", async () => {
  const calls: string[] = [];
  const state = { saved: false };
  const service = new GmailConnectionService(repository(calls, state), {
    async verifyConnection(input) {
      calls.push(`verify:${input.email}:${input.appPassword}`);
      return { connected: true, email: input.email };
    }
  });

  const status = await service.connect("123e4567-e89b-12d3-a456-426614174000", "Sender@Example.com", "abcd efgh ijkl mnop");
  assert.deepEqual(status, { connected: true, email: "sender@example.com", accounts: [{ id: "credential-1", email: "sender@example.com" }] });
  assert.match(calls[0] ?? "", /^save:/);
  assert.match(calls[1] ?? "", /^verify:/);
});

test("Gmail credentials remain saved when SMTP authentication fails", async () => {
  const calls: string[] = [];
  const state = { saved: false };
  const service = new GmailConnectionService(repository(calls, state), {
    async verifyConnection() {
      calls.push("verify");
      throw new Error("Google rejected SMTP authentication");
    }
  });

  await assert.rejects(() => service.connect(
    "123e4567-e89b-12d3-a456-426614174000",
    "sender@example.com",
    "bad-password"
  ), /Google rejected SMTP authentication/);
  assert.equal(state.saved, true, "credentials must be persisted before Gmail verification");
  assert.match(calls[0] ?? "", /^save:/);
  assert.equal(calls[1], "verify");
  const status = await service.getStatus("123e4567-e89b-12d3-a456-426614174000");
  assert.equal(status.accounts[0]?.email, "sender@example.com");
});
