import test from "node:test";
import assert from "node:assert/strict";
import type { Pool, PoolClient } from "pg";
import { InvitationError, InvitationService } from "../src/invitation-service.js";
import { BrevoCredentialCipher } from "../src/brevo-credential-crypto.js";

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
  const accounts: Array<{ id: string; email: string; passwordHash: string; displayName: string }> = [];
  const credentials: Array<{ accountId: string; encryptedApiKey: string; iv: string; authTag: string; keyVersion: number }> = [];
  let nextId = 1;

  const query = async (sql: string, params: unknown[] = []) => {
    if (sql.includes("SELECT id FROM app_account WHERE email_normalized = $1")) {
      const found = accounts.find((item) => item.email.trim().toLowerCase() === String(params[0]).trim().toLowerCase());
      return { rows: found ? [{ id: found.id }] : [], rowCount: found ? 1 : 0 };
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
      const account = {
        id: "account-" + (accounts.length + 1),
        email: String(params[0]),
        passwordHash: String(params[1]),
        displayName: String(params[2])
      };
      accounts.push(account);
      return { rows: [{ id: account.id }], rowCount: 1 };
    }
    if (sql.includes("INSERT INTO account_brevo_credentials")) {
      credentials.push({ accountId: String(params[0]), encryptedApiKey: String(params[1]), iv: String(params[2]), authTag: String(params[3]), keyVersion: Number(params[4]) });
      return { rows: [], rowCount: 1 };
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
    credentials,
    get accounts() { return accounts; }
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

  await service.redeem(created.token, "TEST.CLIENT@example.test", "a-strong-test-password", "Test Client");
  assert.equal(db.accounts[0]?.email, "test.client@example.test");
  assert.match(db.accounts[0]?.passwordHash ?? "", /^\$argon2id\$/);
  assert.ok(db.invitations[0]?.consumed_at);

  await assert.rejects(
    service.redeem(created.token, "test.client@example.test", "a-strong-test-password", "Test Client"),
    (error: unknown) => error instanceof InvitationError && error.code === "used"
  );
});

test("email mismatch does not consume the invitation", async () => {
  const db = fakePool();
  const service = new InvitationService(db.pool);
  const created = await service.create("client@example.test", "REMAREMA");

  await assert.rejects(
    service.redeem(created.token, "someone-else@example.test", "a-strong-test-password", "Someone Else"),
    (error: unknown) => error instanceof InvitationError && error.code === "email_mismatch"
  );
  assert.equal(db.invitations[0]?.consumed_at, null);
  assert.equal(db.accounts.length, 0);
});

test("expired invitation is rejected without creating an account", async () => {
  const db = fakePool();
  const service = new InvitationService(db.pool);
  const created = await service.create("client@example.test", "REMAREMA");
  const row = db.invitations[0];
  assert.ok(row);
  row.expires_at = new Date(Date.now() - 1000);

  await assert.rejects(
    service.redeem(created.token, "client@example.test", "a-strong-test-password", "Client Name"),
    (error: unknown) => error instanceof InvitationError && error.code === "expired"
  );
  assert.equal(row.consumed_at, null);
  assert.equal(db.accounts.length, 0);
});

test("multiple invited clients can create separate Simple Mailer accounts", async () => {
  const db = fakePool();
  const service = new InvitationService(db.pool);
  const created = await service.create("client@example.test", "REMAREMA");
  await service.redeem(created.token, "client@example.test", "a-strong-test-password", "Client Name");
  const second = await service.create("another@example.test", "REMAREMA");
  await service.redeem(second.token, "another@example.test", "a-strong-test-password", "Another Client");
  assert.equal(db.accounts.length, 2);
  assert.deepEqual(db.accounts.map((account) => account.email), ["client@example.test", "another@example.test"]);
});


test("signup stores each user's Brevo key as ciphertext, never as plaintext", async () => {
  const db = fakePool();
  const cipher = new BrevoCredentialCipher("signup-test-encryption-key-that-is-long-enough-for-aes");
  const service = new InvitationService(db.pool, cipher);
  const created = await service.create("client@example.test", "REMAREMA");
  const apiKey = "mock-client-brevo-api-key-not-real";
  await service.redeem(created.token, "client@example.test", "a-strong-test-password", "Client Name", apiKey);

  assert.equal(db.credentials.length, 1);
  const stored = db.credentials[0]!;
  assert.equal(stored.accountId, db.accounts[0]?.id);
  assert.notEqual(stored.encryptedApiKey, apiKey);
  assert.equal(cipher.decrypt({
    encryptedApiKey: stored.encryptedApiKey,
    iv: stored.iv,
    authTag: stored.authTag,
    keyVersion: stored.keyVersion as 1
  }), apiKey);
  assert.equal(JSON.stringify(stored).includes(apiKey), false);
});
