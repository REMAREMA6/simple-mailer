export type RecipientRowStatus = "valid" | "duplicate" | "invalid";
export type DuplicatePolicy = "allow" | "reject";

export interface RecipientImportRow {
  rowNumber: number;
  rawEmail: string;
  email: string | null;
  name: string;
  status: RecipientRowStatus;
  duplicateOfRow?: number;
  reason?: string;
}

export interface RecipientImportPreview {
  totalRows: number;
  validCount: number;
  duplicateCount: number;
  invalidCount: number;
  eligibleIfAllowed: number;
  eligibleIfRejected: number;
  rows: RecipientImportRow[];
}

export class RecipientCsvError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RecipientCsvError";
  }
}

interface CsvRecord {
  fields: string[];
  lineNumber: number;
}

const MAX_CSV_BYTES = 2 * 1024 * 1024;
const MAX_RECIPIENT_ROWS = 5000;

export function normalizeRecipientAddress(raw: string): string {
  let value = raw.trim();
  if (/^mailto:/i.test(value)) value = value.slice(7).trim();

  const angleAddress = value.match(/<\s*([^<>]+)\s*>$/);
  if (angleAddress?.[1]) value = angleAddress[1].trim();
  else if (value.startsWith("<") && value.endsWith(">")) value = value.slice(1, -1).trim();
  if (/^mailto:/i.test(value)) value = value.slice(7).trim();

  value = value.replace(/^["']|["']$/g, "").trim();
  return value.toLowerCase();
}

export function isValidRecipientEmail(email: string): boolean {
  if (!email || email.length > 254 || /\s/.test(email)) return false;
  const parts = email.split("@");
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (!local || local.length > 64 || !domain || domain.length > 253) return false;
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) return false;
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local)) return false;
  const labels = domain.split(".");
  if (labels.length < 2) return false;
  return labels.every((label) =>
    label.length > 0
      && label.length <= 63
      && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label)
  );
}

function parseCsvRecords(input: string): CsvRecord[] {
  const records: CsvRecord[] = [];
  let fields: string[] = [];
  let field = "";
  let inQuotes = false;
  let afterQuote = false;
  let lineNumber = 1;
  let rowLineNumber = 1;

  const pushRecord = () => {
    fields.push(field);
    if (fields.some((value) => value.trim() !== "")) {
      records.push({ fields, lineNumber: rowLineNumber });
    }
    fields = [];
    field = "";
    afterQuote = false;
  };

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index] ?? "";

    if (inQuotes) {
      if (char === '"') {
        if (input[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
          afterQuote = true;
        }
      } else {
        field += char;
        if (char === "\n") lineNumber += 1;
      }
      continue;
    }

    if (afterQuote) {
      if (char === ",") {
        fields.push(field);
        field = "";
        afterQuote = false;
      } else if (char === "\n" || char === "\r") {
        if (char === "\r" && input[index + 1] === "\n") index += 1;
        pushRecord();
        lineNumber += 1;
        rowLineNumber = lineNumber;
      } else if (char !== " " && char !== "\t") {
        throw new RecipientCsvError(`Unexpected character after a quoted CSV field on line ${lineNumber}.`);
      }
      continue;
    }

    if (char === '"' && field.length === 0) {
      inQuotes = true;
    } else if (char === ",") {
      fields.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[index + 1] === "\n") index += 1;
      pushRecord();
      lineNumber += 1;
      rowLineNumber = lineNumber;
    } else {
      field += char;
    }
  }

  if (inQuotes) throw new RecipientCsvError(`Unclosed quoted CSV field beginning before line ${lineNumber}.`);
  if (field.length > 0 || fields.length > 0 || afterQuote) pushRecord();
  return records;
}

export function previewRecipientCsv(csvText: string): RecipientImportPreview {
  if (Buffer.byteLength(csvText, "utf8") > MAX_CSV_BYTES) {
    throw new RecipientCsvError("CSV file is too large. Maximum size is 2 MB.");
  }

  const input = csvText.replace(/^\uFEFF/, "");
  const records = parseCsvRecords(input);
  if (records.length < 2) throw new RecipientCsvError("CSV must contain a header and at least one recipient row.");

  const headers = records[0]!.fields.map((header) => header.trim().toLowerCase());
  const emailIndexes = headers
    .map((header, index) => ({ header, index }))
    .filter(({ header }) => header === "email" || header === "email address");
  if (emailIndexes.length !== 1) {
    throw new RecipientCsvError("CSV must contain exactly one required Email column.");
  }

  const nameIndexes = headers
    .map((header, index) => ({ header, index }))
    .filter(({ header }) => header === "name" || header === "first name" || header === "display name");
  if (nameIndexes.length > 1) {
    throw new RecipientCsvError("CSV must contain no more than one optional Name column.");
  }

  const emailIndex = emailIndexes[0]!.index;
  const nameIndex = nameIndexes[0]?.index;
  const dataRecords = records.slice(1);
  if (dataRecords.length > MAX_RECIPIENT_ROWS) {
    throw new RecipientCsvError(`CSV exceeds the ${MAX_RECIPIENT_ROWS.toLocaleString()} recipient limit.`);
  }

  const seen = new Map<string, number>();
  const rows: RecipientImportRow[] = [];

  for (const record of dataRecords) {
    const rawEmail = record.fields[emailIndex] ?? "";
    const email = normalizeRecipientAddress(rawEmail);
    const name = nameIndex === undefined ? "" : (record.fields[nameIndex] ?? "").trim();

    if (!isValidRecipientEmail(email)) {
      rows.push({
        rowNumber: record.lineNumber,
        rawEmail,
        email: null,
        name,
        status: "invalid",
        reason: "Email address is invalid or empty."
      });
      continue;
    }
    if (name.length > 120) {
      rows.push({
        rowNumber: record.lineNumber,
        rawEmail,
        email: null,
        name,
        status: "invalid",
        reason: "Name exceeds 120 characters."
      });
      continue;
    }

    const firstRow = seen.get(email);
    if (firstRow !== undefined) {
      rows.push({
        rowNumber: record.lineNumber,
        rawEmail,
        email,
        name,
        status: "duplicate",
        duplicateOfRow: firstRow,
        reason: `Duplicate of row ${firstRow}.`
      });
      continue;
    }

    seen.set(email, record.lineNumber);
    rows.push({ rowNumber: record.lineNumber, rawEmail, email, name, status: "valid" });
  }

  const validCount = rows.filter((row) => row.status === "valid").length;
  const duplicateCount = rows.filter((row) => row.status === "duplicate").length;
  const invalidCount = rows.filter((row) => row.status === "invalid").length;

  return {
    totalRows: rows.length,
    validCount,
    duplicateCount,
    invalidCount,
    eligibleIfAllowed: validCount + duplicateCount,
    eligibleIfRejected: validCount,
    rows
  };
}

export function selectRecipientRows(
  preview: RecipientImportPreview,
  duplicatePolicy: DuplicatePolicy
): Array<{ email: string; name: string }> {
  return preview.rows
    .filter((row) => row.email !== null
      && (row.status === "valid" || (row.status === "duplicate" && duplicatePolicy === "allow")))
    .map((row) => ({ email: row.email!, name: row.name }));
}
