# Simple Mailer — Implementation Outcomes Register

**Status:** Revised architecture proposal for owner review (2026-12-12)  
**Owner:** Product owner  
**Boundary:** Outcomes describe observable system properties, not developer task checklists.  
**Evidence:** These are proposed contracts. Nothing here claims the system is implemented.

## Build order and dependencies

The owner-approved build sequence is: foundations and contact/sender setup; plain-text composition; implement sending and prove it using only owner-controlled test addresses; then implement and test unsubscribe/suppression; then enable real-recipient sending only after both sending and unsubscribe pass and all provider/policy gates are verified. Provider event ingestion and history complete the operational feedback loop. Render free tier is selected for initial development and testing; production sending requires a later owner-approved always-on hosting decision.

| Build order | Outcome | Depends on |
|---|---|---|
| 1 | O-002 Neon persistence foundation | — |
| 2 | O-001 Authentication and single-account protection | O-002 |
| 3 | O-011 Render free-tier initial deployment | O-001, O-002 |
| 4 | O-003 Sender identity and authenticated domain | O-001–O-002 |
| 4 | O-004 Contact and group management | O-001–O-002 |
| 5 | O-005 Plain-text composition, drafts and templates | O-001–O-004 |
| 6 | O-006 Brevo sending and provider submission (test-address phase) | O-001–O-005, O-011 |
| 7 | O-007 Durable bulk execution and recovery | O-002, O-006, O-011 |
| 8 | O-008 Unsubscribe and suppression enforcement | O-001, O-002, O-006, O-007, O-011 |
| 9 | O-009 Brevo delivery and bounce event ingestion | O-006, O-007, O-011 |
| 10 | O-010 Operational send history | O-002, O-006–O-009 |
| 11 | O-012 Provider policy and production-send gate | O-003, O-006–O-011 |
| 12 | O-013 Evidence provenance and operational verification | All outcomes |

## O-001 — Authentication and single-account protection

The application provisions its single client account only through an individually issued, single-use signup invitation after Neon persistence is available. The developer's GitHub/Render identity is not the client account. A valid invitation is bound to one intended email address, expires, and is consumed atomically only when account creation succeeds; raw tokens are never stored and are carried in the URL fragment rather than request query strings. Public registration remains closed without a valid invitation. The initial architecture still supports exactly one client login; additional staff logins require a separately approved multi-account and tenant-isolation design. Email/password login is required for every application page, API and send/recovery route except the invitation signup route, public unsubscribe confirmation endpoint and dedicated Brevo event webhook. The webhook does not require a browser session, but MUST authenticate each request with the server-held secret and Brevo's verified signature/header mechanism before processing it. Passwords are stored as adaptive hashes; failed attempts are rate-limited; sessions use Secure, HttpOnly, SameSite cookies and can be invalidated.

**Acceptance evidence:** Unauthenticated access is rejected across protected page/API/send routes; signup is rejected without a valid invitation; invitation email binding, expiry, replay rejection and atomic consumption are tested; the single-account constraint remains enforced; the unsubscribe endpoint works without login; valid secret-authenticated Brevo events are accepted without a user cookie and invalid webhook authentication is rejected; password hashes are verified; rate limits and cookie attributes are tested; logout invalidates the session.

**Depends on:** O-002.

**Authority:** Owner decision dated 2026-12-12; single-user boundary PM-SM-001.

## O-002 — Neon persistence foundation

Neon PostgreSQL is the first implementation foundation and the durable source of truth for the account, contacts, groups, templates, drafts, sender, operation, recipient attempt, suppression, unsubscribe and audit records. Critical uniqueness and state transitions are enforced transactionally. This outcome must be completed before authentication so the account and session-related records have durable storage.

**Acceptance evidence:** Persistence/restart tests and database constraints prove durable records, unique attempt identity and transactional state changes.

**Depends on:** None; this is the first outcome.

**Authority:** Owner decision dated 2026-12-12.

## O-003 — Sender identity and authenticated domain

The user can configure a sender display name and sender address. Sending remains disabled until the sending domain is authenticated with Brevo and the sender address is verified/authorized. Per-send Reply-To remains distinct from the sender address.

**Acceptance evidence:** DNS/provider verification status is represented accurately; send is blocked when domain/sender verification is incomplete; provider request uses configured sender and per-send Reply-To.

**Authority:** PM-SM-011, PM-SM-012, PM-SM-013; owner handoff dated 2026-12-12.

## O-004 — Contact and group management

The user can create, view, edit and delete contacts manually. CSV import remains supported, with email required and name optional; invalid and duplicate records are previewed. Named groups, subsets and combined groups are reusable without mutating source groups. Suppression is preserved across edits, imports and group changes.

**Acceptance evidence:** Manual contact CRUD persists correctly; import validation and duplicate decisions work; group persistence and source-isolation tests pass; suppressed addresses cannot be reintroduced into send eligibility.

**Authority:** PM-SM-004 through PM-SM-009; owner decision dated 2026-12-12 (manual contact management).

## O-005 — Plain-text composition, drafts and templates

Individual and shared bulk composition support subject and plain-text body only. HTML composition and attachments are out of scope. Drafts persist and restore without sending. Named templates can be created, viewed, edited, deleted and applied without mutating the saved template.

**Acceptance evidence:** Preview exactly matches submitted plain-text content; empty required fields block submission; draft persistence and template isolation tests pass; no attachment or HTML-composition controls are exposed.

**Authority:** Product capability coverage; owner decision dated 2026-12-12 (plain text, no attachments).

## O-006 — Brevo sending and provider submission (test-address phase)

Brevo receives server-side submissions, one recipient per message request. The first sending implementation is tested only against an explicit allowlist of owner-controlled addresses. Both individual and recipient-specific bulk sending are verified in this restricted phase. Each request contains exactly one recipient; no To/CC/BCC multi-recipient payload is permitted. Provider acceptance is recorded as accepted, not delivered. Real-recipient sending remains disabled until O-008 passes and O-012 gates pass.

**Acceptance evidence:** Test sends reach only owner-controlled addresses; any non-allowlisted recipient blocks the entire operation before the first provider request; request payloads contain one recipient only; provider acceptance/failure/unknown are represented truthfully; sender identity and Reply-To are correct.

**Depends on:** O-001–O-005 and O-011.

**Authority:** PM-SM-010, PM-SM-011; owner decisions dated 2026-12-12 (recipient-specific delivery and staged sending); SM-INF-PROVIDER-STATUS-001.

## O-007 — Durable bulk execution and recovery

Each eligible recipient occurrence is tracked independently as queued, submitting, accepted, delivered, failed, not-attempted or unknown. Each occurrence is a separate provider submission and counts against the applicable sending limit. Aggregate progress derives from persisted recipient states. Cancellation stops future submissions without rewriting accepted/delivered results. Unknown attempts are reconciled; no blind retry or exactly-once claim.

**Acceptance evidence:** Partial-batch, quota-exhaustion, cancellation, restart and aggregate-count tests cover state transitions; ambiguous submissions remain unknown until reconciled; concurrent resumes cannot claim the same attempt.

**Depends on:** O-002, O-006 and O-011.

**Authority:** SM-INF-BULK-OUTCOME-001; SM-INF-IDEMPOTENT-RECOVERY-001; owner decision dated 2026-12-12.

## O-008 — Unsubscribe and suppression enforcement

After the sending path has passed owner-address testing, implement unsubscribe and suppression. Every bulk recipient occurrence receives a distinct HTTPS unsubscribe link with an opaque, single-purpose token. The public endpoint requires explicit confirmation and no login, then adds the normalized address to durable suppression. Suppression applies to every send and retry path. Real-recipient sending remains blocked until this outcome passes.

**Acceptance evidence:** Token uniqueness and non-disclosure tests; GET does not unsubscribe; confirmed POST is idempotent; suppression blocks all send paths and retries; re-import cannot clear it; audit events exist; recipient-specific test messages contain only their own valid unsubscribe link.

**Depends on:** O-001, O-002, O-006, O-007 and O-011.

**Authority:** Owner decision dated 2026-12-12 (unsubscribe link and build order); SM-INF-SUPPRESSION-001.

## O-009 — Brevo delivery and bounce event ingestion

Brevo is configured with a dedicated HTTPS webhook endpoint for supported delivery and bounce events. The endpoint is exempt from browser-session login but protected by a server-held secret and the provider-supported verification mechanism. Valid events are authenticated, validated, deduplicated and associated with the correct recipient attempt. Invalid events are rejected before state access or mutation. This is a machine-to-machine webhook endpoint, not an inbound mailbox.

**Acceptance evidence:** Valid authenticated events update only the matching recipient attempt; invalid events are rejected without state changes; duplicate event delivery is idempotent; delivery and bounce states match authoritative event meaning.

**Depends on:** O-006, O-007 and O-011.

**Authority:** Owner decision dated 2026-12-12; Brevo webhook contract/account behaviour must be verified.

## O-010 — Operational send history

Operation and recipient history persists independently of Sent-folder copies, including immutable subject snapshot, recipient occurrence, timestamps, provider reference, state, provider event provenance and failure/unknown reason.

**Acceptance evidence:** History survives restart and correctly represents accepted, delivered, bounced, failed, partial, duplicate and ambiguous outcomes. Provider acceptance is never presented as delivery.

**Authority:** SM-INF-SEND-HISTORY-001; SM-INF-PROVIDER-STATUS-001; owner decision dated 2026-12-12.

## O-011 — Render free-tier deployment (initial phase)

Deploy the server-backed application to Render's free web-service plan for initial development and testing. Free-tier sleep and cold starts are accepted temporarily. Neon remains the durable source of truth; process memory is not the job queue. This temporary hosting choice does not authorize production-recipient sending. Before production sending, the owner must review and approve a paid always-on hosting option.

**Acceptance evidence:** Deployed HTTPS service uses the free Render plan; required secrets are configured outside source control; `/health` verifies Neon connectivity; restart/redeploy tests preserve durable Neon state; actual free-tier limits and sleep behaviour are recorded; background execution does not rely on in-memory queue state.

**Depends on:** O-001 and O-002; scheduled immediately after login.

**Authority:** Owner hosting decision dated 2026-12-12.

## O-012 — Provider policy and production-send gate

Real-recipient sending remains disabled until sending (O-006), durable execution/recovery (O-007), unsubscribe/suppression (O-008), provider events (O-009), operational history (O-010) and production hosting (O-011) have passed required acceptance checks, and Brevo account eligibility, sender authentication, event handling, unsubscribe behaviour, quotas and applicable policy have been verified.

**Acceptance evidence:** A retained verification record identifies the actual Brevo plan/account capabilities and applicable policy; automated gates reject non-test recipients until all prerequisites are satisfied; the owner can see why live sending is blocked or enabled.

**Authority:** Owner decision dated 2026-12-12; provider and deployment contracts.

## O-013 — Evidence provenance and operational verification

Each requirement cites its authority class. Runtime observations, source-derived rules and declared contracts remain distinct. Architecture contracts are never reported as implementation evidence.

**Acceptance evidence:** Requirement traceability is complete; runtime acceptance evidence is retained for each outcome; provider/deployment verification records are linked; no unsupported legal-compliance or exactly-once claim is made.

**Authority:** Architect boundary rules; accepted software-rule evidence model.

## Remaining verification items

1. Verify Render's current paid always-on plan price, resource limits, deployment region and supported persistent worker arrangement; approximately US$7/month is an owner estimate, not a guaranteed price.
2. Verify Brevo's webhook authentication mechanism, event types, retry behaviour, event identifiers and message-reference mapping.
3. Verify Brevo account eligibility, quotas, pacing, idempotency and permitted individual/transactional sending.
4. Confirm CSV encoding and size limits.
5. Confirm suppression retention/deletion and jurisdiction-specific notices.
6. Confirm Brevo's sender identity verification procedure.

The implementation sequence is O-002 (database), O-001 (login), O-011 (hosting), then the remaining dependent outcomes. No real-recipient sending is permitted until O-006 and O-008 pass and O-012's provider/policy gates are satisfied.
