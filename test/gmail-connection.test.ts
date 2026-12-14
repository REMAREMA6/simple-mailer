import test from "node:test";
import assert from "node:assert/strict";
import { GmailConnectionService } from "../src/gmail-connection.js";

test("Gmail credentials are verified before they are saved", async () => {
  const calls: string[] = [];
  let stored = false;
  const service = new GmailConnectionService({
    async save(accountId, email, appPassword) {
      calls.push(`save:${accountId}:${email}:${appPassword}`);
      stored = true;
    },
    async getStatus() { return { connected: stored, email: stored ? "sender@example.com" : null, accounts: stored ? [{ id: "credential-1", email: "sender@example.com" }] : [] }; },
    async delete() { stored = false; },
    async get() { return null; },
    async list() { return []; },
    async getById() { return null; },
    async list() { return stored ? [{ id: "credential-1", email: "sender@example.com", appPassword: "secret" }] : []; },
    async getById() { return null; }
  }, {
    async verifyConnection(input) {
      calls.push(`verify:${input.email}:${input.appPassword}`);
      return { connected: true, email: input.email };
    }
  });

  const status = await service.connect("123e4567-e89b-12d3-a456-426614174000", "Sender@Example.com", "abcd efgh ijkl mnop");
  assert.deepEqual(status, { connected: true, email: "sender@example.com", accounts: [{ id: "credential-1", email: "sender@example.com" }] });
  assert.match(calls[0] ?? "", /^verify:/);
  assert.match(calls[1] ?? "", /^save:/);
});

test("Gmail credentials are not saved when SMTP authentication fails", async () => {
  let saved = false;
  const service = new GmailConnectionService({
    async save() { saved = true; },
    async getStatus() { return { connected: false, email: null, accounts: [] }; },
    async delete() {},
    async get() { return null; }
  }, {
    async verifyConnection() { throw new Error("Gmail authentication failed"); }
  });
  await assert.rejects(() => service.connect(
    "123e4567-e89b-12d3-a456-426614174000",
    "sender@example.com",
    "bad-password"
  ));
  assert.equal(saved, false);
});
