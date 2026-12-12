# Simple Mailer — Implementation Outcomes Register

**Status:** Architecture proposal for owner review  
**Owner:** Product owner  
**Architectural boundary:** Outcomes describe observable system properties and guarantees. They are not developer task checklists or implementation instructions.  
**Evidence boundary:** Product rules and accepted inferences remain distinct from reference observations. Nothing here claims the proposed system is already implemented.

## Outcome O-001 — Single-user outbound-only product boundary

Simple Mailer supports one user and outbound email workflows only. Individual sending remains available alongside bulk sending. There is no in-app inbox, inbound-email processing, reply display, reply tracking, Gmail/Yahoo integration or multi-user collaboration.

**Acceptance evidence:** Product scope and navigation contain no inbound/reply-management workflow; every send can set its own Reply-To value.

**Authority:** PM-SM-001, PM-SM-002, PM-SM-015.

## Outcome O-002 — Durable recipient and template foundations

CSV imports become named reusable groups. Users can derive subsets and combined groups without modifying source groups. Named subject/body templates can populate individual and bulk compositions without changing the saved template.

**Acceptance evidence:** Import/group/template persistence tests; derived groups remain independent; template application changes only the active composition.

**Authority:** PM-SM-004 through PM-SM-009; existing capability coverage for templates and reuse.

## Outcome O-003 — Explicit privacy-preserving bulk delivery

Each bulk operation stores the selected delivery mode and immutable composition/recipient snapshot. Individual mode creates one recipient-specific submission per eligible address. BCC mode uses blind-copy addressing and does not expose recipients in visible fields. Reply-To is per send.

**Acceptance evidence:** Provider request contract tests prove recipient isolation for individual mode and no visible recipient leakage for BCC mode.

**Authority:** PM-SM-012, PM-SM-014; SM-INF-BULK-COMPOSE-001.

## Outcome O-004 — Mandatory recipient policy and suppression enforcement

Every send path applies the same normalization, validation and suppression policy before submission. Duplicate exclusion follows the user's explicit confirmation. Suppressed addresses remain excluded when re-imported, pasted, selected through groups or retried.

**Acceptance evidence:** Tests cover import, direct entry, group selection, individual send, bulk send and retry; suppression cannot be bypassed by any path.

**Authority:** PM-SM-006, PM-SM-009; SM-INF-RECIPIENT-VALIDATION-001; SM-INF-SUPPRESSION-001.

## Outcome O-005 — Durable operation and per-recipient execution state

Every send operation and recipient attempt has stable identity and persisted state before external submission. Partial successes remain recorded. Cancellation prevents future submissions without rewriting accepted outcomes. Initial execution is sequential.

**Acceptance evidence:** Restart and partial-failure tests prove accepted attempts are preserved and only known-not-accepted recipients are eligible for resume.

**Authority:** SM-INF-BULK-OUTCOME-001; SM-INF-IDEMPOTENT-RECOVERY-001.

## Outcome O-006 — Honest provider outcome semantics

Brevo is the selected outbound provider. Provider acceptance, failure, authoritative delivery confirmation and unknown outcomes remain distinct. An ambiguous result is never silently converted into failure or success and is never blindly retried. Exactly-once external delivery is not promised.

**Acceptance evidence:** Adapter contract tests cover accepted, rejected, timeout/ambiguous and provider-confirmed delivery cases; UI labels match persisted evidence.

**Authority:** PM-SM-010, PM-SM-011; SM-INF-PROVIDER-STATUS-001; SM-INF-IDEMPOTENT-RECOVERY-001.

## Outcome O-007 — Durable operational send history

The system preserves an operation-level record and recipient-level outcomes, including identifiers, timestamps, recipient, subject snapshot, provider reference where available, state and concise failure/unknown reason. This history exists independently of Sent-folder copies.

**Acceptance evidence:** History remains available after restart and accurately represents partial batches and unknown outcomes.

**Authority:** SM-INF-SEND-HISTORY-001.

## Outcome O-008 — Evidence and policy provenance remain auditable

Architecture and implementation records distinguish PM-authored requirements, accepted product inferences, source-derived rules, runtime observations and implementation verification. A declared contract is never represented as proof of runtime behavior. Research scope remains frozen to the six references.

**Acceptance evidence:** Each requirement and architectural decision identifies its source class; completion claims cite runtime verification rather than intended behavior alone.

**Authority:** Software Rules classification/core; approved product-management and inference registers.

## Open owner decisions (not blockers to these architecture outcomes)

- CSV encoding and maximum size.
- Suppression intake methods, retention/deletion and jurisdiction-specific notices.
- Concrete persistence/hosting stack.
- Actual Brevo account capabilities, event contract and idempotency support.

These decisions must be resolved before the implementation outcome that depends on them is selected. No legal-compliance or exactly-once guarantee is implied.
