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
        } else if (response.status >= 500 || response.status === 408 || response.status === 429) {
          // Do not retry ambiguous provider outcomes. Reconciliation belongs to the recovery outcome.
          result = {
            recipient: recipient.email,
            state: "unknown",
            providerMessageId: null,
            reason: `Provider outcome is unknown (HTTP ${response.status}); do not retry automatically.`
          };
        } else {
          result = {
            recipient: recipient.email,
            state: "failed",
            providerMessageId: null,
            reason: `Brevo rejected the submission (HTTP ${response.status}).`
          };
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
