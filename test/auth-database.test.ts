import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { PostgresAuthRepository } from "../src/auth-repository.js";

const databaseUrl = process.env.DATABASE_TEST_URL;

test("PostgreSQL throttles repeated failures across source IPs and clears on successful login", {
  skip: !databaseUrl
}, async () => {
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 1,
    ssl: { rejectUnauthorized: true }
  });
  const repository = new PostgresAuthRepository(pool);
  const email = `o001-throttle-${randomUUID()}@example.invalid`;
  const firstIpHash = randomUUID().replaceAll("-", "").padEnd(64, "a").slice(0, 64);
  const otherIpHash = randomUUID().replaceAll("-", "").padEnd(64, "b").slice(0, 64);

  try {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await repository.recordFailure(email, firstIpHash);
    }

    const sameIp = await repository.getThrottle(email, firstIpHash);
    const otherIp = await repository.getThrottle(email, otherIpHash);
    assert.ok(sameIp.blockedUntil instanceof Date);
    assert.ok(sameIp.blockedUntil.getTime() > Date.now());
    assert.ok(otherIp.blockedUntil instanceof Date);
    assert.ok(otherIp.blockedUntil.getTime() > Date.now());

    await repository.clearFailures(email, firstIpHash);
    const cleared = await repository.getThrottle(email, otherIpHash);
    assert.equal(cleared.blockedUntil, null);
  } finally {
    await pool.query("DELETE FROM auth_login_attempts WHERE email_normalized = $1", [email]);
    await pool.end();
  }
});
