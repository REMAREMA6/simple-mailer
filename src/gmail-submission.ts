import { createHash } from "node:crypto";
import { isValidRecipientEmail, normalizeRecipientAddress } from "./recipients.js";
import type { ProviderSubmissionResult, SubmissionRecipient } from "./submission-provider.js";
import type { SenderService } from "./sender.js";
import type { GmailCredentialRepository, StoredGmailCredentials } from "./gmail-credential-repository.js";
import { GmailSmtpError, type GmailSmtpService } from "./gmail-smtp.js";

export class GmailSubmissionService {
  private availableCredentials: StoredGmailCredentials[] = [];
  private selectedCredentialId: string | null = null;
  private readonly credentialByQuotaScope = new Map<string, StoredGmailCredentials>();

  constructor(
    private readonly accountId: () => string | null,
    private readonly credentials: Pick<GmailCredentialRepository, "list">,
    private readonly sender: Pick<SenderService, "getConfig">,
    private readonly smtp: Pick<GmailSmtpService, "sendOne">
  ) {}

  assertRecipientsAllowed(recipients: SubmissionRecipient[]): SubmissionRecipient[] {
    if (!Array.isArray(recipients) || recipients.length < 1 || recipients.length > 5000) {
      throw new GmailSmtpError("Enter between 1 and 5000 recipients.");
    }
    return recipients.map((recipient) => {
      if (!recipient || typeof recipient.email !== "string") {
        throw new GmailSmtpError("Every recipient must have a valid email address.");
      }
      const email = normalizeRecipientAddress(recipient.email);
      if (!isValidRecipientEmail(email)) throw new GmailSmtpError("Every recipient must have a valid email address.");
      return { ...recipient, email, ...(recipient.name?.trim() ? { name: recipient.name.trim() } : {}) };
    });
  }

  async getQuotaScopes(): Promise<string[]> {
    const accountId = this.accountId();
    if (!accountId) throw new GmailSmtpError("Your account session has expired. Sign in again.");
    this.availableCredentials = await this.credentials.list(accountId);
    this.credentialByQuotaScope.clear();
    return this.availableCredentials.map((credential) => {
      const emailHash = createHash("sha256").update(credential.email.toLowerCase()).digest("hex").slice(0, 32);
      const scope = `gmail-${accountId}-${emailHash}`;
      this.credentialByQuotaScope.set(scope, credential);
      return scope;
    });
  }

  selectQuotaScope(scope: string): void {
    const accountId = this.accountId();
    const credential = this.credentialByQuotaScope.get(scope);
    if (!accountId || !credential) {
      throw new GmailSmtpError("The selected Gmail sender is not connected.");
    }
    this.selectedCredentialId = credential.id;
  }

  async submit(input: {
    recipients: SubmissionRecipient[];
    subject: string;
    textContent: string;
    htmlContent?: string;
    replyToEmail: string;
    correlationId?: string;
  }): Promise<ProviderSubmissionResult[]> {
    const accountId = this.accountId();
    if (!accountId) throw new GmailSmtpError("Your account session has expired. Sign in again.");
    if (!this.availableCredentials.length) {
      this.availableCredentials = await this.credentials.list(accountId);
    }
    const credentials = this.availableCredentials.find((item) => item.id === this.selectedCredentialId)
      ?? this.availableCredentials[0];
    if (!credentials) throw new GmailSmtpError("Connect at least one Gmail account in Settings before sending.");
    const sender = await this.sender.getConfig();
    const replyToEmail = normalizeRecipientAddress(input.replyToEmail || sender.reply_to_email);
    if (!isValidRecipientEmail(replyToEmail)) throw new GmailSmtpError("Add a valid Reply-To email address in Settings.");
    if (!sender.display_name.trim()) throw new GmailSmtpError("Add your sender name in Settings before sending.");

    const recipients = this.assertRecipientsAllowed(input.recipients);
    const results: ProviderSubmissionResult[] = [];
    for (const recipient of recipients) {
      try {
        const sent = await this.smtp.sendOne(credentials, {
          fromName: sender.display_name,
          fromEmail: credentials.email,
          replyToEmail,
          to: recipient.email,
          subject: input.subject,
          text: input.textContent
        });
        results.push({
          recipient: recipient.email,
          state: "accepted",
          providerMessageId: sent.messageId,
          reason: null
        });
      } catch (error) {
        results.push({
          recipient: recipient.email,
          state: "unknown",
          providerMessageId: null,
          reason: error instanceof Error
            ? "Gmail SMTP did not confirm whether this message was accepted. Check the sender's Sent folder before retrying."
            : "Gmail SMTP did not confirm the message outcome. Check the sender's Sent folder before retrying."
        });
      }
    }
    return results;
  }
}
