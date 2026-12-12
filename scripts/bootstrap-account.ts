import { timingSafeEqual } from "node:crypto";
import { Pool } from "pg";
import { hashPassword, normalizeEmail } from "../src/auth.js";

function matchesSecret(supplied: string, expected: string): boolean {
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  const expectedToken = process.env.ACCOUNT_BOOTSTRAP_TOKEN;
  const suppliedToken = process.env.BOOTSTRAP_TOKEN;
  const email = process.env.ACCOUNT_EMAIL;
  const password = process.env.ACCOUNT_PASSWORD;

  if (!databaseUrl || !expectedToken || expectedToken.length < 32) {
    throw new Error("DATABASE_URL and a strong ACCOUNT_BOOTSTRAP_TOKEN must be configured.");
  }
  if (!suppliedToken || !matchesSecret(suppliedToken, expectedToken)) {
    throw new Error("Bootstrap authorization failed.");
  }
  if (!email || !/^\S+@\S+\.\S+$/.test(email) || email.length > 320) {
    throw new Error("ACCOUNT_EMAIL must be a valid email address.");
  }
  if (!password || password.length < 14 || password.length > 1024) {
    throw new Error("ACCOUNT_PASSWORD must contain at least 14 characters.");
  }

  const pool = new Pool({ connectionString: databaseUrl, max: 1, ssl: { rejectUnauthorized: true } });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(81024001)");
    const existing = await client.query("SELECT count(*)::int AS count FROM app_account");
    if ((existing.rows[0]?.count ?? 0) !== 0) {
      throw new Error("Bootstrap is disabled because the account already exists.");
    }

    const passwordHash = await hashPassword(password);
    const normalizedEmail = normalizeEmail(email);
    await client.query(
      "INSERT INTO app_account(email, password_hash, password_changed_at) VALUES ($1, $2, now())",
      [normalizedEmail, passwordHash]
    );
    await client.query(
      "INSERT INTO audit_events(actor_type, event_type, entity_type, entity_id, details) VALUES ('system', 'account_bootstrapped', 'account', (SELECT id::text FROM app_account LIMIT 1), '{}'::jsonb)"
    );
    await client.query("COMMIT");
    process.stdout.write("Single account bootstrapped successfully. Remove ACCOUNT_BOOTSTRAP_TOKEN from the deployment environment now.\n");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  process.stderr.write(`Account bootstrap failed: ${error instanceof Error ? error.message : "unknown error"}\n`);
  process.exit(1);
});
