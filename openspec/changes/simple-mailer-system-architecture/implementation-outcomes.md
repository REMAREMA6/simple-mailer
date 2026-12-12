# Implementation Outcomes

This change defines the initial architecture baseline. The canonical outcome descriptions, authority and acceptance evidence are maintained in [the Implementation Outcomes Register](../../outcomes-registry.md).

## Outcome O-001 — Single-user outbound-only boundary

The product supports one user and outbound sending only. No inbox, inbound processing, in-app replies or reply tracking. Acceptance evidence: product contract and runtime navigation contain no inbound workflow; per-send Reply-To is present.

## Outcome O-002 — Durable recipient and template foundations

CSV imports persist as named groups; derived groups preserve their sources; templates persist independently and populate individual and bulk composition. Acceptance evidence: persistence and isolation tests.

## Outcome O-003 — Privacy-preserving bulk delivery

Every bulk operation stores an explicit BCC or individual mode and an immutable composition/recipient snapshot. Acceptance evidence: provider request tests prove BCC privacy and per-recipient isolation.

## Outcome O-004 — Mandatory recipient policy and suppression

Every send path applies validation and suppression. Duplicate removal follows explicit user confirmation. Re-import and retry cannot bypass suppression. Acceptance evidence: cross-entry-point and retry tests.

## Outcome O-005 — Durable recipient-level execution state

Each operation and recipient attempt has stable identity and persisted state. Partial success survives failure and cancellation. Acceptance evidence: interruption and partial-batch recovery tests.

## Outcome O-006 — Honest provider outcome semantics

Brevo is the selected provider. Acceptance, failure, authoritative delivery confirmation and unknown remain distinct. Ambiguous attempts are not blindly retried. Acceptance evidence: provider adapter contract tests.

## Outcome O-007 — Durable operational history

Operation and recipient outcomes persist independently of Sent-folder copies. Acceptance evidence: restart and history consistency tests.

## Outcome O-008 — Auditable evidence provenance

Product requirements, inferences, source-derived rules, runtime observations and implementation verification remain distinct. Acceptance evidence: traceable requirement sources and runtime verification records.

## Deferred owner decisions

CSV encoding and size limits; suppression intake and retention policy; concrete persistence/hosting technology; Brevo account-specific event and idempotency capabilities.
