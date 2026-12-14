import {
  isValidRecipientEmail,
  normalizeRecipientAddress
} from "./recipients.js";
import {
  type CompositionGroup,
  type CompositionMode,
  type CompositionRepository,
  type DraftInput,
  type DraftRecord,
  type SenderSnapshot,
  type TemplateInput,
  type TemplateRecord
} from "./composition-repository.js";

export class CompositionError extends Error {
  constructor(public readonly statusCode: number, message: string) {
    super(message);
    this.name = "CompositionError";
  }
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_PASTED_RECIPIENTS = 5000;
const MAX_PASTED_RECIPIENT_TEXT = 200000;

/**
 * Accepts addresses separated by new lines, commas or semicolons. Duplicates
 * are removed so one paste cannot accidentally send the same person twice.
 */
function parseRecipientEmails(raw: string): string[] {
  const tokens = raw.split(/[\n,;]+/).map((token) => token.trim()).filter(Boolean);
  const emails: string[] = [];
  const seen = new Set<string>();
  for (const token of tokens) {
    const email = normalizeRecipientAddress(token);
    if (!isValidRecipientEmail(email)) {
      throw new CompositionError(400, `"${token}" is not a valid email address.`);
    }
    if (!seen.has(email)) {
      seen.add(email);
      emails.push(email);
    }
  }
  if (emails.length > MAX_PASTED_RECIPIENTS) {
    throw new CompositionError(400, `A single send can include at most ${MAX_PASTED_RECIPIENTS} recipients.`);
  }
  return emails;
}

function mapRepositoryError(error: unknown): never {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = String((error as { code: unknown }).code);
    if (code === "23505") throw new CompositionError(409, "A template with that name already exists.");
    if (code === "22P02") throw new CompositionError(400, "A draft, template or group identifier is invalid.");
  }
  throw error;
}

function textField(value: unknown, label: string, maxLength: number): string {
  if (typeof value !== "string" || value.length > maxLength) {
    throw new CompositionError(400, `${label} must be text and no longer than ${maxLength} characters.`);
  }
  return value;
}

function normalizeDraftInput(input: {
  mode: CompositionMode;
  subject?: string;
  bodyText?: string;
  recipientEmail?: string | null;
  recipientGroupIds?: string[];
  replyToEmail?: string;
  includeUnsubscribeLink?: boolean;
}): DraftInput {
  if (input.mode !== "individual" && input.mode !== "bulk") {
    throw new CompositionError(400, "Choose individual or bulk composition.");
  }

  const subject = textField(input.subject ?? "", "Subject", 255);
  const bodyText = textField(input.bodyText ?? "", "Plain-text body", 100000);
  const replyToEmail = textField(input.replyToEmail ?? "", "Reply-To", 254).trim();
  const rawRecipient = textField(input.recipientEmail ?? "", "Recipient emails", MAX_PASTED_RECIPIENT_TEXT);
  const recipientEmails = rawRecipient.trim() ? parseRecipientEmails(rawRecipient) : [];
  const groupIds = input.recipientGroupIds ?? [];

  if (!Array.isArray(groupIds) || groupIds.length > 200 || groupIds.some((id) => typeof id !== "string" || !UUID_PATTERN.test(id))) {
    throw new CompositionError(400, "One or more selected group identifiers are invalid.");
  }
  if (input.mode === "individual") {
    if (groupIds.length) throw new CompositionError(400, "Individual drafts cannot contain bulk groups.");
  } else {
    if (recipientEmails.length) throw new CompositionError(400, "Bulk drafts use recipient groups, not individual addresses.");
  }
  if (replyToEmail && !isValidRecipientEmail(normalizeRecipientAddress(replyToEmail))) {
    throw new CompositionError(400, "Enter a valid Reply-To email address.");
  }

  return {
    mode: input.mode,
    subject,
    bodyText,
    recipientEmail: input.mode === "individual" && recipientEmails.length ? recipientEmails.join("\n") : null,
    recipientGroupIds: input.mode === "bulk" ? groupIds : [],
    replyToEmail: normalizeRecipientAddress(replyToEmail),
    includeUnsubscribeLink: input.includeUnsubscribeLink === true
  };
}

function normalizeTemplateInput(input: {
  name?: string;
  subject?: string;
  bodyText?: string;
}): TemplateInput {
  const name = textField(input.name ?? "", "Template name", 100).trim();
  const subject = textField(input.subject ?? "", "Template subject", 255);
  const bodyText = textField(input.bodyText ?? "", "Template body", 100000);
  if (!name) throw new CompositionError(400, "Enter a template name.");
  if (!subject.trim()) throw new CompositionError(400, "Template subject is required.");
  if (!bodyText.trim()) throw new CompositionError(400, "Template body is required.");
  return { name, subject, bodyText };
}

function senderReady(sender: SenderSnapshot): boolean {
  return Boolean(sender.display_name.trim())
    && isValidRecipientEmail(sender.sender_email)
    && isValidRecipientEmail(sender.reply_to_email);
}

export interface CompositionPreview {
  mode: CompositionMode;
  sender: {
    displayName: string;
    email: string;
    domainVerified: boolean;
    senderVerified: boolean;
    verificationStatus: string;
    ready: boolean;
  };
  recipients: Array<{
    email: string;
    name: string | null;
    groupName: string | null;
    occurrenceKey: string | null;
  }>;
  excludedRecipients: Array<{
    email: string;
    name: string | null;
    groupName: string | null;
    reason: string;
  }>;
  recipientCount: number;
  messageCount: number;
  separateMessages: boolean;
  replyToEmail: string;
  subject: string;
  bodyText: string;
  sendBlockedReasons: string[];
  includeUnsubscribeLink: boolean;
  unsubscribeNote: string;
  sendingLimitNote: string;
}

export class CompositionService {
  constructor(private readonly repository: CompositionRepository) {}

  async getContext(): Promise<{
    sender: SenderSnapshot;
    groups: CompositionGroup[];
  }> {
    return {
      sender: await this.repository.getSenderSnapshot(),
      groups: await this.repository.listGroupsForComposer()
    };
  }

  listDrafts(): Promise<DraftRecord[]> {
    return this.repository.listDrafts();
  }

  async getDraft(id: string): Promise<DraftRecord> {
    if (!UUID_PATTERN.test(id)) throw new CompositionError(400, "Draft identifier is invalid.");
    const draft = await this.repository.getDraft(id);
    if (!draft) throw new CompositionError(404, "Draft was not found.");
    return draft;
  }

  async createDraft(input: {
    mode: CompositionMode;
    subject?: string;
    bodyText?: string;
    recipientEmail?: string | null;
    recipientGroupIds?: string[];
    replyToEmail?: string;
    includeUnsubscribeLink?: boolean;
  }): Promise<DraftRecord> {
    const normalized = normalizeDraftInput(input);
    try {
      return await this.repository.createDraft(normalized);
    } catch (error) {
      mapRepositoryError(error);
    }
  }

  async updateDraft(id: string, input: {
    mode: CompositionMode;
    subject?: string;
    bodyText?: string;
    recipientEmail?: string | null;
    recipientGroupIds?: string[];
    replyToEmail?: string;
    includeUnsubscribeLink?: boolean;
  }): Promise<DraftRecord> {
    if (!UUID_PATTERN.test(id)) throw new CompositionError(400, "Draft identifier is invalid.");
    const normalized = normalizeDraftInput(input);
    try {
      const draft = await this.repository.updateDraft(id, normalized);
      if (!draft) throw new CompositionError(404, "Draft was not found.");
      return draft;
    } catch (error) {
      if (error instanceof CompositionError) throw error;
      mapRepositoryError(error);
    }
  }

  async deleteDraft(id: string): Promise<void> {
    if (!UUID_PATTERN.test(id)) throw new CompositionError(400, "Draft identifier is invalid.");
    if (!await this.repository.deleteDraft(id)) throw new CompositionError(404, "Draft was not found.");
  }

  listTemplates(): Promise<TemplateRecord[]> {
    return this.repository.listTemplates();
  }

  async getTemplate(id: string): Promise<TemplateRecord> {
    if (!UUID_PATTERN.test(id)) throw new CompositionError(400, "Template identifier is invalid.");
    const template = await this.repository.getTemplate(id);
    if (!template) throw new CompositionError(404, "Template was not found.");
    return template;
  }

  async createTemplate(input: { name?: string; subject?: string; bodyText?: string }): Promise<TemplateRecord> {
    const normalized = normalizeTemplateInput(input);
    try {
      return await this.repository.createTemplate(normalized);
    } catch (error) {
      mapRepositoryError(error);
    }
  }

  async updateTemplate(id: string, input: { name?: string; subject?: string; bodyText?: string }): Promise<TemplateRecord> {
    if (!UUID_PATTERN.test(id)) throw new CompositionError(400, "Template identifier is invalid.");
    const normalized = normalizeTemplateInput(input);
    try {
      const template = await this.repository.updateTemplate(id, normalized);
      if (!template) throw new CompositionError(404, "Template was not found.");
      return template;
    } catch (error) {
      if (error instanceof CompositionError) throw error;
      mapRepositoryError(error);
    }
  }

  async deleteTemplate(id: string): Promise<void> {
    if (!UUID_PATTERN.test(id)) throw new CompositionError(400, "Template identifier is invalid.");
    if (!await this.repository.deleteTemplate(id)) throw new CompositionError(404, "Template was not found.");
  }

  async preview(input: {
    mode: CompositionMode;
    recipientEmail?: string;
    recipientGroupIds?: string[];
    replyToEmail?: string;
    subject?: string;
    bodyText?: string;
    includeUnsubscribeLink?: boolean;
  }): Promise<CompositionPreview> {
    if (input.mode !== "individual" && input.mode !== "bulk") {
      throw new CompositionError(400, "Choose individual or bulk composition.");
    }
    const subject = textField(input.subject ?? "", "Subject", 255);
    const bodyText = textField(input.bodyText ?? "", "Plain-text body", 100000);
    const replyToEmail = normalizeRecipientAddress(textField(input.replyToEmail ?? "", "Reply-To", 254));
    if (!subject.trim()) throw new CompositionError(400, "Subject is required before preview.");
    if (!bodyText.trim()) throw new CompositionError(400, "Plain-text body is required before preview.");
    if (!isValidRecipientEmail(replyToEmail)) throw new CompositionError(400, "A valid per-send Reply-To address is required.");

    const sender = await this.repository.getSenderSnapshot();
    const eligible: CompositionPreview["recipients"] = [];
    const excluded: CompositionPreview["excludedRecipients"] = [];
    const selectedGroupIds = input.recipientGroupIds ?? [];
    if (!Array.isArray(selectedGroupIds) || selectedGroupIds.length > 200
      || selectedGroupIds.some((id) => typeof id !== "string" || !UUID_PATTERN.test(id))) {
      throw new CompositionError(400, "One or more selected group identifiers are invalid.");
    }

    if (input.mode === "individual") {
      if (selectedGroupIds.length) {
        throw new CompositionError(400, "Individual composition cannot include recipient groups.");
      }
      const rawRecipient = textField(input.recipientEmail ?? "", "Recipient emails", MAX_PASTED_RECIPIENT_TEXT);
      const emails = parseRecipientEmails(rawRecipient);
      if (!emails.length) throw new CompositionError(400, "Enter at least one recipient email address.");
      for (const email of emails) {
        const reason = await this.repository.getSuppressionReason(email);
        if (reason) excluded.push({ email, name: null, groupName: null, reason: `Suppressed: ${reason}` });
        else eligible.push({ email, name: null, groupName: null, occurrenceKey: null });
      }
    } else {
      if (input.recipientEmail !== undefined && input.recipientEmail !== null
        && (typeof input.recipientEmail !== "string" || input.recipientEmail.trim() !== "")) {
        throw new CompositionError(400, "Bulk composition uses recipient groups, not an individual address.");
      }
      if (selectedGroupIds.length === 0) {
        throw new CompositionError(400, "Select at least one valid recipient group.");
      }
      const groups = await this.repository.getGroups(selectedGroupIds);
      const foundIds = new Set(groups.map((group) => group.id));
      if (selectedGroupIds.some((id) => !foundIds.has(id))) {
        throw new CompositionError(404, "One or more selected recipient groups no longer exist.");
      }
      const rows = await this.repository.getGroupRecipients(selectedGroupIds);
      for (const row of rows) {
        const email = normalizeRecipientAddress(row.email);
        if (!isValidRecipientEmail(email)) {
          excluded.push({
            email: row.email,
            name: row.display_name,
            groupName: row.group_name,
            reason: "Invalid email address."
          });
        } else if (row.suppressed) {
          excluded.push({
            email,
            name: row.display_name,
            groupName: row.group_name,
            reason: `Suppressed: ${row.suppression_reason ?? "suppressed"}`
          });
        } else {
          eligible.push({
            email,
            name: row.display_name,
            groupName: row.group_name,
            occurrenceKey: row.occurrence_key
          });
        }
      }
    }

    const ready = senderReady(sender);
    const blocked: string[] = [];
    if (!ready) blocked.push("Add your sender name, From email and Reply-To address in Gmail settings.");
    if (!eligible.length) blocked.push("There are no eligible recipients in this composition.");

    return {
      mode: input.mode,
      sender: {
        displayName: sender.display_name,
        email: sender.sender_email,
        domainVerified: sender.domain_verified,
        senderVerified: sender.sender_verified,
        verificationStatus: sender.verification_status,
        ready
      },
      recipients: eligible,
      excludedRecipients: excluded,
      recipientCount: eligible.length,
      messageCount: eligible.length,
      separateMessages: input.mode === "bulk" || eligible.length > 1,
      replyToEmail,
      subject,
      bodyText,
      sendBlockedReasons: blocked,
      includeUnsubscribeLink: input.includeUnsubscribeLink === true,
      unsubscribeNote: input.includeUnsubscribeLink === true
        ? "A clean unsubscribe link will be included in each recipient's message."
        : "No unsubscribe link will be included in this email.",
      sendingLimitNote: `${eligible.length} separate message submission(s). Per-recipient sending limits are checked before any send operation.`
    };
  }
}
