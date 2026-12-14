import test from "node:test";
import assert from "node:assert/strict";
import { Pool, type PoolClient } from "pg";
import { GmailCredentialCipher } from "../src/gmail-credential-crypto.js";
import { GmailCredentialRepository } from "../src/gmail-credential-repository.js";

const databaseUrl = process.env.DATABASE_URL;

test("one owner can store, list and remove multiple encrypted Gmail sender credentials", {
  skip: !databaseUrl
}, async () => {
  const pool = new Pool({ connectionString: databaseUrl, max: 1, ssl: { rejectUnauthorized: true } });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const account = await client.query<{ id: string }>("SELECT id FROM app_account ORDER BY created_at, id LIMIT 1");
    const accountId = account.rows[0]?.id;
    if (!accountId) throw new Error("The isolated Neon test database needs an existing owner account.");
    await client.query("SELECT set_config('app.account_id', $1, true)", [accountId]);

    const repository = new GmailCredentialRepository(
      client as unknown as Pool,
      new GmailCredentialCipher("isolated-gmail-credential-test-key-0123456789")
    );
    await repository.save(accountId, "first@gmail.com", "first-app-password");
    await repository.save(accountId, "second@gmail.com", "second-app-password");

    const credentials = await repository.list(accountId);
    assert.deepEqual(credentials.map((item) => item.email), ["first@gmail.com", "second@gmail.com"]);
    assert.deepEqual(credentials.map((item) => item.appPassword), ["first-app-password", "second-app-password"]);

    const status = await repository.getStatus(accountId);
    assert.equal(status.connected, true);
    assert.equal(status.accounts.length, 2);

    await repository.delete(accountId, "first@gmail.com");
    const remaining = await repository.list(accountId);
    assert.deepEqual(remaining.map((item) => item.email), ["second@gmail.com"]);
    assert.equal((await repository.getStatus(accountId)).accounts.length, 1);
  } finally {
    await client.query("ROLLBACK");
    client.release();
    await pool.end();
  }
});
