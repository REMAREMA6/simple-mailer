import { isValidRecipientEmail, normalizeRecipientAddress } from "./recipients.js";
import {
  buildBrevoTransactionalPayload,
  type BrevoRecipient,
  type SenderConfig,
  SenderError
} from "./sender.js";

export type ProviderSubmissionState = "accepted" | "failed" | "unknown";

export interface ProviderSubmissionResult {
  recipient: string;
  state: ProviderSubmissionState;
  providerMessageId: string | null;
  reason: string | null;
}

export interface SubmissionObserver {
  onPrepared?(recipients: BrevoRecipient[]): Promise<void>;
  beforeRecipient?(recipient: BrevoRecipient, index: number): Promise<void>;
  afterRecipient?(result: ProviderSubmissionResult, index: number): Promise<void>;
}

type SenderReadiness = {
  assertReadyForSend(): Promise<SenderConfig>;
};

type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export class BrevoSubmissionError extends Error {
  constructor(public readonly statusCode: number, message: string) {
    super(message);
    this.name = "BrevoSubmissionError";
  }
}

type BrevoErrorBody = { code?: unknown; message?: unknown; error?: unknown };

async function readProviderErrorDetail(response: Response): Promise<string> {
  try {
    const body = await response.json() as BrevoErrorBody;
    return [body.code, body.message, body.error]
      .filter((value): value is string => typeof value === "string")
      .join(" ")
      .slice(0, 512)
      .toLowerCase();
  } catch {
    return "";
  }
}

function classifyProviderRejection(status: number, detail: string): { state: "failed" | "unknown"; reason: string } {
  if (status === 401 || status === 403 || /unauthori[sz]ed|invalid api.?key|authentication|permission denied/.test(detail)) {
    return { state: "failed", reason: `Brevo rejected authentication or account permissions (HTTP ${status}). Verify the API key, account access and sender permissions.` };
  }
  if (status === 402 || /daily.{0,20}limit|send.{0,20}quota|not enough credits|insufficient credits|credit balance/.test(detail)) {
    return { state: "failed", reason: "Brevo reports that the account has no available send credits or has reached its plan limit. Check the account allowance and daily reset; this recipient was not retried." };
  }
  if (status === 429) {
    return { state: "unknown", reason: "Brevo rate limit reached (HTTP 429). The provider outcome is not confirmed; do not retry automatically. Check account activity before resubmitting." };
  }
  if (status >= 500 || status === 408) {
    return { state: "unknown", reason: `Brevo returned a temporary server response (HTTP ${status}). The provider outcome is unknown; do not retry automatically.` };
  }
  if (/sender.{0,30}(not verified|invalid|unauthori[sz]ed|not authenticated)|domain.{0,30}(not verified|not authenticated|invalid)/.test(detail)) {
    return { state: "failed", reason: "Brevo rejected the sender identity or sending domain. Verify the sender address and authenticate the sending domain before trying again." };
  }
  if (/recipient.{0,30}(invalid|not valid|blocked)|invalid.{0,20}(recipient|email)|email address.{0,20}(invalid|not valid)/.test(detail)) {
    return { state: "failed", reason: "Brevo rejected this recipient address. Check the address format and recipient eligibility before trying again." };
  }
  if (status === 400 || status === 422) {
    return { state: "failed", reason: "Brevo rejected the sender, recipient or message payload. Verify the sender, recipient address, Reply-To, subject and plain-text body." };
  }
  return { state: "failed", reason: `Brevo rejected the submission (HTTP ${status}). Review sender, recipient, account permissions and message settings.` };
}
export class BrevoSubmissionService {
  constructor(
    private readonly sender: SenderReadiness,
    private readonly apiKey: string | undefined,
    private readonly fetcher: FetchLike = fetch
  ) {}

  /** Preflight a complete queued batch before it is durably accepted. */
  assertRecipientsAllowed(recipients: BrevoRecipient[]): BrevoRecipient[] {
    if (!Array.isArray(recipients) || recipients.length === 0 || recipients.length > 5000) {
      throw new BrevoSubmissionError(400, "Between 1 and 5000 recipients are required.");
    }
    const normalized = recipients.map((recipient) => {
      if (!recipient || typeof recipient.email !== "string") throw new BrevoSubmissionError(400, "Every recipient must have a valid email address.");
      const email = normalizeRecipientAddress(recipient.email);
      if (!isValidRecipientEmail(email)) throw new BrevoSubmissionError(400, "Every recipient must have a valid email address.");
      return { email, ...(typeof recipient.name === "string" && recipient.name.trim() ? { name: recipient.name.trim() } : {}) };
    });
    if (!this.apiKey?.trim()) throw new BrevoSubmissionError(503, "Brevo sending is unavailable because the API key is not configured.");
    return normalized;
  }

  async submit(input: {
    recipients: BrevoRecipient[];
    subject: string;
    textContent: string;
    htmlContent?: string;
    replyToEmail: string;
    correlationId?: string;
  }, observer?: SubmissionObserver): Promise<ProviderSubmissionResult[]> {
    if (!Array.isArray(input.recipients) || input.recipients.length === 0) {
      throw new BrevoSubmissionError(400, "At least one recipient is required.");
    }
    if (typeof input.subject !== "string" || !input.subject.trim() || input.subject.length > 255) {
      throw new BrevoSubmissionError(400, "A subject between 1 and 255 characters is required.");
    }
    if (typeof input.textContent !== "string" || !input.textContent.trim() || input.textContent.length > 100000) {
      throw new BrevoSubmissionError(400, "A plain-text body between 1 and 100000 characters is required.");
    }

    const recipients = input.recipients.map((recipient) => {
      if (!recipient || typeof recipient.email !== "string") {
        throw new BrevoSubmissionError(400, "Every recipient must have a valid email address.");
      }
      const email = normalizeRecipientAddress(recipient.email);
      if (!isValidRecipientEmail(email)) {
        throw new BrevoSubmissionError(400, "Every recipient must have a valid email address.");
      }
      return { email, ...(typeof recipient.name === "string" && recipient.name.trim() ? { name: recipient.name.trim() } : {}) };
    });

    // Check credentials before making the first provider request.
    if (!this.apiKey?.trim()) {
      throw new BrevoSubmissionError(503, "Brevo sending is unavailable because the API key is not configured.");
    }

    let senderConfig: SenderConfig;
    try {
      senderConfig = await this.sender.assertReadyForSend();
    } catch (error) {
      if (error instanceof SenderError) {
        throw new BrevoSubmissionError(error.statusCode, error.message);
      }
      throw error;
    }

    if (typeof input.replyToEmail !== "string") {
      throw new BrevoSubmissionError(400, "A valid per-send Reply-To address is required.");
    }
    const replyToEmail = normalizeRecipientAddress(input.replyToEmail);
    if (!isValidRecipientEmail(replyToEmail)) {
      throw new BrevoSubmissionError(400, "A valid per-send Reply-To address is required.");
    }

    await observer?.onPrepared?.(recipients);
    const results: ProviderSubmissionResult[] = [];
    for (let index = 0; index < recipients.length; index += 1) {
      const recipient = recipients[index]!;
      await observer?.beforeRecipient?.(recipient, index);
      const payload = buildBrevoTransactionalPayload({
        sender: senderConfig,
        recipients: [recipient],
        subject: input.subject,
        textContent: input.textContent,
        ...(input.htmlContent ? { htmlContent: input.htmlContent } : {}),
        replyToEmail,
        ...(input.correlationId ? { correlationId: input.correlationId } : {})
      });

      let result: ProviderSubmissionResult;
      try {
        const response = await this.fetcher("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: {
            accept: "application/json",
            "content-type": "application/json",
            "api-key": this.apiKey.trim()
          },
          body: JSON.stringify(payload)
        });

        if (response.ok) {
          let providerMessageId: string | null = null;
          try {
            const body = await response.json() as { messageId?: unknown };
            if (typeof body.messageId === "string" && body.messageId.length <= 512) {
              providerMessageId = body.messageId;
            }
          } catch {
            // A successful HTTP response still means accepted; absence of a reference is recorded honestly.
          }
          result = { recipient: recipient.email, state: "accepted", providerMessageId, reason: null };
        } else {
          const classified = classifyProviderRejection(response.status, await readProviderErrorDetail(response));
          result = { recipient: recipient.email, state: classified.state, providerMessageId: null, reason: classified.reason };
        }
      } catch {
        result = {
          recipient: recipient.email,
          state: "unknown",
          providerMessageId: null,
          reason: "Provider outcome is unknown after a network error; do not retry automatically."
        };
      }
      results.push(result);
      await observer?.afterRecipient?.(result, index);
    }

    return results;
  }
}
