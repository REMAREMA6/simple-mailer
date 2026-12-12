# Proposal

## Why

Simple Mailer needs a coherent, reviewable architecture before implementation. The architecture must support safe outbound bulk and individual email, authenticated single-user access, durable recipient data, reliable partial-batch recovery, suppression and unsubscribe handling, and honest provider status reporting.

## Owner decisions incorporated (2026-12-12)

- Application-owned email/password login for one account; no public sign-up.
- Neon is the database.
- Include a per-recipient unsubscribe link in bulk messages. This supersedes the earlier deferral recorded in issue #11; issue #11 is closed because the requirement is now specified in this architecture. This is an architecture decision, not a claim that the feature is implemented.
- Duplicate addresses trigger an Allow/Reject prompt. Allow preserves each occurrence as a separate intended email; Reject removes duplicate occurrences.
- Brevo remains the outbound provider; the product remains single-user and outbound-only.

## What Changes

- Define authentication, session protection and one-account provisioning.
- Define Neon-backed durable data and server-side send orchestration.
- Define per-recipient unsubscribe tokens, public unsubscribe handling and suppression enforcement.
- Resolve duplicate semantics, recipient attempt identity and crash recovery.
- Specify drafts, sent items, individual sending, sender identity/domain authentication and pre-send preview.
- Define consistent recipient states, source provenance, outcome dependencies and open decisions.
- Keep unapproved implementation suggestions explicitly open.

## Capabilities

The architecture covers authentication, individual composition, recipient/group management, bulk composition, templates and reuse, drafts, sent items, provider submission, recipient validation, bulk execution, recovery, suppression/unsubscribe and send history.

## Out of scope

Inbox, inbound processing, in-app replies, reply tracking, CRM, campaign automation, newsletter management, multi-user access, public registration and analytics expansion.

## Impact

Architecture and planning records under `openspec/` only. No application code, credentials, production data or live sending configuration is changed. Product rules and frozen reference evidence remain unchanged; owner decisions in this change are recorded as dated architecture decisions pending any corresponding PM-rule update.
