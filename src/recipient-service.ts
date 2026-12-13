import {
  isValidRecipientEmail,
  normalizeRecipientAddress,
  previewRecipientCsv,
  RecipientCsvError,
  selectRecipientRows,
  type DuplicatePolicy,
  type RecipientImportPreview
} from "./recipients.js";
import {
  RecipientRepositoryError,
  type ContactRecord,
  type GroupDetails,
  type GroupRecord,
  type RecipientRepository
} from "./recipient-repository.js";

export class RecipientError extends Error {
  constructor(public readonly statusCode: number, message: string) {
    super(message);
    this.name = "RecipientError";
  }
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function mapRepositoryError(error: unknown): never {
  if (error instanceof RecipientRepositoryError) {
    throw new RecipientError(error.statusCode, error.message);
  }
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = String((error as { code: unknown }).code);
    if (code === "23505") throw new RecipientError(409, "A contact with this email already exists.");
    if (code === "23503") throw new RecipientError(404, "A referenced contact or group no longer exists.");
    if (code === "22P02") throw new RecipientError(400, "A contact or group identifier is invalid.");
  }
  throw error;
}

function normalizeContactInput(input: {
  email: string;
  displayName?: string | null;
  notes?: string | null;
}) {
  if (typeof input.email !== "string"
    || (input.displayName !== undefined && input.displayName !== null && typeof input.displayName !== "string")
    || (input.notes !== undefined && input.notes !== null && typeof input.notes !== "string")) {
    throw new RecipientError(400, "Contact fields must be text values.");
  }
  const email = normalizeRecipientAddress(input.email);
  const displayName = (input.displayName ?? "").trim();
  const notes = (input.notes ?? "").trim();

  if (!isValidRecipientEmail(email)) {
    throw new RecipientError(400, "Enter a valid email address.");
  }
  if (displayName.length > 120 || /[\r\n\u0000-\u001f]/.test(displayName)) {
    throw new RecipientError(400, "Contact name must be 120 characters or fewer and contain no line breaks.");
  }
  if (notes.length > 2000) {
    throw new RecipientError(400, "Contact notes must be 2,000 characters or fewer.");
  }

  return {
    email,
    displayName: displayName || null,
    notes: notes || null
  };
}

function validateGroupInput(nameInput: string, descriptionInput?: string | null) {
  if (typeof nameInput !== "string"
    || (descriptionInput !== undefined && descriptionInput !== null && typeof descriptionInput !== "string")) {
    throw new RecipientError(400, "Group name and description must be text values.");
  }
  const name = nameInput.trim();
  const description = (descriptionInput ?? "").trim();
  if (!name || name.length > 100) {
    throw new RecipientError(400, "Group name must contain between 1 and 100 characters.");
  }
  if (description.length > 500) {
    throw new RecipientError(400, "Group description must be 500 characters or fewer.");
  }
  return { name, description: description || null };
}

function validateIds(ids: string[], label: string, max: number): void {
  if (!Array.isArray(ids) || ids.length > max || ids.some((id) => typeof id !== "string" || !UUID_PATTERN.test(id))) {
    throw new RecipientError(400, `One or more ${label} identifiers are invalid.`);
  }
}

export class RecipientService {
  constructor(private readonly repository: RecipientRepository) {}

  listContacts(search = ""): Promise<ContactRecord[]> {
    if (search.length > 100) throw new RecipientError(400, "Search text must be 100 characters or fewer.");
    return this.repository.listContacts(search.trim());
  }

  async getContact(id: string): Promise<ContactRecord> {
    if (!UUID_PATTERN.test(id)) throw new RecipientError(400, "Contact identifier is invalid.");
    const contact = await this.repository.getContact(id);
    if (!contact) throw new RecipientError(404, "Contact was not found.");
    return contact;
  }

  async createContact(input: { email: string; displayName?: string | null; notes?: string | null }): Promise<ContactRecord> {
    const normalized = normalizeContactInput(input);
    try {
      return await this.repository.createContact(normalized);
    } catch (error) {
      mapRepositoryError(error);
    }
  }

  async updateContact(
    id: string,
    input: { email: string; displayName?: string | null; notes?: string | null }
  ): Promise<ContactRecord> {
    if (!UUID_PATTERN.test(id)) throw new RecipientError(400, "Contact identifier is invalid.");
    const normalized = normalizeContactInput(input);
    try {
      const contact = await this.repository.updateContact(id, normalized);
      if (!contact) throw new RecipientError(404, "Contact was not found.");
      return contact;
    } catch (error) {
      if (error instanceof RecipientError) throw error;
      mapRepositoryError(error);
    }
  }

  async deleteContact(id: string): Promise<void> {
    if (!UUID_PATTERN.test(id)) throw new RecipientError(400, "Contact identifier is invalid.");
    const deleted = await this.repository.deleteContact(id);
    if (!deleted) throw new RecipientError(404, "Contact was not found.");
  }

  listGroups(): Promise<GroupRecord[]> {
    return this.repository.listGroups();
  }

  async getGroup(id: string): Promise<GroupDetails> {
    if (!UUID_PATTERN.test(id)) throw new RecipientError(400, "Group identifier is invalid.");
    const group = await this.repository.getGroup(id);
    if (!group) throw new RecipientError(404, "Group was not found.");
    return group;
  }

  previewImport(csvText: string): RecipientImportPreview {
    if (typeof csvText !== "string") throw new RecipientError(400, "CSV content must be text.");
    try {
      return previewRecipientCsv(csvText);
    } catch (error) {
      if (error instanceof RecipientCsvError) throw new RecipientError(400, error.message);
      throw error;
    }
  }

  async importCsv(input: {
    groupName: string;
    csvText: string;
    duplicatePolicy?: DuplicatePolicy;
    description?: string | null;
  }): Promise<{ group: GroupDetails; preview: RecipientImportPreview; importedOccurrences: number }> {
    const { name, description } = validateGroupInput(input.groupName, input.description);
    const preview = this.previewImport(input.csvText);
    if (input.duplicatePolicy !== undefined && input.duplicatePolicy !== "allow" && input.duplicatePolicy !== "reject") {
      throw new RecipientError(400, "Duplicate policy must be Allow or Reject.");
    }
    if (preview.duplicateCount > 0 && input.duplicatePolicy !== "allow" && input.duplicatePolicy !== "reject") {
      throw new RecipientError(400, "Choose Allow or Reject for duplicate recipient addresses before finalizing the import.");
    }
    const policy = input.duplicatePolicy ?? "reject";
    const rows = selectRecipientRows(preview, policy);
    if (!rows.length) {
      throw new RecipientError(400, "No valid recipients remain after import validation.");
    }
    try {
      const group = await this.repository.importGroup(name, rows, description);
      return { group, preview, importedOccurrences: rows.length };
    } catch (error) {
      mapRepositoryError(error);
    }
  }

  async createGroup(input: {
    name: string;
    description?: string | null;
    contactIds: string[];
  }): Promise<GroupDetails> {
    const { name, description } = validateGroupInput(input.name, input.description);
    validateIds(input.contactIds, "contact", 5000);
    if (!input.contactIds.length) throw new RecipientError(400, "Select at least one contact for the group.");
    try {
      return await this.repository.createGroupFromContacts(name, description, input.contactIds);
    } catch (error) {
      mapRepositoryError(error);
    }
  }

  async createDerivedGroup(input: {
    name: string;
    description?: string | null;
    sourceGroupIds: string[];
    contactIds?: string[];
  }): Promise<GroupDetails> {
    const { name, description } = validateGroupInput(input.name, input.description);
    const contactIds = input.contactIds ?? [];
    validateIds(input.sourceGroupIds, "source group", 200);
    validateIds(contactIds, "contact", 5000);
    if (!input.sourceGroupIds.length && !contactIds.length) {
      throw new RecipientError(400, "Select at least one source group or contact.");
    }
    try {
      return await this.repository.createDerivedGroup(name, description, input.sourceGroupIds, contactIds);
    } catch (error) {
      mapRepositoryError(error);
    }
  }
}
