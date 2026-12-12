# Outcome O-002 — Neon persistence foundation

### Observable result

Neon PostgreSQL is established as the application's durable source of truth before authentication is implemented. The schema supports the single owner account and authentication state; contacts and groups; sender configuration; templates and drafts; send operations and immutable composition/recipient snapshots; per-recipient occurrence attempts; suppression records; unsubscribe tokens/events; provider events/references; and audit records.

Critical identity, uniqueness and state-transition rules are enforced by database constraints and transactions. Every allowed duplicate recipient occurrence has its own stable occurrence identity. Durable send state is never held only in browser or process memory, and process memory is never treated as a job queue.

### Acceptance evidence

- Schema/migration application is repeatable and produces the intended relational constraints.
- Integration tests prove create/read/update persistence across application restart and database reconnection.
- Unique account, token-hash, operation and recipient-occurrence identities are enforced under concurrent requests.
- Transaction tests prove critical state transitions are atomic and conflicting transitions cannot silently overwrite one another.
- Durable records cover all entities required by the architecture; no critical state depends solely on browser storage, process memory or provider Sent copies.

### Authority

Owner decision dated 2026-12-12 selecting Neon and requiring database-first implementation; accepted architecture in `openspec/changes/simple-mailer-system-architecture/design.md`.

### Dependencies / open decisions

No dependencies; this is the first outcome and a prerequisite for O-001. Final migration tooling and schema details remain implementation choices provided the observable persistence contract is met.