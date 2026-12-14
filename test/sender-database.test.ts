import test from "node:test";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { PostgresSenderRepository } from "../src/sender-repository.js";

const databaseUrl = process.env.DATABASE_URL;

test("Neon sender configuration and provider verification state persist inside a rollback-only transaction", {
  skip: !databaseUrl
}, async () => {
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 1,
    ssl: { rejectUnauthorized: true }
  });
  const client = await pool.connect();
  const repository = new PostgresSenderRepository(client);

  try {
    await client.query("BEGIN");
    const account = await client.query<{ id: string }>("SELECT id FROM app_account ORDER BY created_at, id LIMIT 1");
    const accountId = account.rows[0]?.id;
    if (!accountId) throw new Error("The isolated Neon test database needs an existing owner account.");
    await client.query("SELECT set_config('app.account_id', $1, true)", [accountId]);
    const saved = await repository.updateConfig({
      companyName: "O-003 test company",
      displayName: "O-003 test sender",
      senderEmail: "sender@example.invalid",
      replyToEmail: "reply@example.invalid",
      sendingDomain: "example.invalid"
    });
    assert.equal(saved.company_name, "O-003 test company");
    assert.equal(saved.display_name, "O-003 test sender");
    assert.equal(saved.sender_email, "sender@example.invalid");
    assert.equal(saved.reply_to_email, "reply@example.invalid");
    assert.equal(saved.sending_domain, "example.invalid");
    assert.equal(saved.verification_status, "not_checked");
    assert.equal(saved.domain_verified, false);
    assert.equal(saved.sender_verified, false);

    const verified = await repository.saveVerification({
      domainVerified: true,
      senderVerified: true,
      senderId: 9001,
      status: "verified",
      error: null
    });
    assert.equal(verified.verification_status, "verified");
    assert.equal(verified.domain_verified, true);
    assert.equal(verified.sender_verified, true);
    assert.equal(verified.brevo_sender_id, 9001);
    assert.ok(verified.verification_checked_at instanceof Date);

    const reread = await repository.getConfig();
    assert.equal(reread.company_name, "O-003 test company");
    assert.equal(reread.sender_email, "sender@example.invalid");
    assert.equal(reread.verification_status, "verified");
  } finally {
    await client.query("ROLLBACK");
    client.release();
    await pool.end();
  }
});
