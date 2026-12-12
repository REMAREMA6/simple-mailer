# Proposal

## Why

Simple Mailer needs a coherent, reviewable architecture before implementation. The architecture must support safe outbound individual and bulk email, authenticated single-user access, durable recipient data, reliable partial-batch recovery, suppression and unsubscribe handling, and honest provider status reporting.

## Owner decisions incorporated (2026-12-12)

- Application-owned email/password login for one account; no public sign-up.
- Neon is the database.
- Include a per-recipient unsubscribe link in bulk messages. This supersedes the earlier deferral recorded in issue #11; issue #11 is closed because the requirement is now specified in this architecture. This is an architecture decision, not a claim that the feature is implemented.
- Duplicate addresses trigger an Allow/Reject prompt. Allow preserves each occurrence as a separate intended email; Reject removes duplicate occurrences.
- Remove BCC as a delivery option. Bulk composition remains one shared message, but the system always sends a separate copy to each eligible recipient occurrence. Each copy has its own unsubscribe link and counts as a separate provider submission against the applicable sending limit.
- Brevo remains the outbound provider; the product remains single-user and outbound-only.
- Deploy on a paid, always-on Render service. The owner's approximate budget is US$7/month; verify the current plan price and limits rather than treating this as guaranteed.
- Configure a dedicated HTTPS Brevo event webhook endpoint protected by a server-held secret to receive delivery and bounce events. This is a webhook URL, not an inbound mailbox.
- Build and test sending first, restricted to owner-controlled test addresses. Implement and test unsubscribe/suppression after the sending path is proven. Real-recipient sending stays disabled until both pass and provider/policy gates are verified.
- Support plain-text messages only, with no attachments. Allow manual contact creation, viewing, editing and deletion.

## What Changes

- Define Neon-backed durable data first, then authentication and one-account provisioning on that persistence foundation.
- Define paid always-on Render hosting immediately after database and login, before send, unsubscribe and provider-event testing.
- Define staged sending and test-address restrictions, followed by per-recipient unsubscribe tokens, public unsubscribe handling and suppression enforcement.
- Define authenticated Brevo delivery/bounce event ingestion and event-backed history.
- Resolve duplicate semantics, recipient attempt identity and crash recovery.
- Specify drafts, sent items, individual sending, sender identity/domain authentication and pre-send preview.
- Define bulk fan-out as recipient-specific submissions without a BCC choice.
- Define plain-text-only composition, manual contact CRUD, consistent recipient states, source provenance and ordered implementation outcomes.
- Keep unapproved implementation suggestions explicitly open.

## Capabilities

- authentication: one-account email/password access control.
- sender identity: sender name/address and authenticated domain gate.
- individual composition: compose, preview and submit one message.
- recipient management: manual contact CRUD, CSV import, named groups and derived groups.
- bulk composition: one shared composition automatically sent as separate recipient-specific messages, with Reply-To and final preview.
- email templates and template reuse: saved reusable subject/body content.
- drafts: persist unfinished compositions.
- sent items: preserve provider-accepted individual message evidence.
- provider submission: Brevo integration and provider outcome semantics.
- recipient validation: invalid and duplicate review with Allow/Reject.
- bulk execution and send recovery: durable per-occurrence execution and safe recovery.
- suppression: unique unsubscribe links and persistent suppression.
- send history: durable operational records enriched by authenticated delivery and bounce events.
- deployment: paid always-on Render hosting.

## Out of scope

Inbox, inbound processing, in-app replies, reply tracking, CRM, campaign automation, newsletter management, multi-user access, public registration, BCC delivery and analytics expansion.

## Impact

Architecture and planning records under openspec/ only. No application code, credentials, production data or live sending configuration is changed. Product rules and frozen reference evidence remain unchanged; owner decisions in this change are recorded as dated architecture decisions pending any corresponding PM-rule update.
