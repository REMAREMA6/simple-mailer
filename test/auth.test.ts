import test from "node:test";
import assert from "node:assert/strict";
import {
  AuthError, AuthService, hashPassword, hashRateLimitIp, hashSessionToken,
  sessionCookieOptions, type Account, type ActiveSession, type AuthRepository
} from "../src/auth.js";

class FakeRepository implements AuthRepository {
  account: Account | null = null;
  blockedUntil: Date | null = null;
  failures = 0;
  storedTokenHash = "";
  session: ActiveSession | null = null;
  revoked = false;
  sessionLookups = 0;

  async findAccountByEmail(email: string) {
    return this.account?.email === email ? this.account : null;
  }
  async getThrottle() { return { blockedUntil: this.blockedUntil }; }
  async recordFailure() { this.failures += 1; }
  async clearFailures() { this.failures = 0; }
  async createSession(accountId: string, tokenHash: string) {
    this.storedTokenHash = tokenHash;
    this.session = { id: "session-1", account_id: accountId, email: this.account?.email ?? "" };
  }
  async findActiveSession(tokenHash: string) {
    this.sessionLookups += 1;
    return !this.revoked && tokenHash === this.storedTokenHash ? this.session : null;
  }
  async touchSession() {}
  async revokeSession(tokenHash: string) {
    if (tokenHash === this.storedTokenHash) this.revoked = true;
  }
}

const pepper = "a".repeat(64);

test("password hashes use Argon2id and never equal the plaintext", async () => {
  const password = "correct horse battery staple 2026";
  const hash = await hashPassword(password);
  assert.notEqual(hash, password);
  assert.match(hash, /^\$argon2id\$/);
  const argon2 = await import("argon2");
  assert.equal(await argon2.default.verify(hash, password), true);
  assert.equal(await argon2.default.verify(hash, "wrong password"), false);
});

test("session tokens are hashed and IP throttling keys are peppered", () => {
  assert.equal(hashSessionToken("opaque-session-token"), hashSessionToken("opaque-session-token"));
  assert.notEqual(hashSessionToken("opaque-session-token"), "opaque-session-token");
  assert.equal(hashRateLimitIp("127.0.0.1", pepper), hashRateLimitIp("127.0.0.1", pepper));
  assert.notEqual(hashRateLimitIp("127.0.0.1", pepper), hashRateLimitIp("127.0.0.1", "b".repeat(64)));
});

test("successful login issues a new opaque session and clears failures", async () => {
  const repository = new FakeRepository();
  const passwordHash = await hashPassword("a long secure password");
  repository.account = { id: "account-1", email: "owner@example.test", password_hash: passwordHash };
  repository.failures = 3;
  const service = new AuthService(repository, pepper);

  const result = await service.login({
    email: " OWNER@EXAMPLE.TEST ",
    password: "a long secure password",
    ip: "127.0.0.1",
    userAgent: "test-agent"
  });

  assert.equal(result.email, "owner@example.test");
  assert.equal(result.accountId, "account-1");
  assert.ok(result.token.length >= 40);
  assert.notEqual(repository.storedTokenHash, result.token);
  assert.equal(repository.failures, 0);
  assert.ok(result.expiresAt.getTime() > Date.now());
});

test("invalid credentials return a generic error and increment throttling", async () => {
  const repository = new FakeRepository();
  repository.account = {
    id: "account-1",
    email: "owner@example.test",
    password_hash: await hashPassword("the real password")
  };
  const service = new AuthService(repository, pepper);

  await assert.rejects(
    service.login({ email: "owner@example.test", password: "wrong", ip: "127.0.0.1" }),
    (error: unknown) => error instanceof AuthError && error.statusCode === 401
  );
  assert.equal(repository.failures, 1);
});

test("blocked login is rejected before password verification", async () => {
  const repository = new FakeRepository();
  repository.blockedUntil = new Date(Date.now() + 60_000);
  const service = new AuthService(repository, pepper);

  await assert.rejects(
    service.login({ email: "owner@example.test", password: "anything", ip: "127.0.0.1" }),
    (error: unknown) => error instanceof AuthError && error.statusCode === 429
  );
  assert.equal(repository.failures, 0);
});

test("session validation and logout invalidate the server-side session", async () => {
  const repository = new FakeRepository();
  repository.account = {
    id: "account-1",
    email: "owner@example.test",
    password_hash: await hashPassword("a long secure password")
  };
  const service = new AuthService(repository, pepper);
  const result = await service.login({
    email: "owner@example.test", password: "a long secure password", ip: "127.0.0.1"
  });

  assert.equal((await service.authenticate(result.token))?.account_id, "account-1");
  await service.logout(result.token);
  assert.equal(await service.authenticate(result.token), null);
});

test("session cookies are HttpOnly, SameSite strict and Secure in production", () => {
  const options = sessionCookieOptions(true);
  assert.equal(options.httpOnly, true);
  assert.equal(options.secure, true);
  assert.equal(options.sameSite, "strict");
  assert.equal(options.path, "/");
  assert.ok(options.maxAge > 0);
});

test("malformed session tokens are rejected before database lookup", async () => {
  const repository = new FakeRepository();
  const service = new AuthService(repository, pepper);
  assert.equal(await service.authenticate("short"), null);
  assert.equal(repository.sessionLookups, 0);
});
