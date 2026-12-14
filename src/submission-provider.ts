export interface SubmissionRecipient {
  email: string;
  name?: string;
  occurrenceKey?: string;
  contactId?: string | null;
}

export interface ProviderSubmissionResult {
  recipient: string;
  state: "accepted" | "failed" | "unknown";
  providerMessageId: string | null;
  reason: string | null;
}

export interface SubmissionProvider {
  assertRecipientsAllowed(recipients: SubmissionRecipient[]): SubmissionRecipient[];
  submit(input: {
    recipients: SubmissionRecipient[];
    subject: string;
    textContent: string;
    htmlContent?: string;
    replyToEmail: string;
    correlationId?: string;
    quotaScope?: string;
  }): Promise<ProviderSubmissionResult[]>;
}
