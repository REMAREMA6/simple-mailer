import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { UnsubscribeService } from "../src/unsubscribe-service.js";
import type { PostgresUnsubscribeRepository } from "../src/unsubscribe-repository.js";

test("unsubscribe links use unique opaque tokens and persist only SHA-256 hashes", async () => {
  const saved: Array<{ recipientAttemptId: string; email: string; tokenHash: string; expiresAt: Date }> = [];
  const repository = {
    async createToken(input: (typeof saved)[number]) { saved.push(input); return "token-row"; },
    async getToken() { return null; },
    async confirm() { return { status: "invalid" as const }; }
  } as unknown as PostgresUnsubscribeRepository;
  const service = new UnsubscribeService(repository, "https://demo.example.invalid");
  const first = await service.issueForAttempt("attempt-1", " Owner@Example.Invalid ");
  const second = await service.issueForAttempt("attempt-2", "owner@example.invalid");
  const firstToken = new URL(first).pathname.split("/").at(-1)!;
  const secondToken = new URL(second).pathname.split("/").at(-1)!;

  assert.match(first, /^https:\/\/demo\.example\.invalid\/unsubscribe\/[A-Za-z0-9_-]{43}$/);
  assert.notEqual(firstToken, secondToken);
  assert.equal(saved.length, 2);
  assert.equal(saved[0]?.email, "owner@example.invalid");
  assert.equal(saved[0]?.tokenHash, createHash("sha256").update(firstToken).digest("hex"));
  assert.notEqual(saved[0]?.tokenHash, firstToken);
  assert.ok(saved[0]?.expiresAt instanceof Date);
});

test("unsubscribe service refuses insecure or malformed public URLs", () => {
  const repository = {} as PostgresUnsubscribeRepository;
  assert.throws(() => new UnsubscribeService(repository, "http://demo.example.invalid"), /HTTPS/);
  assert.throws(() => new UnsubscribeService(repository, "https://user:pass@demo.example.invalid"), /HTTPS/);
});
