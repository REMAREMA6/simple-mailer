# Outcome O-007 — Durable bulk execution and recovery

### Observable result

A bulk operation is durably recorded with an immutable composition and recipient-occurrence snapshot before provider submission begins. Each eligible recipient occurrence has an independent attempt and persisted state: queued, submitting, accepted, delivered, failed, not-attempted or unknown. Aggregate progress is derived from those persisted recipient states.

A database-backed claim/lease prevents concurrent workers or repeated user actions from claiming the same local attempt simultaneously. The transition to submitting is persisted before the provider call. Cancellation stops future submissions without rewriting completed results. A crash or expired lease leaves an ambiguous attempt unknown until reconciled; the system never blindly retries an unknown attempt and never claims exactly-once external delivery.

### Acceptance evidence

- Operation and recipient snapshots exist durably before the first provider request.
- Each allowed occurrence, including allowed duplicates, has a unique persisted attempt.
- Concurrency tests show that competing workers/resumes cannot claim the same attempt.
- Restart, partial-batch, cancellation and quota-exhaustion tests preserve completed outcomes and accurately mark remaining recipients.
- Ambiguous submissions remain unknown until authoritative reconciliation; retries require known failure/not-attempted status or an explicit owner decision after ambiguity is disclosed.
- Aggregate progress matches persisted recipient states.

### Authority

Accepted software-rule inferences SM-INF-BULK-OUTCOME-001 and SM-INF-IDEMPOTENT-RECOVERY-001; owner decisions dated 2026-12-12; accepted architecture design.

### Dependencies / open decisions

Depends on O-002, O-006 and O-011. Provider reconciliation capabilities must be verified; no exactly-once provider guarantee is implied.

### GitHub Actions completion gate

This outcome is not complete when implementation is merely reported as finished. At the end of its implementation, a dedicated GitHub Actions outcome-acceptance run MUST execute against the exact implementation commit. Every bullet in the Acceptance evidence section above MUST map to an executable check in this outcome's acceptance suite; checks must exercise the running application and relevant external service/runtime behaviour where applicable, not only source structure, types, linting or declared contracts. The run must publish test results and supporting runtime evidence as a retained workflow artifact. The workflow must fail if a required check or required evidence is missing or fails. The outcome may be marked complete/closed only after that outcome-specific GitHub Actions run succeeds and its run URL, commit SHA and evidence artifact are recorded. A passing OpenSpec/document-format check alone does not satisfy this gate. Implementation pull requests must also run the relevant outcome checks on proposed changes; the final completion run is the explicit end-of-outcome verification.