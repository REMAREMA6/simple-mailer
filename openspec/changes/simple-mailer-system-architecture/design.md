# Design

## Context and authority

This is a proposed architecture, not a description of running software. PM-SM-015 defines the single-user, outbound-only boundary. PM-SM-010/011 select Brevo and an owner-authenticated sending domain; PM-SM-012/013 define per-send Reply-To; PM-SM-014 requires the user to choose BCC or individual delivery. Dated owner decisions in the handoff (2026-12-12) select application-owned email/password login, Neon, a per-recipient unsubscribe link, and Allow/Reject duplicate handling.

The unsubscribe decision supersedes the previous deferral in issue #11. Issue closure records that the requirement is architecturally specified; it does not mean application behaviour exists or that Brevo policy compliance has been verified.

## Goals and non-goals

Goals: authenticated single-user access; durable recipient and composition data; safe individual and bulk sending; suppression and unsubscribe enforcement; auditable recipient-level outcomes; recovery without blind resubmission.

Non-goals: inbox/inbound processing, reply tracking, multiple accounts, public registration, CRM, campaigns, newsletter tooling, scheduling, analytics, and exactly-once delivery claims.

## Architecture decisions

### 1. Application boundary and runtime

Use a server-backed application. The browser is a client only; it does not hold Brevo credentials or directly submit messages. All pages, data APIs and send routes require an authenticated session, except the narrowly scoped public unsubscribe endpoint. Sending and recovery execute server-side so closing the browser does not terminate a started operation. Hosting, background execution mechanism and operational limits remain deployment decisions.

### 2. Authentication and one-account provisioning

Implement application-owned email/password authentication for exactly one account. No public registration, password reset by unauthenticated email flow, roles or multi-user model are included in this baseline. Provision the initial account through a deployment-only, one-time bootstrap operation using secrets supplied outside source control; disable bootstrap after the account exists. Store only a modern adaptive password hash (Argon2id preferred; a suitably configured bcrypt fallback only if runtime support requires it). Rate-limit failed authentication attempts and apply progressive throttling. Use server-managed session cookies with Secure, HttpOnly and SameSite attributes, rotation on login, bounded expiry and server-side invalidation on logout. Enforce authentication on every application page, API and send/recovery route. The unsubscribe endpoint is the sole unauthenticated application route and must expose no account or recipient data.

### 3. Persistence

Use Neon (PostgreSQL) as the durable system of record. Persist the single account, recipients, groups, templates, drafts, send operations, recipient attempts, suppression records, unsubscribe tokens/events, sender configuration and audit events. Use database transactions and unique constraints for account identity, token hashes, operation identifiers and recipient-occurrence attempts. Never rely on browser memory or provider Sent copies as the only durable record. Hosting and deployment topology remain open.

### 4. Recipient groups and duplicate semantics

CSV imports require email and optionally name. Preview invalid and duplicate rows. For duplicate addresses, prompt Allow or Reject. Reject removes later duplicate occurrences; Allow preserves every occurrence. Each allowed occurrence receives a stable occurrence identifier and a separate recipient attempt. Individual delivery always submits one message per occurrence. In BCC mode, duplicate occurrences cannot safely be represented as duplicate BCC entries because providers may collapse them; preserve the user-visible intent by issuing separate submissions for duplicate occurrences, while grouping non-duplicate recipients only where provider behaviour and privacy are verified. Do not claim two BCC copies from one request.

### 5. Composition and sender identity

Support individual and shared bulk composition, per-send Reply-To, subject/body preview before submission, drafts and saved templates. Sender display name and authenticated sender address are explicit configuration values. Sending is blocked until the sender domain is authenticated in Brevo and the selected sender address is verified/authorized. Support for plain text versus HTML body and attachments remains an owner decision; do not infer attachment support. The preview must show final sender, Reply-To, subject, body, delivery mode, recipients/counts, exclusions and unsubscribe footer/link before confirmation.

### 6. Unsubscribe and suppression

Every bulk recipient receives a distinct, opaque, cryptographically random unsubscribe token. Store only a hash of the token, associate it with the normalized recipient address and sending context, and make it single-purpose and non-guessable. The link must work without login, use HTTPS in production, perform no state change on GET, and apply the unsubscribe only after an explicit confirmation action (POST). The confirmation page must identify the action without revealing other recipient information. Successful unsubscribe creates a durable suppression record and audit event; repeated requests are idempotent. Do not expose the token in logs or analytics. Tokens must not permit account access or other actions.

The central suppression gate applies to individual, bulk, resumed and retried sends. A suppressed address is excluded even if re-imported or pasted. The user can manually add an address to suppression from the suppression management view; removal requires an explicit, auditable action. Bulk import never clears suppression. An unsubscribe link is included in every recipient-specific bulk message. For BCC delivery, a shared message cannot safely contain distinct recipient tokens: therefore the system must either send recipient-specific messages for this mode or block BCC until a provider-supported per-recipient templating mechanism is verified. The architecture selects recipient-specific submissions for bulk messages that carry individualized unsubscribe tokens; the UI may retain BCC only if the provider contract can prove per-recipient unique links without exposing recipients. This provider capability is an implementation gate, not an assumption.

### 7. Provider integration and delivery states

Brevo is the provider. Keep credentials server-side. Validate sender/domain authentication and provider account capability before enabling real sends. Normalize provider responses into queued, submitting, accepted, delivered, failed, not-attempted and unknown. Accepted means provider accepted the submission; delivered requires authoritative delivery evidence. A recipient left submitting after a process crash is reconciled to unknown, never assumed failed or accepted.

### 8. Durable execution, concurrency and recovery

Create the send operation and immutable composition/recipient snapshot before submission. Each recipient occurrence has a unique attempt identity. A database transaction claims an attempt using a compare-and-set/lease so double clicks, duplicate workers and concurrent resumes cannot submit the same local attempt simultaneously. Persist the transition to submitting before the provider call. After a crash or expired lease, submitting becomes unknown and enters reconciliation; it is not automatically retried.

Unknown resolution uses provider message references, provider events/logs and a bounded reconciliation lookup where available. If authoritative evidence confirms acceptance/delivery, update the record accordingly. If authoritative evidence confirms rejection/not-accepted, mark failed and permit an explicit retry. If the provider cannot establish the outcome, retain unknown and require the owner/operator to choose whether to risk a possible duplicate; the UI must disclose that risk and record the decision. No silent retry and no exactly-once external guarantee.

### 9. Send execution and history

Execute long batches server-side and persist each recipient outcome independently. Cancellation stops future claims but does not rewrite accepted/delivered results. Retry is limited to known failed or not-attempted recipients; unknown requires the reconciliation decision above. Keep compact operation and recipient history independent of provider Sent-folder copies. Sent items show individually accepted messages with available provider references; they do not imply delivery.

### 10. Evidence provenance

Each requirement cites its authority: PM rule, dated owner decision, accepted inference, or declared provider/platform contract. Captured runtime observations remain reference-specific. Architecture statements are not implementation evidence.

## Risks and trade-offs

- Brevo's anti-spam policy may impose requirements beyond the product's intended use. Confirm current policy and account eligibility before the first real bulk send; no live sending until this gate passes.
- Distinct unsubscribe links conflict with a single shared BCC payload unless Brevo supports per-recipient link substitution. Do not ship a generic shared link that cannot identify the recipient.
- Provider ambiguity can produce duplicate risk; retain unknown and require reconciliation.
- Database leases prevent concurrent local attempts but cannot guarantee exactly-once provider delivery.
- Unsubscribe token leakage is mitigated by opaque tokens, hash-at-rest, HTTPS, log redaction and no state-changing GET.
- Daily quotas, pacing, concurrency and batch limits must be verified against the actual Brevo plan before production.

## Migration and rollout

Greenfield. Build persistence/authentication and policy gates before enabling external sends. Verify DNS authentication, sender verification, unsubscribe token lifecycle, provider events, quota and request semantics in a non-production environment. Keep live sending disabled until security, policy and provider-contract checks pass.

## Open owner decisions

- Hosting platform and background-job mechanism.
- Whether message body supports plain text only or both plain text and HTML; whether attachments are supported.
- Whether users can directly add contacts and view/edit/delete contacts and groups beyond existing subset/combined group creation.
- CSV encoding and size limits; suppression retention/deletion and jurisdiction-specific notices.
- Brevo account-specific support for per-recipient unsubscribe substitution, event lookup, idempotency and allowed bulk/transactional sending.
- Whether BCC remains available if per-recipient unsubscribe links cannot be safely produced in that mode.
