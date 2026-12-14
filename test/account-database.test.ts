import test from "node:test";
import assert from "node:assert/strict";
import { AccountContext, AccountScopedDatabase } from "../src/account-database.js";

function fakePool() {
  const calls: Array<{ sql: string; values?: unknown[] }> = [];
  let releases = 0;
  const client = {
    async query(sql: string, values?: unknown[]) {
      calls.push({ sql: typeof sql === "string" ? sql : JSON.stringify(sql), ...(values ? { values } : {}) });
      return { rows: [], rowCount: 0, command: "SELECT", oid: 0, fields: [] };
    },
    release() { releases += 1; }
  };
  const pool = { async connect() { return client; } };
  return { pool, calls, get releases() { return releases; } };
}

test("tenant queries set a transaction-local account id and release the client", async () => {
  const fake = fakePool();
  const context = new AccountContext();
  const database = new AccountScopedDatabase(fake.pool as never, context);
  await assert.rejects(() => database.query("SELECT 1"), /authenticated account context/);

  await context.run(async () => {
    context.setAccountId("account-one");
    await database.query("SELECT * FROM sender_config");
  });

  assert.deepEqual(fake.calls.map((call) => call.sql), [
    "BEGIN",
    "SELECT set_config('app.account_id', $1, true)",
    "SELECT * FROM sender_config",
    "COMMIT"
  ]);
  assert.deepEqual(fake.calls[1]?.values, ["account-one"]);
  assert.equal(fake.releases, 1);
});

test("tenant transactions retain one connection until commit", async () => {
  const fake = fakePool();
  const context = new AccountContext();
  const database = new AccountScopedDatabase(fake.pool as never, context);
  await context.run(async () => {
    context.setAccountId("account-two");
    await database.query("BEGIN");
    await database.query("INSERT INTO contacts(email) VALUES ($1)", ["client@example.test"]);
    await database.query("COMMIT");
  });
  assert.deepEqual(fake.calls.map((call) => call.sql), [
    "BEGIN",
    "SELECT set_config('app.account_id', $1, true)",
    "INSERT INTO contacts(email) VALUES ($1)",
    "COMMIT"
  ]);
  assert.equal(fake.releases, 1);
});

test("concurrent account contexts do not leak identity", async () => {
  const context = new AccountContext();
  const seen: string[] = [];
  await Promise.all(["account-a", "account-b"].map((id) => context.run(async () => {
    context.setAccountId(id);
    await new Promise((resolve) => setImmediate(resolve));
    seen.push(context.current()?.accountId ?? "");
  })));
  assert.deepEqual(seen.sort(), ["account-a", "account-b"]);
});
