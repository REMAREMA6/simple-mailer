import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Pool } from "pg";
import { PostgresAuthRepository } from "../src/auth-repository.js";

const databaseUrl = process.env.DATABASE_TEST_URL;

test("Neon persists opaque sessions, rejects duplicate token hashes and revokes logout sessions", {
  skip: !databaseUrl
}, async () => {
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 1,
    ssl: { rejectUnauthorized: true }
  });
  const client = await pool.connect();
  const repository = new PostgresAuthRepository(client);
  const tokenHash = createHash("sha256").update(randomBytes(32)).digest("hex");
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(81024001)");
    const existing = await client.query("SELECT id FROM app_account ORDER BY created_at LIMIT 1");
    let accountId: string;
    if (existing.rows[0]) {
      accountId = existing.rows[0].id as string;
    } else {
      const inserted = await client.query(
        "INSERT INTO app_account(email, password_hash) VALUES ($1, $2) RETURNING id",
        [`o001-session-${randomUUID()}@example.invalid`, "test-only-invalid-password-hash"]
      );
      accountId = inserted.rows[0]?.id as string;
    }

    await repository.createSession(accountId, tokenHash, expiresAt, "o001-database-test");
    const active = await repository.findActiveSession(tokenHash);
    assert.ok(active);
    assert.equal(active.account_id, accountId);

    await client.query("SAVEPOINT duplicate_session_attempt");
    await assert.rejects(
      repository.createSession(accountId, tokenHash, expiresAt, "duplicate-token-test")
    );
    await client.query("ROLLBACK TO SAVEPOINT duplicate_session_attempt");
    await client.query("RELEASE SAVEPOINT duplicate_session_attempt");

    await repository.touchSession(active.id);
    const touched = await client.query(
      "SELECT last_seen_at FROM auth_sessions WHERE token_hash = $1",
      [tokenHash]
    );
    assert.ok(touched.rows[0]?.last_seen_at instanceof Date);

    await repository.revokeSession(tokenHash);
    assert.equal(await repository.findActiveSession(tokenHash), null);
  } finally {
    // Every test mutation, including a temporary singleton account, is rolled back.
    await client.query("ROLLBACK");
    client.release();
    await pool.end();
  }
});
