# Simple Mailer — Implementation Outcomes Register

**Status:** Revised architecture proposal for owner review (2026-12-12)  
**Owner:** Product owner  
**Boundary:** Outcomes describe observable system properties, not developer task checklists.  
**Evidence:** These are proposed contracts. Nothing here claims the system is implemented.

## Outcome order and dependencies

The dependency-respecting sequence is O-001, O-002, O-003/O-004, O-008, O-009, O-005/O-006, O-007, O-010, O-011, O-012 and O-013.

| Sequence | Outcome | Depends on |
|---|---|---|
| 1 | O-001 Authentication and single-account protection | — |
| 2 | O-002 Neon persistence foundation | — |
| 3 | O-003 Sender identity and authenticated domain | O-001, O-002 |
| 3 | O-004 Recipient/contact/group management and validation | O-001, O-002 |
| 4 | O-008 Unsubscribe and suppression enforcement | O-001, O-002 |
| 5 | O-009 Provider submission and truthful sent-item semantics | O-001–O-003, O-008 |
| 6 | O-005 Individual composition, preview and sending | O-001–O-004, O-008, O-009 |
| 6 | O-006 Drafts and templates | O-001, O-002 |
| 7 | O-007 Bulk composition, duplicate decisions and Reply-To | O-001–O-004, O-008, O-009 |
| 8 | O-010 Durable bulk execution and recipient states | O-002, O-008, O-009 |
| 9 | O-011 Crash recovery, concurrency exclusion and unknown reconciliation | O-002, O-009, O-010 |
| 10 | O-012 Operational send history | O-002, O-009–O-011 |
| 11 | O-013 Evidence provenance and policy verification | All outcomes |

## O-001 — Authentication and single-account protection

The application provisions one account through a deployment-only, one-time bootstrap. Email/password login is required for every application page, API and send/recovery route. There is no public registration. Passwords are stored as adaptive hashes; failed attempts are rate-limited; sessions use Secure, HttpOnly, SameSite cookies and can be invalidated.

**Acceptance evidence:** Unauthenticated access is rejected across page/API/send routes; bootstrap cannot create a second account or run again after completion; password hashes are verified; rate limits and cookie attributes are tested; logout invalidates the session.

**Authority:** Owner decision dated 2026-12-12; single-user boundary PM-SM-001.

## O-002 — Neon persistence foundation

Neon PostgreSQL is the durable source of truth for account, recipient, group, template, draft, sender, operation, recipient attempt, suppression, unsubscribe and audit records. Critical uniqueness and state transitions are enforced transactionally.

**Acceptance evidence:** Persistence/restart tests and database constraints prove durable records, unique attempt identity and transactional state changes.

**Authority:** Owner decision dated 2026-12-12.

## O-003 — Sender identity and authenticated domain

The user can configure a sender display name and sender address. Sending remains disabled until the sending domain is authenticated with Brevo and the sender address is verified/authorized. Per-send Reply-To remains distinct from the sender address.

**Acceptance evidence:** DNS/provider verification status is represented accurately; send is blocked when domain/sender verification is incomplete; provider request uses configured sender and per-send Reply-To.

**Authority:** PM-SM-011, PM-SM-012, PM-SM-013; owner handoff dated 2026-12-12.

## O-004 — Recipient, contact and group foundations

CSV imports require email and optionally name; invalid and duplicate records are previewed. Users can create named groups and subset/combined groups without mutating source groups. Direct contact creation and full contact/group edit/delete scope remain open.

**Acceptance evidence:** Import validation, group persistence and source-isolation tests; any approved direct-contact/group management has separate acceptance coverage.

**Authority:** PM-SM-004 through PM-SM-009.

## O-005 — Individual composition, preview and sending

The user can compose an individual email, review the final sender, recipient, Reply-To, subject and body, then submit. Provider acceptance is recorded as accepted, not delivered.

**Acceptance evidence:** Individual-send workflow tests cover preview, confirmation, request mapping, suppression and accepted/failed/unknown display.

**Authority:** PM-SM-003 (individual sending remains applicable); PM-SM-012; owner handoff dated 2026-12-12.

## O-006 — Drafts and templates

Unfinished compositions persist and restore without sending. Named templates can be created, viewed, edited, deleted and applied to individual and bulk composition without mutating the saved template.

**Acceptance evidence:** Persistence, restore and template isolation tests.

**Authority:** Product capability coverage and owner-approved architecture scope.

## O-007 — Bulk composition, duplicate decisions and Reply-To

The user writes one shared subject and body, selects recipient groups, reviews the recipients and exclusions, and confirms one bulk operation. The system automatically creates one separate message per eligible recipient occurrence; there is no BCC/CC or delivery-mode choice. Every recipient sees only their own address and receives their own unique unsubscribe URL. Allowed duplicate occurrences each produce their own message submission. Each separate submission counts against the applicable provider sending limit. Reply-To is set once per bulk operation and applied to each recipient-specific message.

**Acceptance evidence:** One compose-and-confirm flow fans out into exactly one independently tracked provider submission per eligible occurrence; request payloads contain one recipient only and no multi-recipient To/CC/BCC; each recipient gets a distinct unsubscribe URL; duplicate Allow/Reject semantics are preserved; quota responses stop further submissions without losing completed outcomes; Reply-To is consistent across the operation.

**Authority:** PM-SM-006, PM-SM-009, PM-SM-013; owner decision dated 2026-12-12 supersedes PM-SM-014's BCC/individual choice.

## O-008 — Unsubscribe and suppression enforcement

Every bulk recipient occurrence receives a distinct HTTPS unsubscribe link with an opaque, single-purpose token. The public endpoint requires an explicit confirmation action and no login, then adds the normalized address to durable suppression. Suppression can also be added manually; every send and retry path excludes suppressed addresses. Removal requires an explicit auditable action. Bulk delivery is always recipient-specific, so each message contains the link for its intended recipient; no BCC or provider-side per-recipient substitution is used.

**Acceptance evidence:** Token uniqueness and non-disclosure tests; GET does not unsubscribe; confirmed POST is idempotent; suppression blocks all send paths and retries; re-import cannot clear it; audit events exist; each separately submitted test message contains only its recipient's valid unsubscribe link.

**Authority:** Owner decision dated 2026-12-12 (supersedes issue #11 deferral); SM-INF-SUPPRESSION-001; Brevo anti-spam policy is an external policy gate, not a product rule.

## O-009 — Provider submission and truthful sent-item semantics

Brevo receives server-side submissions, one recipient per message request. Sender authentication is verified. Individual sent items retain provider references where available. Acceptance, delivery confirmation, failure and unknown remain distinct.

**Acceptance evidence:** Provider adapter contract tests prove one recipient per request; Sent view never labels acceptance as delivery; sender authentication gate blocks sending.

**Authority:** PM-SM-010, PM-SM-011; SM-INF-PROVIDER-STATUS-001.

## O-010 — Durable bulk execution and recipient states

Each recipient occurrence is tracked as queued, submitting, accepted, delivered, failed, not-attempted or unknown. Aggregate progress derives from persisted recipient states. Each occurrence is a separate provider submission and counts against the applicable sending limit. Cancellation stops future submissions without rewriting accepted/delivered results. A crash leaving submitting state transitions to unknown during recovery.

**Acceptance evidence:** Partial-batch, quota-exhaustion, cancellation, restart and aggregate-count tests cover every state transition.

**Authority:** SM-INF-BULK-OUTCOME-001; owner decision dated 2026-12-12 (individual submission and quota accounting).

## O-011 — Crash recovery and duplicate submission prevention

A stable operation and occurrence-specific attempt are persisted before submission. A transactional claim/lease prevents double-clicks, duplicate workers and concurrent resumes from claiming the same attempt. Unknown attempts are reconciled against provider evidence. If outcome remains unknowable, the system requires an explicit risk-acknowledged owner decision before any resend; no blind retry and no exactly-once claim.

**Acceptance evidence:** Concurrency tests prove one local claim; crash simulation changes stale submitting to unknown; provider evidence updates outcomes; unresolved unknown remains blocked absent explicit risk acknowledgement.

**Authority:** SM-INF-IDEMPOTENT-RECOVERY-001; owner handoff dated 2026-12-12.

## O-012 — Operational send history

Operation and recipient history persists independently of Sent-folder copies, including immutable subject snapshot, recipient occurrence, timestamps, provider reference, state and failure/unknown reason.

**Acceptance evidence:** History survives restart and correctly represents partial, duplicate and ambiguous outcomes.

**Authority:** SM-INF-SEND-HISTORY-001.

## O-013 — Evidence provenance and provider-policy verification

Each requirement cites its authority class. Before real sending, verify Brevo account eligibility, anti-spam policy, individual sending mode, unsubscribe handling, quotas, events and idempotency against the actual account. No legal-compliance or exactly-once guarantee is implied.

**Acceptance evidence:** Requirement traceability is complete; retained provider verification evidence exists before live-send enablement; architecture claims are not reported as runtime proof.

**Authority:** O-008 provenance rule; Brevo published policy and provider documentation; owner-approved architecture decisions.

## Open decisions

1. Hosting platform and durable background-job mechanism.
2. Plain text versus HTML support; attachment support.
3. Direct contact creation and view/edit/delete scope for contacts and groups.
4. CSV encoding and maximum file size.
5. Suppression retention/deletion and jurisdiction-specific notices.
6. Brevo account-specific event lookup, idempotency, quotas, pacing and permitted individual/transactional sending.
7. Provider-supported method for configuring/verifying sender name and address.

No live sending should be enabled until the provider-policy and account-capability gates are satisfied.
