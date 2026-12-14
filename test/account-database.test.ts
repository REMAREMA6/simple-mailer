import test from "node:test";
import assert from "node:assert/strict";
import type { Pool, PoolClient } from "pg";
import { AccountContext, AccountScopedDatabase } from "../src/account-database.js";

function fakePool() {
  const statements: Array<{ sql: string; values: unknown[] | undefined }> = [];
  let released = 0;
  const client = {
    async query(sql: string, values?: unknown[]) {
      statements.push({ sql: typeof sql === "string" ? sql : JSON.stringify(sql), values });
      return { rows: [{ ok: true }], rowCount: 1 };
    },
    release() { released += 1; }
  } as unknown as PoolClient;
  const pool = { async connect() { return client; } } as unknown as Pool;
  return { pool, statements, get released() { return released; } };
}

test("tenant queries run inside a transaction with the authenticated account id", async () => {
  const fake = fakePool();
  const context = new AccountContext();
  const database = new AccountScopedDatabase(fake.pool, context);
  const result = await context.run(async () => {
    context.setAccountId("3b697625-d420-44b0-a0d1-f400b5e47aa0");
    return database.query("SELECT * FROM contacts");
  });
  assert.equal(result.rowCount, 1);
  assert.equal(fake.statements[0]?.sql, "BEGIN");
  assert.match(fake.statements[1]?.sql ?? "", /set_config\('app\.account_id'/);
  assert.deepEqual(fake.statements[1]?.values, ["3b697625-d420-44b0-a0d1-f400b5e47aa0"]);
  assert.equal(fake.statements[2]?.sql, "SELECT * FROM contacts");
  assert.equal(fake.statements[3]?.sql, "COMMIT");
  assert.equal(fake.released, 1);
});

test("explicit tenant transactions reuse one scoped connection and release it at commit", async () => {
  const fake = fakePool();
  const context = new AccountContext();
  const database = new AccountScopedDatabase(fake.pool, context);
  await context.run(async () => {
    context.setAccountId("account-2");
    await database.query("BEGIN");
    await database.query("INSERT INTO contacts(email) VALUES ($1)", ["second@example.test"]);
    await database.query("COMMIT");
  });
  assert.deepEqual(fake.statements.map((item) => item.sql), [
    "BEGIN",
    "SELECT set_config('app.account_id', $1, true)",
    "INSERT INTO contacts(email) VALUES ($1)",
    "COMMIT"
  ]);
  assert.equal(fake.released, 1);
});

test("tenant queries fail closed without an authenticated account context", async () => {
  const fake = fakePool();
  const context = new AccountContext();
  const database = new AccountScopedDatabase(fake.pool, context);
  await assert.rejects(database.query("SELECT 1"), /authenticated account context is required/);
  assert.equal(fake.statements.length, 0);
});
