import {
  BrevoSubmissionError,
  BrevoSubmissionService,
  type ProviderSubmissionResult
} from "./brevo-submission.js";
import type { BrevoRecipient } from "./sender.js";
import {
  PostgresSendOperationRepository,
  type SendOperationRecord
} from "./send-operation-repository.js";

export interface DurableTestRecipient extends BrevoRecipient {
  occurrenceKey?: string;
  contactId?: string | null;
}

export interface DurableTestSubmissionInput {
  recipients: DurableTestRecipient[];
  subject: string;
  textContent: string;
  replyToEmail: string;
}

export class DurableBrevoSubmissionService {
  constructor(
    private readonly provider: BrevoSubmissionService,
    private readonly operations: PostgresSendOperationRepository,
    private readonly enabled: boolean
  ) {}

  async submit(input: DurableTestSubmissionInput): Promise<{
    operation: SendOperationRecord;
    results: ProviderSubmissionResult[];
  }> {
    if (!this.enabled) {
      throw new BrevoSubmissionError(503, "Test sending is disabled on this service.");
    }

    const state: { operation: SendOperationRecord | null } = { operation: null };
    const results = await this.provider.submit({
      recipients: input.recipients,
      subject: input.subject,
      textContent: input.textContent,
      replyToEmail: input.replyToEmail
    }, {
      onPrepared: async (preparedRecipients) => {
        state.operation = await this.operations.createOperation({
          subject: input.subject,
          bodyText: input.textContent,
          replyToEmail: input.replyToEmail,
          recipients: preparedRecipients.map((recipient, index) => ({
            email: recipient.email,
            ...(input.recipients[index]?.occurrenceKey
              ? { occurrenceKey: input.recipients[index]!.occurrenceKey }
              : {}),
            ...(input.recipients[index]?.contactId
              ? { contactId: input.recipients[index]!.contactId }
              : {})
          }))
        });
      },
      beforeRecipient: async (_recipient, index) => {
        const current = state.operation;
        const attempt = current?.attempts[index];
        if (!current || !attempt || !await this.operations.markSubmitting(current.id, attempt.id)) {
          throw new Error("The recipient attempt could not be claimed for submission.");
        }
      },
      afterRecipient: async (result, index) => {
        const current = state.operation;
        const attempt = current?.attempts[index];
        if (!current || !attempt) {
          throw new Error("The recipient attempt could not be found after submission.");
        }
        const recorded = await this.operations.recordOutcome({
          operationId: current.id,
          attemptId: attempt.id,
          state: result.state,
          providerMessageId: result.providerMessageId,
          reason: result.reason
        });
        if (!recorded) {
          throw new Error("The provider outcome could not be durably recorded.");
        }
      }
    });

    const current = state.operation;
    if (!current) throw new Error("The send operation was not durably created.");
    await this.operations.finalizeOperation(current.id);
    const persisted = await this.operations.getOperation(current.id);
    if (!persisted) throw new Error("The completed send operation could not be loaded.");
    return { operation: persisted, results };
  }
}
