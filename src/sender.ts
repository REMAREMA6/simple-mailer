import { isValidRecipientEmail } from "./recipients.js";

export type VerificationStatus = "not_checked" | "verified" | "incomplete" | "unavailable";

export interface SenderConfig {
  id: number;
  display_name: string;
  sender_email: string;
  reply_to_email: string;
  sending_domain: string;
  domain_verified: boolean;
  sender_verified: boolean;
  brevo_sender_id: number | null;
  verification_checked_at: Date | null;
  verification_status: VerificationStatus;
  verification_error: string | null;
  updated_at: Date;
}

export interface SenderConfigInput {
  displayName: string;
  senderEmail: string;
  replyToEmail?: string;
  sendingDomain: string;
}

export interface SenderVerification {
  domainVerified: boolean;
  senderVerified: boolean;
  senderId: number | null;
  status: VerificationStatus;
  error: string | null;
}

export interface SenderRepository {
  getConfig(): Promise<SenderConfig>;
  updateConfig(input: {
    displayName: string;
    senderEmail: string;
    replyToEmail: string;
    sendingDomain: string;
  }): Promise<SenderConfig>;
  saveVerification(input: SenderVerification): Promise<SenderConfig>;
}

export class SenderError extends Error {
  constructor(public readonly statusCode: number, message: string) {
    super(message);
    this.name = "SenderError";
  }
}

type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

function validEmail(value: string): boolean {
  return value.length <= 320 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function validDomain(value: string): boolean {
  if (value.length > 253 || value.includes("@") || value.includes("/") || value.includes(" ")) return false;
  return value.split(".").every((label) =>
    label.length > 0 && label.length <= 63 && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label)
  );
}

export class SenderService {
  constructor(
    private readonly repository: SenderRepository,
    private readonly brevoApiKey?: string,
    private readonly fetcher: FetchLike = fetch
  ) {}

  getConfig(): Promise<SenderConfig> {
    return this.repository.getConfig();
  }

  async updateConfig(input: SenderConfigInput): Promise<SenderConfig> {
    if (typeof input.displayName !== "string"
      || typeof input.senderEmail !== "string"
      || typeof input.sendingDomain !== "string"
      || (input.replyToEmail !== undefined && typeof input.replyToEmail !== "string")) {
      throw new SenderError(400, "Sender settings must be text values.");
    }
    const displayName = input.displayName.trim();
    const senderEmail = input.senderEmail.trim().toLowerCase();
    const replyToEmail = (input.replyToEmail ?? "").trim().toLowerCase();
    const sendingDomain = input.sendingDomain.trim().toLowerCase().replace(/\.$/, "");

    if (!displayName || displayName.length > 70 || /[\r\n\u0000-\u001f]/.test(displayName)) {
      throw new SenderError(400, "Enter a sender name between 1 and 70 characters.");
    }
    if (!validEmail(senderEmail)) {
      throw new SenderError(400, "Enter a valid sender email address.");
    }
    if (replyToEmail && !validEmail(replyToEmail)) {
      throw new SenderError(400, "Enter a valid Reply-To email address.");
    }
    if (!validDomain(sendingDomain)) {
      throw new SenderError(400, "Enter a valid sending domain.");
    }
    if (senderEmail.split("@")[1] !== sendingDomain) {
      throw new SenderError(400, "The sender email domain must match the sending domain.");
    }

    return this.repository.updateConfig({
      displayName,
      senderEmail,
      replyToEmail,
      sendingDomain
    });
  }

  async refreshVerification(): Promise<SenderConfig> {
    const config = await this.repository.getConfig();
    if (!config.sender_email || !config.sending_domain) {
      return this.repository.saveVerification({
        domainVerified: false,
        senderVerified: false,
        senderId: null,
        status: "incomplete",
        error: "Configure the sender email and sending domain first."
      });
    }
    if (!this.brevoApiKey) {
      return this.repository.saveVerification({
        domainVerified: false,
        senderVerified: false,
        senderId: null,
        status: "unavailable",
        error: "The Brevo API key is not configured on the server."
      });
    }

    try {
      const headers = { accept: "application/json", "api-key": this.brevoApiKey };
      const domainUrl = `https://api.brevo.com/v3/senders/domains/${encodeURIComponent(config.sending_domain)}`;
      const [domainResponse, sendersResponse] = await Promise.all([
        this.fetcher(domainUrl, { headers }),
        this.fetcher("https://api.brevo.com/v3/senders", { headers })
      ]);

      if ((!domainResponse.ok && domainResponse.status !== 404) || !sendersResponse.ok) {
        const statusCode = !domainResponse.ok && domainResponse.status !== 404
          ? domainResponse.status
          : sendersResponse.status;
        return this.repository.saveVerification({
          domainVerified: false,
          senderVerified: false,
          senderId: null,
          status: "unavailable",
          error: `Brevo verification could not be checked (HTTP ${statusCode}).`
        });
      }

      const domain = domainResponse.ok
        ? await domainResponse.json() as { domain?: string; authenticated?: boolean; verified?: boolean }
        : null;
      const senders = await sendersResponse.json() as {
        senders?: Array<{ id?: number; email?: string; active?: boolean }>;
      };

      const sender = senders.senders?.find(
        (item) => item.email?.toLowerCase() === config.sender_email.toLowerCase()
      );

      const domainMatches = domain?.domain?.toLowerCase() === config.sending_domain.toLowerCase();
      const domainVerified = domainMatches && domain?.verified === true && domain?.authenticated === true;
      const senderVerified = sender?.active === true;
      const errors: string[] = [];
      if (!domainMatches) errors.push("The sending domain is not registered in Brevo.");
      else if (!domainVerified) errors.push("The sending domain is not both verified and authenticated in Brevo.");
      if (!sender) errors.push("The sender address is not registered in Brevo.");
      else if (!senderVerified) errors.push("The sender address is not active/verified in Brevo.");

      return this.repository.saveVerification({
        domainVerified,
        senderVerified,
        senderId: typeof sender?.id === "number" ? sender.id : null,
        status: domainVerified && senderVerified ? "verified" : "incomplete",
        error: errors.length ? errors.join(" ") : null
      });
    } catch {
      return this.repository.saveVerification({
        domainVerified: false,
        senderVerified: false,
        senderId: null,
        status: "unavailable",
        error: "Brevo could not be reached. Verification status is unknown."
      });
    }
  }

  async assertReadyForSend(): Promise<SenderConfig> {
    const config = await this.repository.getConfig();
    if (config.verification_status !== "verified"
      || !config.domain_verified
      || !config.sender_verified) {
      throw new SenderError(409, "Sending is disabled until the sender domain and sender address are verified in Brevo.");
    }
    return config;
  }

  /**
   * Restricted test sends may use a Brevo-verified sender on a free email domain.
   * Brevo can rewrite the visible From address when the domain is unauthenticated.
   * Live sending continues to require assertReadyForSend().
   */
  async assertReadyForTestSend(): Promise<SenderConfig> {
    const config = await this.repository.getConfig();
    if (!config.sender_verified || config.brevo_sender_id === null) {
      throw new SenderError(409, "Verify the sender address in Brevo before sending a test email.");
    }
    return config;
  }
}

export interface BrevoRecipient {
  email: string;
  name?: string;
}

export function buildBrevoTransactionalPayload(input: {
  sender: SenderConfig;
  recipients: BrevoRecipient[];
  subject: string;
  textContent: string;
  replyToEmail?: string;
  correlationId?: string;
}) {
  if (input.recipients.length !== 1) {
    throw new SenderError(400, "Exactly one recipient is allowed per Brevo message request.");
  }
  const replyToEmail = input.replyToEmail?.trim().toLowerCase() || input.sender.reply_to_email;
  if (!isValidRecipientEmail(replyToEmail)) {
    throw new SenderError(400, "A valid per-send Reply-To address is required.");
  }

  return {
    sender: {
      name: input.sender.display_name,
      email: input.sender.sender_email
    },
    to: input.recipients.map((recipient) => ({
      email: recipient.email,
      ...(recipient.name ? { name: recipient.name } : {})
    })),
    subject: input.subject,
    textContent: input.textContent,
    replyTo: { email: replyToEmail },
    ...(input.correlationId ? { headers: { "X-Mailin-custom": `simple-mailer-attempt:${input.correlationId}` } } : {})
  };
}
