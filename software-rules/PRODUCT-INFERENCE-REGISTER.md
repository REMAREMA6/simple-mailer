# Simple Mailer — product inference register

**Purpose:** Record only those Simple Mailer rules needed to close gaps in the 14-capability map where the frozen reference evidence is insufficient. These are justified product inferences, not observations of any reference application.

**Evidence boundary:** Six reference applications remain frozen. Do not add applications, captures or source investigations. Use existing runtime evidence first, source-derived evidence second, and these labelled inferences only for the remaining gaps.

## Inference record format

Each record states the product rule, why it is needed, the existing evidence that motivates it, assumptions and limitations. These records do not change the status or contents of the reference captures.

## SM-INF-BULK-COMPOSE-001 — One shared composition, one recipient-specific submission

- **Gap:** The JMAP browser harness proves that a saved subject/body template can populate both individual and bulk composition consumers. Smart-Mass-Mailer proves one separate SMTP message per recipient. Neither demonstrates the complete Simple Mailer flow end-to-end.
- **Inferred rule:** A bulk compose operation owns one shared subject and body for a selected recipient set. On submission, the system creates a separate recipient-specific message for each eligible address, with only that recipient in the visible To field; other recipients must not be exposed to one another. The same editable subject/body may originate from a saved template.
- **Grounding:** `JMAP-RULE-ITEM8-REUSE`, `JMAP-OBS-ITEM8-BULK`, `SMM-RULE-001`, `SMM-OBS-001`, `IRIS-SRC-MESSAGE-BUILD-001`.
- **Assumptions:** Personal bulk email means the same message content is sent independently to multiple recipients; per-recipient personalization is outside the current scope unless separately approved.
- **Confidence:** High for one-recipient-per-message privacy; medium for the shared-composition integration because no captured real bulk-send consumer exercised the entire path.
- **Limitations:** Does not choose provider, batch size, pacing, scheduling or personalization syntax.

## SM-INF-RECIPIENT-VALIDATION-001 — Normalize, validate, deduplicate and report recipients

- **Gap:** Iris demonstrates extraction, normalization, invalid-address exclusion and duplicate removal. Smart-Mass-Mailer demonstrates that malformed/blank rows can crash a batch and exact duplicates can be sent twice. Roundcube demonstrates rejecting an empty recipient set and parsing/validating message recipients.
- **Inferred rule:** Before a bulk send is created, normalize surrounding whitespace and common address wrappers, validate each address, and deduplicate case-insensitively while preserving the first valid occurrence and original display order. Invalid entries must be reported and excluded; they must not crash the whole import or be silently sent. If no eligible recipients remain, block submission with a clear explanation. Show the user counts and the addresses excluded as invalid or duplicate before sending.
- **Grounding:** `IRIS-RT-IMPORT-001`, `IRIS-RT-DOCX-001`, `IRIS-SRC-IMPORT-VALIDATION-001`, `SMM-RULE-005`, `SMM-RULE-006`, `RC-RULE-BUSINESS-RECIPIENT-REQUIRED-001`, `RC-SRC-BUSINESS-001`.
- **Assumptions:** Email-address equality for duplicate detection is case-insensitive after normalization. Preserve the first occurrence rather than silently reordering.
- **Confidence:** High.
- **Limitations:** This is a product policy inferred from the safer captured behaviour; it is not a claim that every reference follows it. The exact supported import file types remain an owner/implementation decision.

## SM-INF-PROVIDER-STATUS-001 — Separate submission acceptance from delivery

- **Gap:** The captures use local SMTP sinks and demonstrate protocol acceptance, rejection, timeout and ambiguous acceptance. They do not establish real provider delivery or provider event semantics.
- **Inferred rule:** Model at least three distinct outcomes: submission not accepted/failed, submission accepted by the provider, and delivery confirmed only when the selected provider supplies an authoritative delivery event. A successful API/SMTP submission response must never be labelled “delivered”. When the outcome is ambiguous, mark it unknown/pending reconciliation rather than automatically retrying.
- **Grounding:** `RC-RULE-INDIVIDUAL-SEND-001`, `RC-RULE-SMTP-4XX-5XX-001`, `RC-RULE-SMTP-TIMEOUT-001`, `RC-RULE-SMTP-AMBIGUOUS-ACCEPTANCE-001`, `CYPHT-SRC-SMTP-TRANSACTION-001`, and the existing SendGrid example at `Reverse Engineering Workspace/research/provider-contracts/sendgrid-example.md`.
- **Assumptions:** The selected provider can expose at least a submission result. Delivery confirmation depends on the provider's actual event capabilities.
- **Confidence:** High for the distinction between acceptance and delivery; low for any specific provider event name or guarantee until provider selection.
- **Limitations:** Provider choice, credentials, sender verification, webhook authentication and provider-specific retry rules remain owner decisions.

## SM-INF-BULK-OUTCOME-001 — Per-recipient progress and terminal outcomes

- **Gap:** Iris demonstrates progress callbacks, per-recipient results, abort and cancellation; SMM demonstrates sequential completion and partial failure. No evidence defines a unified Simple Mailer UI outcome.
- **Inferred rule:** Track each recipient independently through queued, submitting, accepted, failed or not-attempted states. Aggregate these into total, completed, failed and remaining counts. A batch may finish partially; preserve successful recipient outcomes when a later recipient fails. Cancellation stops future submissions but must not rewrite already accepted outcomes. Display the failure reason where available.
- **Grounding:** `IRIS-RT-BULK-CONTROL-001`, `IRIS-OBS-BULK-TESTS`, `IRIS-SRC-BULK-OUTCOME-001`, `IRIS-SRC-GUI-WORKER-001`, `SMM-RULE-002`, `SMM-RULE-004`.
- **Assumptions:** The batch is sequential initially; concurrency is not required by the agreed scope.
- **Confidence:** High.
- **Limitations:** Does not set throughput, batch size, pacing or automatic retry policy.

## SM-INF-IDEMPOTENT-RECOVERY-001 — Never blindly resend an ambiguous recipient

- **Gap:** Roundcube's lost-final-ack test produced a duplicate after manual retry; SMM restart from the original row duplicated a previously accepted message. SMM's manual start-row resume avoids the earlier recipient only when the operator correctly chooses the cursor; no durable checkpoint exists.
- **Inferred rule:** Assign a stable send-operation identifier and a unique recipient-attempt record before submission. Persist recipient outcomes. On restart, resume only recipients known not to have been accepted. If a submission outcome is ambiguous, mark it unknown and require reconciliation or an explicit operator decision; do not blindly resubmit it. A retry must be scoped to failed/not-attempted recipients and retain the original batch identity.
- **Grounding:** `RC-RULE-SMTP-AMBIGUOUS-ACCEPTANCE-001`, `RC-OBS-SMTP-AMBIGUOUS-DUPLICATE-RUN7`, `SMM-RULE-BULK-RECOVERY-RESTART-DUPLICATE`, `SMM-RULE-BULK-RECOVERY-MANUAL-RESUME`, `SMM-SRC-002`.
- **Assumptions:** A stable local operation key prevents duplicate work within Simple Mailer's own persistence boundary. It cannot guarantee exactly-once delivery across an external SMTP/provider boundary that does not support idempotency keys.
- **Confidence:** High for the need to prevent blind retry; medium for the precise reconciliation mechanism until provider selection.
- **Limitations:** Do not claim exactly-once delivery. A provider may accept a message even when the client does not receive acknowledgement.

## SM-INF-SUPPRESSION-001 — Exclude suppressed recipients before every send

- **Gap:** None of the frozen captures establishes an unsubscribe/suppression workflow.
- **Inferred rule:** Maintain a persistent suppression set keyed by normalized email address. Before individual or bulk submission, exclude any matching suppressed address. A suppressed recipient must not be reintroduced by paste/import or template reuse. Explain that the address was excluded without exposing other recipients. Record the suppression decision with the send attempt so that a later retry cannot bypass it. Removal from suppression requires an explicit, auditable user action; a bulk import must never silently clear suppression.
- **Grounding:** This rule is driven by the user's explicit Simple Mailer capability requirement (suppression and unsubscribe compliance), plus the existing recipient normalization/validation patterns in `IRIS-SRC-IMPORT-VALIDATION-001` and `RC-SRC-BUSINESS-001`. No reference evidence is claimed for unsubscribe enforcement.
- **Assumptions:** A simple address-level suppression list is sufficient for the agreed minimal scope; this is not a full marketing-consent or subscriber-management platform.
- **Confidence:** Medium. The requirement is explicit, but detailed legal, jurisdictional and operational policy has not been specified.
- **Limitations / owner decision:** The owner must decide how unsubscribe requests enter the list (manual entry, provider event, or both), retention/deletion policy and any jurisdiction-specific notices. Do not infer legal compliance from implementing this technical check alone.

## SM-INF-SEND-HISTORY-001 — Minimal durable send history

- **Gap:** Roundcube Sent proves mailbox copies for individual messages; Iris exposes logs and per-recipient result structures; SMM prints console outcomes. No frozen evidence demonstrates a durable unified Simple Mailer bulk history.
- **Inferred rule:** Persist a compact record for each send operation and each recipient: operation ID, created/submitted timestamps, recipient address, subject snapshot, outcome state, provider/message reference when available, and a concise failure/unknown reason. Provide a simple history view sufficient to confirm what was attempted and troubleshoot partial batches. Do not label provider acceptance as delivery. Keep the history independent of whether a Sent-folder copy exists.
- **Grounding:** `RC-RULE-SENT-LIST-001`, `IRIS-RT-BULK-CONTROL-001`, `IRIS-SRC-BULK-OUTCOME-001`, `IRIS-SRC-GUI-WORKER-001`, `SMM-RULE-002`.
- **Assumptions:** “Minimal” means operational confirmation and troubleshooting, not analytics or campaign reporting.
- **Confidence:** Medium-high.
- **Limitations:** Retention period, export, search filters and provider event enrichment remain unspecified and are not added to scope.

## Rule disposition

| Inference ID | Capability | Disposition |
|---|---:|---|
| SM-INF-BULK-COMPOSE-001 | 4 | Completes shared composition semantics; end-to-end send integration remains to be implemented and tested. |
| SM-INF-RECIPIENT-VALIDATION-001 | 3, 10 | Completes safe recipient import/validation policy; supported file format remains undecided. |
| SM-INF-PROVIDER-STATUS-001 | 9, 11, 14 | Defines neutral status semantics; provider-specific contract awaits owner selection. |
| SM-INF-BULK-OUTCOME-001 | 11 | Completes per-recipient progress and partial-outcome model. |
| SM-INF-IDEMPOTENT-RECOVERY-001 | 12 | Completes safe recovery requirement without claiming exactly-once external delivery. |
| SM-INF-SUPPRESSION-001 | 13 | Establishes minimum technical suppression behaviour; legal/operational policy remains owner-controlled. |
| SM-INF-SEND-HISTORY-001 | 14 | Completes minimal durable history requirement without analytics scope creep. |

## Explicit non-goals

These inferences do not add newsletters, campaigns, CRM, marketing automation, subscriber acquisition, segmentation, RSS campaigns, analytics dashboards, scheduling or advanced personalization.
