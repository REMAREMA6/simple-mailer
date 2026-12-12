# Outcome O-010 — Operational send history

### Observable result

The application provides compact, durable operation and recipient-level history independent of copies in a provider Sent folder. Each operation retains an immutable subject/content snapshot and recipient-occurrence context. Each recipient record retains timestamps, provider reference where available, state, failure or unknown reason, and provenance for provider events and reconciliation decisions.

The interface distinguishes provider acceptance from confirmed delivery and represents partial, bounced, failed, not-attempted and unknown outcomes without collapsing them into a generic success state.

### Acceptance evidence

- Operation and recipient history survives application/database restarts.
- Each history row maps to its operation and unique recipient occurrence.
- Accepted is not labelled delivered without authoritative delivery evidence.
- Partial batches, duplicate occurrences, bounces, failures, not-attempted and unknown outcomes are represented accurately.
- Provider event and reconciliation provenance is traceable.
- History remains available independently of provider Sent-folder contents.

### Authority

Send-history inference SM-INF-SEND-HISTORY-001; provider-status inference SM-INF-PROVIDER-STATUS-001; owner decisions dated 2026-12-12; accepted architecture design.

### Dependencies / open decisions

Depends on O-002 and O-006 through O-009. The history view remains operationally compact; broader analytics and campaign reporting are out of scope.