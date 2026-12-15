// Sender selection is scoped to each durable execution so concurrent sends cannot share mutable sender state.
import { createHash } from "node:crypto";
import { isValidRecipientEmail, normalizeRecipientAddress } from "./recipients.js";
import type { ProviderSubmissionResult, SubmissionRecipient } from "./submission-provider.js";
import type { SenderService } from "./sender.js";
import type { GmailCredentialRepository, StoredGmailCredentials } from "./gmail-credential-repository.js";
import { GmailSmtpError, type GmailSmtpService } from "./gmail-smtp.js";

export class GmailSubmissionService {
  private readonly credentialByQuotaScope = new Map<string, StoredGmailCredentials>();

  constructor(
    private readonly accountId: () => string | null,
    private readonly credentials: Pick<GmailCredentialRepository, "list">,
    private readonly sender: Pick<SenderService, "getConfig">,
    private readonly smtp: Pick<GmailSmtpService, "sendOne">,
    private readonly quotaReader?: { getDailyQuotaUsage(scope: string): Promise<{ reservedCount: number; dailyLimit: number | null }> }
  ) {}

  async getQuotaUsage(dailyLimit = 480): Promise<Array<{ id: string; email: string; used: number; limit: number; percent: number }>> {
    const accountId = this.accountId();
    if (!accountId) throw new GmailSmtpError("Your account session has expired. Sign in again.");
    if (!Number.isSafeInteger(dailyLimit) || dailyLimit < 1) throw new GmailSmtpError("The Gmail daily quota is unavailable.");
    const credentials = await this.credentials.list(accountId);
    return Promise.all(credentials.map(async (credential) => {
      const scope = this.quotaScopeFor(accountId, credential.email);
      const usage = await this.quotaReader?.getDailyQuotaUsage(scope);
      const used = Math.min(dailyLimit, Math.max(0, usage?.reservedCount ?? 0));
      return {
        id: credential.id,
        email: credential.email,
        used,
        limit: dailyLimit,
        percent: Math.min(100, Math.round((used / dailyLimit) * 100))
      };
    }));
  }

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
    const credentials = await this.credentials.list(accountId);
    this.credentialByQuotaScope.clear();
    return credentials.map((credential) => {
      const scope = this.quotaScopeFor(accountId, credential.email);
      this.credentialByQuotaScope.set(scope, credential);
      return scope;
    });
  }

  private quotaScopeFor(accountId: string, email: string): string {
    const emailHash = createHash("sha256").update(email.toLowerCase()).digest("hex").slice(0, 32);
    return `gmail-${accountId}-${emailHash}`;
  }

  async submit(input: {
    recipients: SubmissionRecipient[];
    subject: string;
    textContent: string;
    htmlContent?: string;
    replyToEmail: string;
    correlationId?: string;
    quotaScope?: string;
  }): Promise<ProviderSubmissionResult[]> {
    const accountId = this.accountId();
    if (!accountId) throw new GmailSmtpError("Your account session has expired. Sign in again.");
    let credentials = input.quotaScope ? this.credentialByQuotaScope.get(input.quotaScope) : undefined;
    if (!credentials) {
      const availableCredentials = await this.credentials.list(accountId);
      credentials = input.quotaScope
        ? availableCredentials.find((item) => this.quotaScopeFor(accountId, item.email) === input.quotaScope)
        : availableCredentials[0];
      if (credentials && input.quotaScope) this.credentialByQuotaScope.set(input.quotaScope, credentials);
    }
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
          text: input.textContent,
          ...(input.htmlContent ? { html: input.htmlContent } : {})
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
