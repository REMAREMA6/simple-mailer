import test from "node:test";
import assert from "node:assert/strict";
import type { Pool, PoolClient } from "pg";
import { InvitationError, InvitationService } from "../src/invitation-service.js";

type InvitationRow = {
  id: string;
  email_normalized: string;
  token_hash: string;
  expires_at: Date;
  consumed_at: Date | null;
  revoked_at: Date | null;
};

function fakePool() {
  const invitations: InvitationRow[] = [];
  let account: { email: string; passwordHash: string } | null = null;
  let nextId = 1;

  const query = async (sql: string, params: unknown[] = []) => {
    if (sql.includes("SELECT count(*)::int AS count FROM app_account")) {
      return { rows: [{ count: account ? 1 : 0 }], rowCount: 1 };
    }
    if (sql.includes("UPDATE account_signup_invitations") && sql.includes("SET revoked_at = now()")) {
      for (const row of invitations) {
        if (row.email_normalized === params[0] && !row.consumed_at && !row.revoked_at) row.revoked_at = new Date();
      }
      return { rows: [], rowCount: 1 };
    }
    if (sql.includes("INSERT INTO account_signup_invitations")) {
      const row: InvitationRow = {
        id: String(nextId++),
        email_normalized: String(params[0]).trim().toLowerCase(),
        token_hash: String(params[1]),
        expires_at: params[3] as Date,
        consumed_at: null,
        revoked_at: null
      };
      invitations.push(row);
      return { rows: [{ id: row.id }], rowCount: 1 };
    }
    if (sql.includes("SELECT id, email_normalized, expires_at, consumed_at, revoked_at")) {
      const row = invitations.find((item) => item.token_hash === params[0]);
      return { rows: row ? [row] : [], rowCount: row ? 1 : 0 };
    }
    if (sql.includes("INSERT INTO app_account")) {
      account = { email: String(params[0]), passwordHash: String(params[1]) };
      return { rows: [{ id: "account-1" }], rowCount: 1 };
    }
    if (sql.includes("UPDATE account_signup_invitations SET consumed_at = now()")) {
      const row = invitations.find((item) => item.id === params[0]);
      if (row) row.consumed_at = new Date();
      return { rows: [], rowCount: row ? 1 : 0 };
    }
    return { rows: [], rowCount: 1 };
  };

  const client = {
    query,
    release() {}
  } as unknown as PoolClient;
  const pool = {
    connect: async () => client,
    query
  } as unknown as Pool;

  return {
    pool,
    invitations,
    get account() { return account; }
  };
}

test("invitation stores only a token hash and can be redeemed once", async () => {
  const db = fakePool();
  const service = new InvitationService(db.pool);
  const created = await service.create("Test.Client@example.test", "REMAREMA", 24);

  assert.match(created.token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(created.email, "test.client@example.test");
  assert.equal(db.invitations.length, 1);
  assert.notEqual(db.invitations[0]?.token_hash, created.token);
  assert.equal(db.invitations[0]?.token_hash.length, 64);

  await service.redeem(created.token, "TEST.CLIENT@example.test", "a-strong-test-password");
  assert.equal(db.account?.email, "test.client@example.test");
  assert.match(db.account?.passwordHash ?? "", /^\$argon2id\$/);
  assert.ok(db.invitations[0]?.consumed_at);

  await assert.rejects(
    service.redeem(created.token, "test.client@example.test", "a-strong-test-password"),
    (error: unknown) => error instanceof InvitationError && error.code === "used"
  );
});

test("email mismatch does not consume the invitation", async () => {
  const db = fakePool();
  const service = new InvitationService(db.pool);
  const created = await service.create("client@example.test", "REMAREMA");

  await assert.rejects(
    service.redeem(created.token, "someone-else@example.test", "a-strong-test-password"),
    (error: unknown) => error instanceof InvitationError && error.code === "email_mismatch"
  );
  assert.equal(db.invitations[0]?.consumed_at, null);
  assert.equal(db.account, null);
});

test("expired invitation is rejected without creating an account", async () => {
  const db = fakePool();
  const service = new InvitationService(db.pool);
  const created = await service.create("client@example.test", "REMAREMA");
  const row = db.invitations[0];
  assert.ok(row);
  row.expires_at = new Date(Date.now() - 1000);

  await assert.rejects(
    service.redeem(created.token, "client@example.test", "a-strong-test-password"),
    (error: unknown) => error instanceof InvitationError && error.code === "expired"
  );
  assert.equal(row.consumed_at, null);
  assert.equal(db.account, null);
});

test("invitation creation is blocked after the client account exists", async () => {
  const db = fakePool();
  const service = new InvitationService(db.pool);
  const created = await service.create("client@example.test", "REMAREMA");
  await service.redeem(created.token, "client@example.test", "a-strong-test-password");

  await assert.rejects(
    service.create("another@example.test", "REMAREMA"),
    (error: unknown) => error instanceof InvitationError && error.code === "account_exists"
  );
});
