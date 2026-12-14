import { isValidRecipientEmail, normalizeRecipientAddress } from "./recipients.js";
import type { ProviderSubmissionResult, SubmissionRecipient } from "./submission-provider.js";
import type { SenderService } from "./sender.js";
import type { GmailCredentialRepository } from "./gmail-credential-repository.js";
import { GmailSmtpError, type GmailSmtpService } from "./gmail-smtp.js";

export class GmailSubmissionService {
  constructor(
    private readonly accountId: () => string | null,
    private readonly credentials: Pick<GmailCredentialRepository, "get">,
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
    const [credentials, sender] = await Promise.all([
      this.credentials.get(accountId),
      this.sender.getConfig()
    ]);
    if (!credentials) throw new GmailSmtpError("Connect your Gmail account in Settings before sending.");
    if (sender.sender_email.trim().toLowerCase() !== credentials.email) {
      throw new GmailSmtpError("Your From email must match the Gmail account connected in Settings.");
    }
    const replyToEmail = normalizeRecipientAddress(input.replyToEmail || sender.reply_to_email);
    if (!isValidRecipientEmail(replyToEmail)) throw new GmailSmtpError("Add a valid Reply-To email address in Settings.");
    if (!sender.display_name.trim()) throw new GmailSmtpError("Add your sender name in Settings before sending.");

    const recipients = this.assertRecipientsAllowed(input.recipients);
    const results: ProviderSubmissionResult[] = [];
    for (const recipient of recipients) {
      try {
        const sent = await this.smtp.sendOne(credentials, {
          fromName: sender.display_name,
          fromEmail: sender.sender_email,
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
