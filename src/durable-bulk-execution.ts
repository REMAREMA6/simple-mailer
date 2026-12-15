import type { ProviderSubmissionResult, SubmissionProvider } from "./submission-provider.js";
import { isValidRecipientEmail, normalizeRecipientAddress } from "./recipients.js";
import type { UnsubscribeService } from "./unsubscribe-service.js";
import {
  PostgresSendOperationRepository,
  type SendOperationRecord,
  type SendOperationSummary,
  type ProviderEventRecord,
  type OperationalSummary
} from "./send-operation-repository.js";

export interface BulkExecutionResult {
  operation: SendOperationRecord;
  progress: Record<string, number>;
  stopReason: "idle" | "cancelled" | "quota_exhausted" | "unknown_reconciliation_required" | "suppressed" | "batch_limit";
}

/**
 * Resumable, bounded worker. It claims one recipient occurrence at a time,
 * reserves quota before provider access, and never requeues an ambiguous send.
 * Recovery favors an explicit unknown outcome over a duplicate provider submission.
 * Both the dedicated bulk API and the restricted test-send route use this worker.
 */
export class DurableBulkExecutionService {
  constructor(
    private readonly provider: SubmissionProvider,
    private readonly operations: PostgresSendOperationRepository,
    private readonly dailyLimit: number,
    private readonly unsubscribe: Pick<UnsubscribeService, "issueForAttempt">,
    private readonly leaseSeconds = 120,
    private readonly quotaScope = "global"
  ) {
    if (!Number.isSafeInteger(dailyLimit) || dailyLimit < 1) {
      throw new Error("A positive daily sending quota is required.");
    }
    if (!/^[A-Za-z0-9._:-]{1,128}$/.test(quotaScope)) throw new Error("A valid daily quota scope is required.");
  }

  private async resolveDailyLimit(): Promise<number> {
    return this.dailyLimit;
  }

  async create(input: { recipients: Array<{ email: string; name?: string; occurrenceKey?: string; contactId?: string | null }>; subject: string; textContent: string; replyToEmail: string; includeUnsubscribeLink?: boolean }): Promise<SendOperationRecord> {
    const recipients = this.provider.assertRecipientsAllowed(input.recipients);
    const suppressed = await this.operations.findSuppressedRecipients(recipients.map((recipient) => recipient.email));
    if (suppressed.length) throw new Error("The operation contains one or more suppressed recipients.");
    const replyToEmail = normalizeRecipientAddress(input.replyToEmail);
    if (!isValidRecipientEmail(replyToEmail)) throw new Error("A valid Reply-To address is required.");
    return this.operations.createOperation({
      subject: input.subject,
      bodyText: input.textContent,
      replyToEmail,
      includeUnsubscribeLink: input.includeUnsubscribeLink === true,
      recipients: recipients.map((recipient, index) => ({
        email: recipient.email,
        ...(input.recipients[index]?.occurrenceKey ? { occurrenceKey: input.recipients[index]!.occurrenceKey } : {}),
        ...(input.recipients[index]?.contactId ? { contactId: input.recipients[index]!.contactId } : {})
      }))
    });
  }

  async processRunnableOperations(
    workerId: string,
    operationLimit = 10,
    batchLimit = 100
  ): Promise<Array<{ operationId: string; status: "processed" | "error"; result?: BulkExecutionResult }>> {
    const operationIds = await this.operations.listRunnableOperations(operationLimit);
    const results: Array<{ operationId: string; status: "processed" | "error"; result?: BulkExecutionResult }> = [];
    for (const operationId of operationIds) {
      try {
        const result = await this.execute(operationId, workerId, batchLimit);
        results.push({ operationId, status: "processed", result });
      } catch {
        // Isolate failures to one operation; the repository's leases and persisted state govern safe recovery.
        results.push({ operationId, status: "error" });
      }
    }
    return results;
  }

  async getOperationalSummary(): Promise<OperationalSummary> {
    return this.operations.getOperationalSummary();
  }

  async list(limit = 50): Promise<SendOperationSummary[]> {
    return this.operations.listOperations(limit);
  }

  async get(operationId: string): Promise<{
    operation: SendOperationRecord | null;
    progress: Record<string, number>;
    providerEvents: ProviderEventRecord[];
  }> {
    const operation = await this.operations.getOperation(operationId);
    if (!operation) return { operation: null, progress: {}, providerEvents: [] };
    const providerEvents = await this.operations.getOperationEvents(operation.attempts.map((attempt) => attempt.id));
    return { operation, progress: await this.operations.getProgress(operationId), providerEvents };
  }

  async execute(operationId: string, workerId: string, batchLimit = 100): Promise<BulkExecutionResult> {
    if (!Number.isSafeInteger(batchLimit) || batchLimit < 1 || batchLimit > 500) {
      throw new Error("The worker batch limit must be between 1 and 500.");
    }
    let processed = 0;
    let stopReason: BulkExecutionResult["stopReason"] = "idle";
    const dailyLimit = await this.resolveDailyLimit();
    const rotatingProvider = this.provider as SubmissionProvider & {
      getQuotaScopes?: () => Promise<string[]>;
    };
    const quotaScopes = rotatingProvider.getQuotaScopes
      ? await rotatingProvider.getQuotaScopes()
      : null;

    while (processed < batchLimit) {
      let claim: Awaited<ReturnType<PostgresSendOperationRepository["claimNextAttempt"]>> | null = null;
      let selectedQuotaScope = this.quotaScope;
      if (quotaScopes) {
        let lastKind: "idle" | "quota_exhausted" | "cancelled" | "unknown_reconciliation_required" | "suppressed" = "idle";
        let claimed = false;
        for (const scope of quotaScopes) {
          const candidate = await this.operations.claimNextAttempt(
            operationId, workerId, dailyLimit, this.leaseSeconds, scope
          );
          if (candidate.kind === "claimed") {
            selectedQuotaScope = scope;
            claim = candidate;
            claimed = true;
            break;
          }
          lastKind = candidate.kind;
          if (candidate.kind !== "quota_exhausted" && candidate.kind !== "idle") break;
        }
        if (!claimed) {
          stopReason = lastKind;
          break;
        }
      } else {
        claim = await this.operations.claimNextAttempt(
          operationId, workerId, dailyLimit, this.leaseSeconds, this.quotaScope
        );
      }
      if (!claim || claim.kind !== "claimed") {
        stopReason = claim?.kind ?? stopReason;
        break;
      }

      const operation = await this.operations.getOperation(operationId);
      if (!operation) throw new Error("The send operation was not found.");
      let result: ProviderSubmissionResult;
      try {
        if (await this.operations.isSuppressed(claim.attempt.recipient_email)) {
          await this.operations.markClaimedNotAttempted(operationId, claim.attempt.id, "Recipient became suppressed before provider submission.");
          processed += 1;
          continue;
        }
        const unsubscribeUrl = operation.include_unsubscribe_link !== false
          ? await this.unsubscribe.issueForAttempt(claim.attempt.id, claim.attempt.recipient_email)
          : null;
        const escapedBody = operation.body_snapshot.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;").replace(/'/g, "&#39;");
        const escapedUnsubscribeUrl = unsubscribeUrl?.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
        const htmlContent = escapedBody.replace(/\r?\n/g, "<br>") + (escapedUnsubscribeUrl
          ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-top:24px"><tr><td bgcolor="#374151" style="border-radius:6px"><a href="${escapedUnsubscribeUrl}" style="display:inline-block;padding:10px 18px;font-family:Arial,sans-serif;font-size:13px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px">Unsubscribe</a></td></tr></table>`
          : "");
        const textContent = operation.body_snapshot + (unsubscribeUrl ? `\n\nUnsubscribe: ${unsubscribeUrl}` : "");
        const results = await this.provider.submit({
          recipients: [{ email: claim.attempt.recipient_email }],
          subject: operation.subject_snapshot,
          textContent,
          htmlContent,
          replyToEmail: operation.reply_to_email_snapshot ?? "",
          correlationId: claim.attempt.id,
          quotaScope: selectedQuotaScope
        });
        const firstResult = results[0];
        if (!firstResult) throw new Error("The provider returned no recipient outcome.");
        result = firstResult;
      } catch {
        // Errors thrown before a provider response are recorded as failed only
        // when the provider adapter guarantees no request was accepted. Network
        // ambiguity is normalized to 'unknown' by the active SMTP submission adapter.
        result = {
          recipient: claim.attempt.recipient_email,
          state: "failed",
          providerMessageId: null,
          reason: "Submission was rejected before a provider outcome was returned."
        };
      }

      const recorded = await this.operations.recordOutcome({
        operationId,
        attemptId: claim.attempt.id,
        state: result.state,
        providerMessageId: result.providerMessageId,
        reason: result.reason
      });
      if (!recorded) throw new Error("The claimed recipient outcome could not be persisted.");
      processed += 1;
    }

    if (stopReason === "quota_exhausted" || stopReason === "cancelled" ||
        stopReason === "unknown_reconciliation_required" || stopReason === "suppressed" || processed > 0) {
      await this.operations.finalizeOperation(operationId);
    }
    const operation = await this.operations.getOperation(operationId);
    if (!operation) throw new Error("The send operation was not found.");
    return {
      operation,
      progress: await this.operations.getProgress(operationId),
      stopReason: processed >= batchLimit ? "batch_limit" : stopReason
    };
  }

  async cancel(operationId: string): Promise<boolean> {
    return this.operations.cancelOperation(operationId);
  }
}
