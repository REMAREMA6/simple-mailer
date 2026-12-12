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

### GitHub Actions completion gate

This outcome is not complete when implementation is merely reported as finished. At the end of its implementation, a dedicated GitHub Actions outcome-acceptance run MUST execute against the exact implementation commit. Every bullet in the Acceptance evidence section above MUST map to an executable check in this outcome's acceptance suite; checks must exercise the running application and relevant external service/runtime behaviour where applicable, not only source structure, types, linting or declared contracts. The run must publish test results and supporting runtime evidence as a retained workflow artifact. The workflow must fail if a required check or required evidence is missing or fails. The outcome may be marked complete/closed only after that outcome-specific GitHub Actions run succeeds and its run URL, commit SHA and evidence artifact are recorded. A passing OpenSpec/document-format check alone does not satisfy this gate. Implementation pull requests must also run the relevant outcome checks on proposed changes; the final completion run is the explicit end-of-outcome verification.