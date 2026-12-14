import test from "node:test";
import assert from "node:assert/strict";
import { CompositionError, CompositionService } from "../src/composition-service.js";
import type {
  CompositionGroup, CompositionRecipient, CompositionRepository,
  DraftInput, DraftRecord, SenderSnapshot, TemplateInput, TemplateRecord
} from "../src/composition-repository.js";

const GROUP_A = "11111111-1111-4111-8111-111111111111";
const GROUP_B = "22222222-2222-4222-8222-222222222222";
const DRAFT_ID = "33333333-3333-4333-8333-333333333333";
const TEMPLATE_ID = "44444444-4444-4444-8444-444444444444";

let nextFakeDraftId = 0;

class FakeCompositionRepository implements CompositionRepository {
  sender: SenderSnapshot = {
    display_name: "Mailer Team",
    sender_email: "mailer@example.com",
    reply_to_email: "replies@example.net",
    domain_verified: true,
    sender_verified: true,
    verification_status: "verified"
  };
  groups: CompositionGroup[] = [
    { id: GROUP_A, name: "Customers" },
    { id: GROUP_B, name: "Partners" }
  ];
  recipients: CompositionRecipient[] = [
    {
      occurrence_key: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      group_id: GROUP_A,
      group_name: "Customers",
      position: 0,
      contact_id: "55555555-5555-4555-8555-555555555555",
      email: "one@example.com",
      display_name: "One",
      suppressed: false,
      suppression_reason: null
    },
    {
      occurrence_key: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      group_id: GROUP_A,
      group_name: "Customers",
      position: 1,
      contact_id: "55555555-5555-4555-8555-555555555555",
      email: "one@example.com",
      display_name: "One",
      suppressed: false,
      suppression_reason: null
    },
    {
      occurrence_key: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      group_id: GROUP_A,
      group_name: "Customers",
      position: 2,
      contact_id: "66666666-6666-4666-8666-666666666666",
      email: "blocked@example.com",
      display_name: "Blocked",
      suppressed: true,
      suppression_reason: "unsubscribe"
    }
  ];
  suppressedEmails = new Map<string, string>([["blocked@example.com", "unsubscribe"]]);
  drafts: DraftRecord[] = [];
  templates: TemplateRecord[] = [];

  async getSenderSnapshot() { return { ...this.sender }; }
  async getSuppressionReason(email: string) { return this.suppressedEmails.get(email) ?? null; }
  async getGroups(ids: string[]) { return this.groups.filter((group) => ids.includes(group.id)); }
  async listGroupsForComposer() { return this.groups; }
  async getGroupRecipients(ids: string[]) {
    return this.recipients.filter((recipient) => ids.includes(recipient.group_id));
  }
  async listDrafts() { return this.drafts; }
  async getDraft(id: string) { return this.drafts.find((draft) => draft.id === id) ?? null; }
  async createDraft(input: DraftInput) {
    const draft: DraftRecord = {
      id: nextFakeDraftId++ === 0 ? DRAFT_ID : `55555555-5555-4555-8555-${String(nextFakeDraftId).padStart(12, "0")}`,
      composition_mode: input.mode,
      subject: input.subject,
      body_text: input.bodyText,
      recipient_email: input.recipientEmail,
      recipient_group_ids: input.recipientGroupIds,
      reply_to_email: input.replyToEmail,
      include_unsubscribe_link: input.includeUnsubscribeLink ?? false,
      created_at: new Date(),
      updated_at: new Date()
    };
    this.drafts.push(draft);
    return draft;
  }
  async updateDraft(id: string, input: DraftInput) {
    const index = this.drafts.findIndex((draft) => draft.id === id);
    if (index < 0) return null;
    this.drafts[index] = {
      ...this.drafts[index]!,
      composition_mode: input.mode,
      subject: input.subject,
      body_text: input.bodyText,
      recipient_email: input.recipientEmail,
      recipient_group_ids: input.recipientGroupIds,
      reply_to_email: input.replyToEmail,
      include_unsubscribe_link: input.includeUnsubscribeLink ?? false,
      updated_at: new Date()
    };
    return this.drafts[index]!;
  }
  async deleteDraft(id: string) {
    const before = this.drafts.length;
    this.drafts = this.drafts.filter((draft) => draft.id !== id);
    return this.drafts.length !== before;
  }
  async listTemplates() { return this.templates; }
  async getTemplate(id: string) { return this.templates.find((template) => template.id === id) ?? null; }
  async createTemplate(input: TemplateInput) {
    if (this.templates.some((template) => template.name.toLowerCase() === input.name.toLowerCase())) {
      throw Object.assign(new Error("duplicate"), { code: "23505" });
    }
    const template: TemplateRecord = {
      id: TEMPLATE_ID,
      name: input.name,
      subject: input.subject,
      body_text: input.bodyText,
      created_at: new Date(),
      updated_at: new Date()
    };
    this.templates.push(template);
    return template;
  }
  async updateTemplate(id: string, input: TemplateInput) {
    const index = this.templates.findIndex((template) => template.id === id);
    if (index < 0) return null;
    this.templates[index] = {
      ...this.templates[index]!,
      name: input.name,
      subject: input.subject,
      body_text: input.bodyText,
      updated_at: new Date()
    };
    return this.templates[index]!;
  }
  async deleteTemplate(id: string) {
    const before = this.templates.length;
    this.templates = this.templates.filter((template) => template.id !== id);
    return this.templates.length !== before;
  }
}

test("individual preview matches text and applies the selected Reply-To", async () => {
  const repository = new FakeCompositionRepository();
  const service = new CompositionService(repository);
  const preview = await service.preview({
    mode: "individual",
    recipientEmail: "CUSTOMER@example.org",
    replyToEmail: "help@example.net",
    subject: "  Hello there  ",
    bodyText: "First line\nSecond line"
  });
  assert.equal(preview.sender.displayName, "Mailer Team");
  assert.equal(preview.sender.email, "mailer@example.com");
  assert.equal(preview.sender.ready, true);
  assert.equal(preview.recipients[0]?.email, "customer@example.org");
  assert.equal(preview.replyToEmail, "help@example.net");
  assert.equal(preview.subject, "  Hello there  ");
  assert.equal(preview.bodyText, "First line\nSecond line");
  assert.equal(preview.messageCount, 1);
  assert.equal(preview.separateMessages, false);
  assert.equal(preview.sendBlockedReasons.length, 0);
});

test("individual preview accepts multiple pasted addresses, removes duplicates and excludes suppressed ones", async () => {
  const service = new CompositionService(new FakeCompositionRepository());
  const preview = await service.preview({
    mode: "individual",
    recipientEmail: "one@example.com, SECOND@example.org\nsecond@example.org,blocked@example.com",
    replyToEmail: "reply@example.net",
    subject: "Subject",
    bodyText: "Body",
    includeUnsubscribeLink: true
  });
  assert.deepEqual(
    preview.recipients.map((recipient) => recipient.email),
    ["one@example.com", "second@example.org"]
  );
  assert.equal(preview.recipientCount, 2);
  assert.equal(preview.messageCount, 2);
  assert.equal(preview.separateMessages, true);
  assert.equal(preview.excludedRecipients[0]?.email, "blocked@example.com");
  assert.equal(preview.excludedRecipients[0]?.reason, "Suppressed: unsubscribe");
});


test("unsubscribe is optional in preview and remains off unless selected", async () => {
  const service = new CompositionService(new FakeCompositionRepository());
  const base = { mode: "individual" as const, recipientEmail: "one@example.com", replyToEmail: "reply@example.net", subject: "Subject", bodyText: "Body" };
  const ordinary = await service.preview(base);
  assert.equal(ordinary.includeUnsubscribeLink, false);
  assert.match(ordinary.unsubscribeNote, /No unsubscribe link/);
  const optedIn = await service.preview({ ...base, includeUnsubscribeLink: true });
  assert.equal(optedIn.includeUnsubscribeLink, true);
  assert.match(optedIn.unsubscribeNote, /clean unsubscribe link/);
});

test("individual preview rejects an invalid address in a pasted list", async () => {
  const service = new CompositionService(new FakeCompositionRepository());
  await assert.rejects(
    service.preview({
      mode: "individual",
      recipientEmail: "one@example.com\nnot an email",
      replyToEmail: "reply@example.net",
      subject: "Subject",
      bodyText: "Body"
    }),
    (error: unknown) => error instanceof CompositionError
      && error.statusCode === 400
      && /not an email/.test(error.message)
  );
});

test("individual drafts store and restore multiple pasted addresses", async () => {
  const repository = new FakeCompositionRepository();
  const service = new CompositionService(repository);
  const draft = await service.createDraft({
    mode: "individual",
    recipientEmail: "one@example.com\nTWO@example.org",
    replyToEmail: "",
    subject: "",
    bodyText: "",
    includeUnsubscribeLink: true
  });
  assert.equal(draft.include_unsubscribe_link, true);
  assert.equal(draft.recipient_email, "one@example.com\ntwo@example.org");
  assert.equal((await service.getDraft(draft.id)).recipient_email, "one@example.com\ntwo@example.org");
  await service.updateDraft(draft.id, {
    mode: "individual",
    recipientEmail: "three@example.net",
    replyToEmail: "",
    subject: "",
    bodyText: ""
  });
  assert.equal((await service.getDraft(draft.id)).recipient_email, "three@example.net");
});

test("preview rejects an empty subject or plain-text body", async () => {
  const service = new CompositionService(new FakeCompositionRepository());
  await assert.rejects(
    service.preview({
      mode: "individual",
      recipientEmail: "person@example.com",
      replyToEmail: "reply@example.net",
      subject: "   ",
      bodyText: "A message"
    }),
    (error: unknown) => error instanceof CompositionError && error.statusCode === 400
  );
  await assert.rejects(
    service.preview({
      mode: "individual",
      recipientEmail: "person@example.com",
      replyToEmail: "reply@example.net",
      subject: "A subject",
      bodyText: " \n "
    }),
    (error: unknown) => error instanceof CompositionError && error.statusCode === 400
  );
});

test("individual preview excludes a suppressed address and blocks an empty eligible send", async () => {
  const service = new CompositionService(new FakeCompositionRepository());
  const preview = await service.preview({
    mode: "individual",
    recipientEmail: "blocked@example.com",
    replyToEmail: "reply@example.net",
    subject: "Subject",
    bodyText: "Body"
  });
  assert.equal(preview.recipientCount, 0);
  assert.equal(preview.excludedRecipients[0]?.reason, "Suppressed: unsubscribe");
  assert.ok(preview.sendBlockedReasons.includes("There are no eligible recipients in this composition."));
});

test("bulk preview preserves duplicate occurrences, excludes suppressed recipients and counts separate messages", async () => {
  const service = new CompositionService(new FakeCompositionRepository());
  const preview = await service.preview({
    mode: "bulk",
    recipientGroupIds: [GROUP_A],
    replyToEmail: "reply@example.net",
    subject: "Group subject",
    bodyText: "Same body for everyone",
    includeUnsubscribeLink: true
  });
  assert.equal(preview.recipients.length, 2);
  assert.equal(preview.recipients[0]?.email, "one@example.com");
  assert.equal(preview.recipients[1]?.email, "one@example.com");
  assert.notEqual(preview.recipients[0]?.occurrenceKey, preview.recipients[1]?.occurrenceKey);
  assert.equal(preview.excludedRecipients.length, 1);
  assert.equal(preview.excludedRecipients[0]?.reason, "Suppressed: unsubscribe");
  assert.equal(preview.messageCount, 2);
  assert.equal(preview.separateMessages, true);
  assert.match(preview.unsubscribeNote, /clean unsubscribe link/);
  assert.match(preview.sendingLimitNote, /2 separate message/);
});

test("preview requires a valid per-send Reply-To and rejects missing groups", async () => {
  const service = new CompositionService(new FakeCompositionRepository());
  await assert.rejects(
    service.preview({ mode: "individual", recipientEmail: "one@example.com", subject: "S", bodyText: "B" }),
    (error: unknown) => error instanceof CompositionError && error.statusCode === 400
  );
  await assert.rejects(
    service.preview({
      mode: "bulk",
      recipientGroupIds: ["77777777-7777-4777-8777-777777777777"],
      replyToEmail: "reply@example.net",
      subject: "S",
      bodyText: "B"
    }),
    (error: unknown) => error instanceof CompositionError && error.statusCode === 404
  );
});

test("legacy domain verification flags do not block a Gmail SMTP sender preview", async () => {
  const repository = new FakeCompositionRepository();
  repository.sender.verification_status = "incomplete";
  repository.sender.domain_verified = false;
  repository.sender.sender_verified = false;
  const service = new CompositionService(repository);
  const preview = await service.preview({
    mode: "individual",
    recipientEmail: "one@example.com",
    replyToEmail: "reply@example.net",
    subject: "S",
    bodyText: "B"
  });
  // Gmail SMTP connection verification is handled by GmailConnectionService
  // and the send endpoint; legacy DNS/domain verification is no longer used.
  assert.equal(preview.sender.ready, true);
  assert.equal(preview.sendBlockedReasons.some((reason) => reason.includes("Sender identity")), false);
});

test("incomplete individual and bulk drafts save and restore without creating a send", async () => {
  const repository = new FakeCompositionRepository();
  const service = new CompositionService(repository);
  const individual = await service.createDraft({
    mode: "individual",
    recipientEmail: "person@example.com",
    replyToEmail: "reply@example.net",
    subject: "",
    bodyText: ""
  });
  assert.equal(individual.recipient_email, "person@example.com");
  assert.equal(individual.recipient_group_ids.length, 0);

  const bulk = await service.createDraft({
    mode: "bulk",
    recipientGroupIds: [GROUP_A, GROUP_B],
    replyToEmail: "",
    subject: "Saved bulk draft",
    bodyText: "Draft only"
  });
  assert.equal(bulk.recipient_email, null);
  assert.deepEqual(bulk.recipient_group_ids, [GROUP_A, GROUP_B]);
  const restored = await service.getDraft(bulk.id);
  assert.equal(restored.subject, "Saved bulk draft");
  assert.equal(restored.reply_to_email, "");
  assert.equal((await service.listDrafts()).length, 2);
  await service.updateDraft(bulk.id, {
    mode: "bulk",
    recipientGroupIds: [GROUP_B],
    replyToEmail: "reply@example.net",
    subject: "Updated",
    bodyText: "Updated body"
  });
  assert.equal((await service.getDraft(bulk.id)).subject, "Updated");
  await service.deleteDraft(individual.id);
  assert.equal((await service.listDrafts()).length, 1);
});

test("templates are named, persisted independently and cannot be duplicated by case", async () => {
  const repository = new FakeCompositionRepository();
  const service = new CompositionService(repository);
  const template = await service.createTemplate({
    name: "Welcome",
    subject: "Welcome",
    bodyText: "Hello {{name}}"
  });
  assert.equal((await service.getTemplate(template.id)).body_text, "Hello {{name}}");
  await assert.rejects(
    service.createTemplate({ name: "welcome", subject: "Other", bodyText: "Other body" }),
    (error: unknown) => error instanceof CompositionError && error.statusCode === 409
  );
  await service.updateTemplate(template.id, {
    name: "Welcome revised",
    subject: "Updated subject",
    bodyText: "Updated body"
  });
  assert.equal((await service.getTemplate(template.id)).subject, "Updated subject");
  await service.deleteTemplate(template.id);
  assert.equal((await service.listTemplates()).length, 0);
});

test("preview rejects mixing an individual address with bulk groups", async () => {
  const service = new CompositionService(new FakeCompositionRepository());
  await assert.rejects(
    service.preview({
      mode: "individual",
      recipientEmail: "one@example.com",
      recipientGroupIds: [GROUP_A],
      replyToEmail: "reply@example.net",
      subject: "S",
      bodyText: "B"
    }),
    (error: unknown) => error instanceof CompositionError && error.statusCode === 400
  );
  await assert.rejects(
    service.preview({
      mode: "bulk",
      recipientEmail: "one@example.com",
      recipientGroupIds: [GROUP_A],
      replyToEmail: "reply@example.net",
      subject: "S",
      bodyText: "B"
    }),
    (error: unknown) => error instanceof CompositionError && error.statusCode === 400
  );
});
