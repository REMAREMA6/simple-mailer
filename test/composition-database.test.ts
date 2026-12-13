import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { PostgresCompositionRepository } from "../src/composition-repository.js";
import { PostgresRecipientRepository } from "../src/recipient-repository.js";

const databaseUrl = process.env.DATABASE_URL;

test("Neon persists individual/bulk drafts, per-send Reply-To and independent templates", {
  skip: !databaseUrl
}, async () => {
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 1,
    ssl: { rejectUnauthorized: true }
  });
  const client = await pool.connect();
  const repository = new PostgresCompositionRepository(client);
  const suffix = randomUUID();
  const before = await client.query<{ count: string }>("SELECT count(*)::text AS count FROM send_operations");

  try {
    await client.query("BEGIN");
    const individual = await repository.createDraft({
      mode: "individual",
      subject: "Individual draft",
      bodyText: "Plain text only",
      recipientEmail: "person@example.invalid",
      recipientGroupIds: [],
      replyToEmail: "reply@example.invalid"
    });
    assert.equal(individual.composition_mode, "individual");
    assert.equal(individual.recipient_email, "person@example.invalid");
    assert.equal(individual.reply_to_email, "reply@example.invalid");
    assert.deepEqual(individual.recipient_group_ids, []);

    const groupIds = [randomUUID(), randomUUID()];
    const bulk = await repository.createDraft({
      mode: "bulk",
      subject: "Bulk draft",
      bodyText: "Shared plain-text body",
      recipientEmail: null,
      recipientGroupIds: groupIds,
      replyToEmail: "team@example.invalid"
    });
    assert.equal(bulk.composition_mode, "bulk");
    assert.equal(bulk.recipient_email, null);
    assert.deepEqual(bulk.recipient_group_ids, groupIds);
    assert.equal((await repository.getDraft(bulk.id))?.reply_to_email, "team@example.invalid");

    const updated = await repository.updateDraft(bulk.id, {
      mode: "bulk",
      subject: "Updated bulk draft",
      bodyText: "Updated body",
      recipientEmail: null,
      recipientGroupIds: [groupIds[1]!],
      replyToEmail: "updated@example.invalid"
    });
    assert.equal(updated?.subject, "Updated bulk draft");
    assert.deepEqual(updated?.recipient_group_ids, [groupIds[1]]);
    assert.equal((await repository.listDrafts()).length, 2);
    assert.equal(await repository.deleteDraft(individual.id), true);

    const templateName = `O005 template ${suffix}`;
    const template = await repository.createTemplate({
      name: templateName,
      subject: "Reusable subject",
      bodyText: "Reusable body"
    });
    assert.equal((await repository.getTemplate(template.id))?.body_text, "Reusable body");

    await client.query("SAVEPOINT duplicate_template_attempt");
    let duplicateRejected = false;
    try {
      await repository.createTemplate({
        name: templateName.toUpperCase(),
        subject: "Duplicate",
        bodyText: "Duplicate body"
      });
    } catch (error) {
      duplicateRejected = typeof error === "object" && error !== null
        && "code" in error && (error as { code: unknown }).code === "23505";
    }
    assert.equal(duplicateRejected, true);
    await client.query("ROLLBACK TO SAVEPOINT duplicate_template_attempt");
    await client.query("RELEASE SAVEPOINT duplicate_template_attempt");

    const updatedTemplate = await repository.updateTemplate(template.id, {
      name: templateName + " revised",
      subject: "Revised subject",
      bodyText: "Revised body"
    });
    assert.equal(updatedTemplate?.subject, "Revised subject");
    assert.equal((await repository.listTemplates()).length, 1);
    assert.equal(await repository.deleteTemplate(template.id), true);

    const after = await client.query<{ count: string }>("SELECT count(*)::text AS count FROM send_operations");
    assert.equal(after.rows[0]?.count, before.rows[0]?.count);
  } finally {
    await client.query("ROLLBACK");
    client.release();
    await pool.end();
  }
});

test("Neon composition context returns ordered group occurrences and suppression exclusions", {
  skip: !databaseUrl
}, async () => {
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 1,
    ssl: { rejectUnauthorized: true }
  });
  const client = await pool.connect();
  const composition = new PostgresCompositionRepository(client);
  const recipients = new PostgresRecipientRepository(client);
  const suffix = randomUUID();

  try {
    await client.query("BEGIN");
    const first = await recipients.createContact({
      email: `first-${suffix}@example.invalid`,
      displayName: "First",
      notes: null
    });
    const second = await recipients.createContact({
      email: `second-${suffix}@example.invalid`,
      displayName: "Second",
      notes: null
    });
    await client.query(
      "INSERT INTO suppression_entries(email, reason, source) VALUES ($1, 'unsubscribe', 'o005-test')",
      [second.email]
    );
    const group = await recipients.createGroupFromContacts(
      "O-005 preview group",
      null,
      [first.id, first.id, second.id]
    );

    const groups = await composition.getGroups([group.id]);
    const listedGroups = await composition.listGroupsForComposer();
    const rows = await composition.getGroupRecipients([group.id]);
    const suppression = await composition.getSuppressionReason(second.email);
    const sender = await composition.getSenderSnapshot();

    assert.equal(groups.length, 1);
    assert.ok(listedGroups.some((item) => item.id === group.id));
    assert.equal(rows.length, 3);
    assert.equal(rows[0]?.email, first.email);
    assert.equal(rows[1]?.email, first.email);
    assert.notEqual(rows[0]?.occurrence_key, rows[1]?.occurrence_key);
    assert.equal(rows[2]?.suppressed, true);
    assert.equal(rows[2]?.suppression_reason, "unsubscribe");
    assert.equal(suppression, "unsubscribe");
    assert.equal(typeof sender.verification_status, "string");
  } finally {
    await client.query("ROLLBACK");
    client.release();
    await pool.end();
  }
});
