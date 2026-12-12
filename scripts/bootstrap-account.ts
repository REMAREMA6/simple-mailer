import { timingSafeEqual } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";
import { hashPassword, normalizeEmail } from "../src/auth.js";

export interface BootstrapClient {
  query(sql: string, values?: any[]): Promise<{ rows: any[] }>;
}

function matchesSecret(supplied: string, expected: string): boolean {
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function provisionSingleAccount(
  client: BootstrapClient,
  emailInput: string,
  password: string
): Promise<void> {
  const email = normalizeEmail(emailInput);
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 320) {
    throw new Error("A valid account email address is required.");
  }
  if (password.length < 14 || password.length > 1024) {
    throw new Error("The initial password must contain at least 14 characters.");
  }

  await client.query("BEGIN");
  try {
    await client.query("SELECT pg_advisory_xact_lock(81024001)");
    const existing = await client.query("SELECT count(*)::int AS count FROM app_account");
    if ((existing.rows[0]?.count ?? 0) !== 0) {
      throw new Error("Bootstrap is disabled because the account already exists.");
    }

    const passwordHash = await hashPassword(password);
    await client.query(
      "INSERT INTO app_account(email, password_hash, password_changed_at) VALUES ($1, $2, now())",
      [email, passwordHash]
    );
    await client.query(
      "INSERT INTO audit_events(actor_type, event_type, entity_type, entity_id, details) VALUES ('system', 'account_bootstrapped', 'account', (SELECT id::text FROM app_account LIMIT 1), '{}'::jsonb)"
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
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
  if (!email || !password) {
    throw new Error("ACCOUNT_EMAIL and ACCOUNT_PASSWORD are required.");
  }

  const pool = new Pool({ connectionString: databaseUrl, max: 1, ssl: { rejectUnauthorized: true } });
  const client = await pool.connect();
  try {
    await provisionSingleAccount(client, email, password);
    process.stdout.write("Single account bootstrapped successfully. Remove ACCOUNT_BOOTSTRAP_TOKEN from the deployment environment now.\\n");
  } finally {
    client.release();
    await pool.end();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(`Account bootstrap failed: ${error instanceof Error ? error.message : "unknown error"}\\n`);
    process.exit(1);
  });
}
