import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeRecipientAddress,
  previewRecipientCsv,
  selectRecipientRows,
  RecipientCsvError
} from "../src/recipients.js";
import {
  RecipientError,
  RecipientService
} from "../src/recipient-service.js";
import type {
  ContactRecord, GroupDetails, GroupRecord, RecipientRepository
} from "../src/recipient-repository.js";

test("normalizes common address wrappers and case without changing the address meaning", () => {
  assert.equal(normalizeRecipientAddress("  Jamie Doe <JAMIE@example.com> "), "jamie@example.com");
  assert.equal(normalizeRecipientAddress("<Mailto:Support@example.com>"), "mailto:support@example.com");
  assert.equal(normalizeRecipientAddress("mailto:HELLO@example.com"), "hello@example.com");
});

test("CSV preview handles quoted commas, escaped quotes, CRLF and physical row numbers", () => {
  const preview = previewRecipientCsv(
    'Email,Name\r\n"Jamie Doe <JAMIE@example.com>","Jamie, Doe"\r\n' +
    'jamie@example.com,Again\r\ninvalid,Nope\r\nnext@example.net,"N""ame"\r\n'
  );
  assert.equal(preview.totalRows, 4);
  assert.equal(preview.validCount, 2);
  assert.equal(preview.duplicateCount, 1);
  assert.equal(preview.invalidCount, 1);
  assert.equal(preview.rows[0]?.rowNumber, 2);
  assert.equal(preview.rows[0]?.email, "jamie@example.com");
  assert.equal(preview.rows[0]?.name, "Jamie, Doe");
  assert.equal(preview.rows[1]?.status, "duplicate");
  assert.equal(preview.rows[1]?.duplicateOfRow, 2);
  assert.equal(preview.rows[3]?.name, 'N"ame');
});

test("duplicate decisions preserve every occurrence or retain only the first", () => {
  const preview = previewRecipientCsv(
    "Email,Name\nfirst@example.com,First\nFIRST@example.com,Second\nsecond@example.com,Third\n"
  );
  assert.equal(preview.eligibleIfAllowed, 3);
  assert.equal(preview.eligibleIfRejected, 2);
  assert.deepEqual(selectRecipientRows(preview, "allow").map((row) => row.email), [
    "first@example.com", "first@example.com", "second@example.com"
  ]);
  assert.deepEqual(selectRecipientRows(preview, "reject").map((row) => row.email), [
    "first@example.com", "second@example.com"
  ]);
});

test("invalid addresses and overlong names are excluded and explained", () => {
  const preview = previewRecipientCsv(
    "Email,Name\nnot-an-email,Bad\nvalid@example.com," + "x".repeat(121) + "\n,Empty\n"
  );
  assert.equal(preview.invalidCount, 3);
  assert.ok(preview.rows.every((row) => row.status === "invalid" && row.email === null));
  assert.match(preview.rows[1]?.reason ?? "", /120 characters/);
});

test("CSV requires exactly one Email column and rejects malformed quoted fields", () => {
  assert.throws(
    () => previewRecipientCsv("Name,Address\nJamie,jamie@example.com"),
    (error: unknown) => error instanceof RecipientCsvError && /Email column/.test(error.message)
  );
  assert.throws(
    () => previewRecipientCsv('Email,Name\n"unfinished,Jamie'),
    (error: unknown) => error instanceof RecipientCsvError && /Unclosed quoted/.test(error.message)
  );
});

class FakeRecipientRepository implements RecipientRepository {
  contacts: ContactRecord[] = [];
  groups: GroupDetails[] = [];
  lastImportRows: Array<{ email: string; name: string }> = [];

  async listContacts() { return this.contacts; }
  async getContact(id: string) { return this.contacts.find((contact) => contact.id === id) ?? null; }
  async createContact(input: { email: string; displayName: string | null; notes: string | null }) {
    if (this.contacts.some((contact) => contact.email === input.email)) {
      const error = Object.assign(new Error("duplicate"), { code: "23505" });
      throw error;
    }
    const contact: ContactRecord = {
      id: "11111111-1111-4111-8111-111111111111",
      email: input.email,
      display_name: input.displayName,
      notes: input.notes,
      created_at: new Date(),
      updated_at: new Date(),
      suppressed: false,
      suppression_reason: null
    };
    this.contacts.push(contact);
    return contact;
  }
  async updateContact(id: string, input: { email: string; displayName: string | null; notes: string | null }) {
    const index = this.contacts.findIndex((contact) => contact.id === id);
    if (index < 0) return null;
    this.contacts[index] = { ...this.contacts[index]!, email: input.email, display_name: input.displayName, notes: input.notes };
    return this.contacts[index]!;
  }
  async deleteContact(id: string) {
    const before = this.contacts.length;
    this.contacts = this.contacts.filter((contact) => contact.id !== id);
    return before !== this.contacts.length;
  }
  async listGroups(): Promise<GroupRecord[]> { return this.groups; }
  async getGroup(id: string) { return this.groups.find((group) => group.id === id) ?? null; }
  async importGroup(name: string, rows: Array<{ email: string; name: string }>, description: string | null) {
    this.lastImportRows = rows;
    const group: GroupDetails = {
      id: "22222222-2222-4222-8222-222222222222",
      name,
      description,
      source_kind: "csv_import",
      created_at: new Date(),
      updated_at: new Date(),
      member_count: rows.length,
      members: []
    };
    this.groups.push(group);
    return group;
  }
  async createGroupFromContacts(name: string, description: string | null, contactIds: string[]) {
    const group: GroupDetails = {
      id: "33333333-3333-4333-8333-333333333333",
      name,
      description,
      source_kind: "manual",
      created_at: new Date(),
      updated_at: new Date(),
      member_count: contactIds.length,
      members: []
    };
    this.groups.push(group);
    return group;
  }
  async createDerivedGroup(name: string, description: string | null, sourceGroupIds: string[], contactIds: string[]) {
    const group: GroupDetails = {
      id: "44444444-4444-4444-8444-444444444444",
      name,
      description,
      source_kind: "derived",
      created_at: new Date(),
      updated_at: new Date(),
      member_count: sourceGroupIds.length + contactIds.length,
      members: []
    };
    this.groups.push(group);
    return group;
  }
}

test("CSV import requires an explicit duplicate decision and persists selected occurrences", async () => {
  const repository = new FakeRecipientRepository();
  const service = new RecipientService(repository);
  const csvText = "Email,Name\nfirst@example.com,First\nFIRST@example.com,Duplicate\ninvalid,Bad\n";

  await assert.rejects(
    service.importCsv({ groupName: "Audience", csvText }),
    (error: unknown) => error instanceof RecipientError && error.statusCode === 400
  );
  assert.equal(repository.groups.length, 0);

  const allowed = await service.importCsv({ groupName: "Audience", csvText, duplicatePolicy: "allow" });
  assert.equal(allowed.importedOccurrences, 2);
  assert.deepEqual(repository.lastImportRows.map((row) => row.email), ["first@example.com", "first@example.com"]);

  const rejected = await service.importCsv({ groupName: "Audience 2", csvText, duplicatePolicy: "reject" });
  assert.equal(rejected.importedOccurrences, 1);
  assert.deepEqual(repository.lastImportRows.map((row) => row.email), ["first@example.com"]);
});

test("manual contacts normalize email and reject invalid addresses", async () => {
  const repository = new FakeRecipientRepository();
  const service = new RecipientService(repository);
  const contact = await service.createContact({
    email: "Jamie Doe <JAMIE@example.com>",
    displayName: " Jamie Doe ",
    notes: "  customer  "
  });
  assert.equal(contact.email, "jamie@example.com");
  assert.equal(contact.display_name, "Jamie Doe");
  assert.equal(contact.notes, "customer");
  await assert.rejects(
    service.createContact({ email: "not-an-email" }),
    (error: unknown) => error instanceof RecipientError && error.statusCode === 400
  );
});

test("group creation requires selected contacts and validates identifiers", async () => {
  const service = new RecipientService(new FakeRecipientRepository());
  await assert.rejects(
    service.createGroup({ name: "Empty", contactIds: [] }),
    (error: unknown) => error instanceof RecipientError && error.statusCode === 400
  );
  await assert.rejects(
    service.createDerivedGroup({
      name: "Bad source",
      sourceGroupIds: ["not-a-uuid"],
      contactIds: []
    }),
    (error: unknown) => error instanceof RecipientError && error.statusCode === 400
  );
});
