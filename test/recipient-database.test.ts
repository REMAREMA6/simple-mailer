import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { PostgresRecipientRepository } from "../src/recipient-repository.js";

const databaseUrl = process.env.DATABASE_TEST_URL;

test("Neon preserves contact records, duplicate group occurrences, derived groups and suppression history", {
  skip: !databaseUrl
}, async () => {
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 1,
    ssl: { rejectUnauthorized: true }
  });
  const client = await pool.connect();
  const repository = new PostgresRecipientRepository(client);
  const suffix = randomUUID();

  try {
    await client.query("BEGIN");
    const first = await repository.createContact({
      email: `first-${suffix}@example.invalid`,
      displayName: "First Contact",
      notes: "Created by rollback-only acceptance test"
    });
    const second = await repository.createContact({
      email: `second-${suffix}@example.invalid`,
      displayName: "Second Contact",
      notes: null
    });

    await client.query(
      "INSERT INTO suppression_entries(email, reason, source) VALUES ($1, 'manual', 'o004-test')",
      [second.email]
    );
    const suppressed = await repository.getContact(second.id);
    assert.equal(suppressed?.suppressed, true);
    assert.equal(suppressed?.suppression_reason, "manual");

    const imported = await repository.importGroup("O-004 duplicate import", [
      { email: first.email, name: "First Contact" },
      { email: first.email, name: "Repeated First" },
      { email: second.email, name: "Second Contact" }
    ], "CSV import acceptance probe");
    assert.equal(imported.source_kind, "csv_import");
    assert.equal(imported.member_count, 3);
    assert.equal(imported.members[0]?.contact_id, imported.members[1]?.contact_id);
    assert.notEqual(imported.members[0]?.occurrence_id, imported.members[1]?.occurrence_id);
    assert.equal(imported.members[1]?.position, 1);
    assert.equal(imported.members[2]?.suppressed, true);

    const derived = await repository.createDerivedGroup(
      "O-004 derived group",
      "Combines a source group and a selected contact",
      [imported.id],
      [first.id]
    );
    assert.equal(derived.source_kind, "derived");
    assert.equal(derived.member_count, 4);
    assert.equal(derived.members[0]?.contact_id, imported.members[0]?.contact_id);
    assert.equal(derived.members[3]?.contact_id, first.id);
    assert.equal((await repository.getGroup(imported.id))?.member_count, 3);

    const manual = await repository.createGroupFromContacts(
      "O-004 selected contacts",
      null,
      [first.id, first.id, second.id]
    );
    assert.equal(manual.source_kind, "manual");
    assert.equal(manual.member_count, 3);
    assert.equal(manual.members[0]?.contact_id, manual.members[1]?.contact_id);

    const updated = await repository.updateContact(first.id, {
      email: first.email,
      displayName: "Updated First",
      notes: "Updated notes"
    });
    assert.equal(updated?.display_name, "Updated First");
    assert.equal((await repository.listContacts("updated first")).length, 1);

    assert.equal(await repository.deleteContact(second.id), true);
    assert.equal(await repository.getContact(second.id), null);
    assert.equal((await repository.getGroup(imported.id))?.member_count, 2);
    assert.equal((await repository.getGroup(derived.id))?.member_count, 3);
    assert.equal((await repository.getGroup(manual.id))?.member_count, 2);

    const suppressionStillExists = await client.query(
      "SELECT id FROM suppression_entries WHERE email_normalized = lower($1) AND removed_at IS NULL",
      [second.email]
    );
    assert.equal(suppressionStillExists.rowCount, 1);
  } finally {
    await client.query("ROLLBACK");
    client.release();
    await pool.end();
  }
});
