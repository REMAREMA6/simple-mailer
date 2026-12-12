# Design

## Context

The repository contains research records, approved product-management rules, a 14-capability coverage map and seven accepted product inferences. It does not yet contain an application implementation or an existing OpenSpec capability baseline. The design is therefore a proposed system contract, not a description of running software.

The controlling product boundary is PM-SM-015: Simple Mailer is single-user and outbound-only. Replies are routed using the per-send Reply-To value and handled in the user's existing mail application. No inbox or inbound-email integration is part of this system.

## Goals / Non-Goals

**Goals:**
- Separate composition, recipient management, send orchestration, provider submission, suppression and operational history into explicit responsibilities.
- Make every recipient submission independently identifiable and auditable.
- Preserve accepted results across partial failures and interruptions.
- Keep provider acceptance distinct from delivery confirmation.
- Apply suppression consistently to individual, bulk, and retry paths.

**Non-Goals:**
- In-app inbox, inbound message processing, reply display or reply tracking.
- Multi-user accounts, roles or collaboration.
- CRM, marketing automation, campaign scheduling, analytics dashboards or subscriber acquisition.
- Exactly-once delivery guarantees across Brevo or other external infrastructure.
- A technology-stack decision not grounded in the repository or owner decisions.

## Decisions

### 1. Use a modular outbound application boundary

Separate the system into:
- **Composition:** individual and bulk message drafts, template application and per-send Reply-To.
- **Recipient management:** CSV parsing, recipient records, named groups, derived groups and pre-send preview.
- **Policy gate:** address normalization, duplicate decision and suppression exclusion.
- **Send orchestrator:** operation identity, recipient attempts, ordered submission, cancellation and recovery.
- **Provider adapter:** Brevo API contract, credential boundary, request mapping and provider response normalization.
- **History:** durable operation and recipient records, provider references and outcome explanations.

This keeps provider-specific behavior out of composition and recipient-management logic. A monolithic send handler was considered but rejected because it would couple UI decisions, policy enforcement and external failure handling.

### 2. Make the send operation the durable unit of work

Create a stable operation record before the first external submission. Create a recipient-attempt record for each eligible recipient before attempting that recipient. The operation owns the immutable send snapshot: selected groups/recipients, subject/body snapshot, delivery mode, Reply-To, and creation time.

This makes retries and history refer to the original intent. Reconstructing a retry from the current editable group or template was rejected because those records may have changed since the original send.

### 3. Preserve two explicit delivery modes

Individual mode produces one recipient-specific provider submission per eligible address. BCC mode submits the selected set using blind-copy addressing and must not place the set in visible recipient fields. The mode is stored in the operation snapshot. The first execution model is sequential, matching the accepted bulk-outcome inference; concurrency and throughput commitments are deferred.

### 4. Put suppression and recipient policy in a mandatory pre-submission gate

Every outbound path passes through one policy boundary immediately before creating/submitting recipient attempts. Normalize addresses consistently, evaluate persistent suppression, and preserve the user's explicit duplicate-removal choice from import review. A saved group, pasted address, template reuse or retry cannot bypass suppression.

Suppression is a technical exclusion mechanism, not a claim of jurisdictional legal compliance. Intake channels, retention and deletion policy remain owner decisions.

### 5. Treat provider responses as evidence, not assumptions

The Brevo adapter normalizes responses into accepted, failed or unknown submission outcomes. Delivery-confirmed is available only when an authoritative Brevo event supports it. HTTP/API acceptance is never displayed as delivered. Ambiguous outcomes remain unknown until reconciled; the system does not blindly resubmit them.

Provider idempotency, webhook/event semantics, credentials and sender-domain configuration must be verified against the actual Brevo account and current provider contract before implementation. No exactly-once external delivery claim is made.

### 6. Persist history independently of mailbox Sent copies

The operation and recipient-attempt records are the operational source of truth for what Simple Mailer attempted and what the provider reported. A provider Sent-folder copy, where available, is supplementary evidence and cannot replace operation history.

### 7. Keep persistence and deployment technology open where evidence is absent

The product and evidence records do not authorize a specific database, hosting platform, queue, framework or secret-management service. The architecture requires transactional uniqueness for operation/recipient identity and durable storage for suppression/history, but the concrete technology selection belongs in a later implementation architecture decision grounded in the target environment.

## Risks / Trade-offs

- **Provider ambiguity** → retain unknown outcomes and require reconciliation; never blindly retry.
- **Partial bulk completion** → persist recipient outcomes independently and never roll back accepted submissions.
- **Suppression bypass through alternate entry points** → centralize the mandatory pre-send policy gate and test every send path.
- **Duplicate recipient semantics conflict with owner preference** → preserve duplicate entries when the user declines removal, while keeping the review visible; ensure a single send operation does not accidentally multiply submissions without an explicit choice.
- **BCC provider limits or request constraints** → validate the actual Brevo contract before implementation; do not silently switch delivery modes.
- **Unspecified persistence technology** → treat durability, unique constraints and transaction boundaries as required properties, not as a pretext to guess a stack.
- **No inbound mailbox** → clearly state that replies are read externally at the Reply-To address.

## Migration Plan

This is a greenfield architecture proposal; no live application data or production deployment is being migrated. Implementation should establish persistence and operation identity before enabling external sends, then integrate the Brevo adapter behind a non-production test boundary, verify sender-domain configuration, and enable real sending only after acceptance/unknown/failure handling and suppression tests pass. Rollback must disable new submissions without deleting operation history or suppression records.

## Open Questions

- Which supported CSV encoding and maximum file size should the product enforce?
- Should suppression intake be manual, provider-event-driven, or both, and what retention/deletion policy applies?
- Which persistence and hosting technologies fit the target deployment environment?
- Which Brevo events and idempotency features are available in the owner's actual account and plan?
