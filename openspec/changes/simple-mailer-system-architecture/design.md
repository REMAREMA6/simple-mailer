# Design

## Context and authority

This is a proposed architecture, not a description of running software. PM-SM-015 defines the single-user, outbound-only boundary. PM-SM-010/011 select Brevo and an owner-authenticated sending domain; PM-SM-012/013 define per-send Reply-To. The earlier PM-SM-014 delivery-mode choice is superseded by the owner's decision dated 2026-12-12: bulk composition remains shared, but delivery is always one separate message per recipient; there is no BCC option. Other dated owner decisions select application-owned email/password login, Neon, per-recipient unsubscribe links, and Allow/Reject duplicate handling.

The unsubscribe decision supersedes the previous deferral in issue #11. Issue closure records that the requirement is architecturally specified; it does not mean application behaviour exists or that Brevo policy compliance has been verified. The no-BCC decision removes the technical conflict between a shared message payload and recipient-specific unsubscribe links.

## Goals and non-goals

Goals: authenticated single-user access; durable recipient and composition data; safe individual and bulk sending; suppression and unsubscribe enforcement; auditable recipient-level outcomes; recovery without blind resubmission.

Non-goals: inbox/inbound processing, reply tracking, multiple accounts, public registration, CRM, campaigns, newsletter tooling, scheduling, analytics, BCC delivery, and exactly-once delivery claims.

## Architecture decisions

### 1. Persistence

Use Neon (PostgreSQL) as the durable system of record. Persist the single account, recipients, groups, templates, drafts, send operations, recipient attempts, suppression records, unsubscribe tokens/events, sender configuration and audit events. Use database transactions and unique constraints for account identity, token hashes, operation identifiers and recipient-occurrence attempts. Never rely on browser memory or provider Sent copies as the only durable record.

### 2. Authentication and one-account provisioning

Implement application-owned email/password authentication for exactly one account. Neon is the prerequisite persistence layer for the account record and authentication state. No public registration, password reset by unauthenticated email flow, roles or multi-user model are included in this baseline. Provision the initial account through a deployment-only, one-time bootstrap operation using secrets supplied outside source control; disable bootstrap after the account exists. Store only a modern adaptive password hash (Argon2id preferred; a suitably configured bcrypt fallback only if runtime support requires it). Rate-limit failed authentication attempts and apply progressive throttling. Use server-managed session cookies with Secure, HttpOnly and SameSite attributes, rotation on login, bounded expiry and server-side invalidation on logout. Enforce an authenticated session on every application page, data API, send route and recovery route. The narrowly scoped public unsubscribe route is exempt from session authentication. The Brevo provider-event webhook is also exempt from browser-session authentication, but MUST authenticate every request using the configured server-held secret and Brevo's verified signature/header mechanism before reading or changing event state; invalid requests are rejected. These are the only unauthenticated-by-session application endpoints.

### 3. Application boundary, hosting and runtime

Deploy the server-backed application as a paid, always-on Render web service. The owner estimates the intended plan at approximately US$7/month; the exact current plan, price, resource limits and always-on behaviour must be verified at deployment and must not be hard-coded as a guaranteed price. Do not use a free sleeping service for the sending runtime. The browser is a client only; it does not hold Brevo credentials or directly submit messages. Sending, unsubscribe and provider-event processing execute server-side and are backed by durable Neon state so browser closure or service restart does not erase operation state. The app must be online before sending, unsubscribe and Brevo event acceptance testing. A persistent worker or equivalent durable execution mechanism must be selected within Render's supported paid deployment model; process memory is never the job queue.

### 4. Recipient groups and duplicate semantics

CSV imports require email and optionally name. Preview invalid and duplicate rows. For duplicate addresses, prompt Allow or Reject. Reject removes later duplicate occurrences; Allow preserves every occurrence. Each allowed occurrence receives a stable occurrence identifier and a separate recipient attempt. Because all bulk delivery is recipient-specific, every retained occurrence produces its own distinct message submission, including allowed duplicate occurrences. No provider request combines recipients into a shared To/CC/BCC envelope.

### 5. Composition and sender identity

Support individual composition and shared bulk composition using plain text only. Attachments and HTML composition are out of scope for this baseline. For a bulk send, the user writes the subject and plain-text body once, selects one or more groups, reviews recipients and exclusions, confirms the send, and the system creates a separate recipient-specific message for every eligible occurrence. There is no delivery-mode selector and no BCC option in the interface, API contract or provider adapter. Per-send Reply-To, subject/body preview before submission, drafts and saved templates are supported. Sender display name and authenticated sender address are explicit configuration values. Sending is blocked until the sender domain is authenticated in Brevo and the selected sender address is verified/authorized. The preview shows final sender, Reply-To, subject, body, recipient count and exclusions, and the per-recipient unsubscribe footer/link before confirmation. It makes clear that each eligible recipient occurrence is a separate send and counts toward the applicable provider sending limit.

### 6. Unsubscribe and suppression

Every bulk recipient occurrence receives a distinct, opaque, cryptographically random unsubscribe token and URL. Store only a hash of the token, associate it with the normalized recipient address and sending context, and make it single-purpose and non-guessable. The link must work without login, use HTTPS in production, perform no state change on GET, and apply the unsubscribe only after an explicit confirmation action (POST). The confirmation page must identify the action without revealing other recipient information. Successful unsubscribe creates a durable suppression record and audit event; repeated requests are idempotent. Do not expose the token in logs or analytics. Tokens must not permit account access or other actions.

The central suppression gate applies to individual, bulk, resumed and retried sends. A suppressed address is excluded even if re-imported or pasted. The user can manually add an address to suppression from the suppression management view; removal requires an explicit, auditable action. Bulk import never clears suppression. Since every bulk occurrence is sent as its own message, each message can contain the unsubscribe URL for that exact recipient. There is no shared BCC payload and no dependency on provider-side per-recipient template substitution.

### 7. Provider integration, staged sending and delivery events

Brevo is the provider. Keep credentials server-side. The first sending implementation is a restricted test-send capability: it may submit only to an explicit allowlist of owner-controlled test addresses, and must reject every other destination. Use it to verify individual and recipient-specific bulk submission, message content, sender identity, Reply-To, provider responses and recovery. This test phase is not permission to send to real recipients. Build and verify unsubscribe/suppression after the sending path is proven on the owner's own addresses. Real-recipient sending remains disabled until both sending and unsubscribe have passed their acceptance evidence and the remaining provider/policy gates are satisfied.

The provider adapter submits exactly one recipient per message request; it must reject or prevent multi-recipient To/CC/BCC delivery. Configure a dedicated HTTPS provider-event webhook endpoint in the application and register its URL with Brevo. Authenticate incoming events with a server-held secret using the provider-supported verification mechanism; reject unauthenticated or invalid events, redact secrets, and make event processing idempotent. Process delivery, bounce and other supported message events against the matching provider message/recipient attempt. Do not treat webhook receipt as proof of delivery unless the event type is authoritative. Normalize states into queued, submitting, accepted, delivered, bounced/failed, not-attempted and unknown. A recipient left submitting after a process crash is reconciled to unknown, never assumed failed or accepted.

### 8. Durable execution, concurrency and recovery

Create the send operation and immutable composition/recipient snapshot before submission. Each recipient occurrence has a unique attempt identity. A database transaction claims an attempt using a compare-and-set/lease so double clicks, duplicate workers and concurrent resumes cannot submit the same local attempt simultaneously. Persist the transition to submitting before the provider call. After a crash or expired lease, submitting becomes unknown and enters reconciliation; it is not automatically retried.

Unknown resolution uses provider message references, provider events/logs and a bounded reconciliation lookup where available. If authoritative evidence confirms acceptance/delivery, update the record accordingly. If authoritative evidence confirms rejection/not-accepted, mark failed and permit an explicit retry. If the provider cannot establish the outcome, retain unknown and require the owner/operator to choose whether to risk a possible duplicate; the UI must disclose that risk and record the decision. No silent retry and no exactly-once external guarantee.

### 9. Send execution, quotas and history

Execute long batches server-side and persist each recipient outcome independently. One bulk operation fans out into one provider message submission per eligible recipient occurrence; the shared composition is reused as message content, while recipient address and unsubscribe URL are specific to each occurrence. Every separate submission, including each occurrence retained by the Allow duplicate decision, counts against the applicable Brevo daily or plan limit. The system must track provider quota responses and must not promise a fixed numeric allowance until the actual account plan and current provider limits are verified. When a provider limit prevents further submissions, preserve completed outcomes and leave remaining recipients not-attempted/queued for a later explicit continuation; do not silently switch to BCC or bypass limits. Cancellation stops future claims but does not rewrite accepted/delivered results. Retry is limited to known failed or not-attempted recipients; unknown requires the reconciliation decision above. Keep compact operation and recipient history independent of provider Sent-folder copies. Sent items show individually accepted messages with available provider references; they do not imply delivery.

### 10. Evidence provenance and live-send gate

Each requirement cites its authority: PM rule, dated owner decision, accepted inference, or declared provider/platform contract. Captured runtime observations remain reference-specific. Architecture statements are not implementation evidence. Test sends are restricted to owner-controlled addresses. Real-recipient sending is disabled until sending and unsubscribe/suppression are independently implemented and tested, and Brevo account eligibility, sender authentication, event webhook authentication/handling, unsubscribe behaviour, quota handling and applicable provider policy have been verified.

## Risks and trade-offs

- Brevo's anti-spam policy may impose requirements beyond the product's intended use. Confirm current policy and account eligibility before the first real bulk send; no real-recipient sending until the sending path and unsubscribe/suppression have both passed their acceptance evidence and all provider gates pass.
- A provider webhook is an external input surface; authenticate it with the configured secret, verify the provider's actual signing/header contract, reject invalid events and make valid event processing idempotent.
- Render plan prices and resource limits can change; verify the current paid always-on plan and worker capabilities at deployment rather than treating the approximate US$7/month estimate as guaranteed.
- Individual delivery provides a distinct unsubscribe link and recipient privacy by construction, but each recipient consumes a separate provider submission and counts toward the applicable account limit.
- Provider ambiguity can produce duplicate risk; retain unknown and require reconciliation.
- Database leases prevent concurrent local attempts but cannot guarantee exactly-once provider delivery.
- Unsubscribe token leakage is mitigated by opaque tokens, hash-at-rest, HTTPS, log redaction and no state-changing GET.
- Daily quotas, pacing, concurrency and batch limits must be verified against the actual Brevo plan before production.

## Migration and rollout

Greenfield. Build persistence/authentication and policy gates before enabling external sends. Verify DNS authentication, sender verification, unsubscribe token lifecycle, provider events, quota and request semantics in a non-production environment. Keep live sending disabled until security, policy and provider-contract checks pass.

## Remaining verification items

- Verify the selected Render paid plan's current price, always-on behaviour, resource limits, deployment region and supported persistent worker arrangement; the owner's estimate is approximately US$7/month, not a price guarantee.
- Verify Brevo's supported webhook authentication method, event types, retry behaviour, event identifiers and mapping to message/recipient references before implementation is declared complete.
- Verify Brevo account-specific support for event lookup, idempotency, quotas, pacing and allowed individual/transactional sending.
- Confirm CSV encoding and size limits; suppression retention/deletion and jurisdiction-specific notices remain unspecified.
- Confirm the provider-supported method for configuring/verifying sender name and address.


## Implementation verification and completion gate

GitHub Actions is the authoritative execution point for implementation acceptance checks. For every outcome O-001 through O-013, the implementation must provide an outcome-specific executable acceptance suite mapped to every bullet in that outcome's Acceptance evidence. Implementation pull requests run the relevant suites against the proposed code. At the end of an outcome's implementation, a dedicated GitHub Actions completion run MUST test the exact implementation commit, exercise actual runtime behaviour and required external service behaviour, and publish test results plus supporting evidence as workflow artifacts. Static checks, OpenSpec validation, source inspection and declared contracts alone are insufficient. A missing, failing or unexecuted required check blocks completion. An outcome may be marked complete or its issue closed only after its final GitHub Actions run succeeds and the run URL, tested commit SHA and evidence artifact are recorded. The workflow must accept an explicit outcome identifier and implementation commit, and fail closed if either is missing or the required outcome suite/evidence is unavailable. This verification gate does not claim that the current architecture-validation workflow already performs application acceptance testing; the implementation acceptance workflow and suites must be delivered with the implementation.