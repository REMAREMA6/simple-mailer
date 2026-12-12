import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Pool } from "pg";
import { PostgresAuthRepository } from "../src/auth-repository.js";

const databaseUrl = process.env.DATABASE_URL;

test("Neon persists opaque sessions, rejects duplicate token hashes and revokes logout sessions", {
  skip: !databaseUrl
}, async () => {
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 2,
    ssl: { rejectUnauthorized: true }
  });
  const repository = new PostgresAuthRepository(pool);
  const tokenHash = createHash("sha256").update(randomBytes(32)).digest("hex");
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
  let accountId: string | null = null;
  let createdTemporaryAccount = false;

  try {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(81024001)");
      const existing = await client.query("SELECT id, email FROM app_account ORDER BY created_at LIMIT 1");
      if (existing.rows[0]) {
        accountId = existing.rows[0].id as string;
      } else {
        const inserted = await client.query(
          "INSERT INTO app_account(email, password_hash) VALUES ($1, $2) RETURNING id",
          [`o001-session-${randomUUID()}@example.invalid`, "test-only-invalid-password-hash"]
        );
        accountId = inserted.rows[0]?.id as string;
        createdTemporaryAccount = true;
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }

    assert.ok(accountId);
    await repository.createSession(accountId, tokenHash, expiresAt, "o001-database-test");
    const active = await repository.findActiveSession(tokenHash);
    assert.ok(active);
    assert.equal(active.account_id, accountId);

    await assert.rejects(
      repository.createSession(accountId, tokenHash, expiresAt, "duplicate-token-test")
    );

    await repository.touchSession(active.id);
    const touched = await pool.query(
      "SELECT last_seen_at FROM auth_sessions WHERE token_hash = $1",
      [tokenHash]
    );
    assert.ok(touched.rows[0]?.last_seen_at instanceof Date);

    await repository.revokeSession(tokenHash);
    assert.equal(await repository.findActiveSession(tokenHash), null);
  } finally {
    await pool.query("DELETE FROM auth_sessions WHERE token_hash = $1", [tokenHash]);
    if (createdTemporaryAccount && accountId) {
      await pool.query("DELETE FROM app_account WHERE id = $1", [accountId]);
    }
    await pool.end();
  }
});
