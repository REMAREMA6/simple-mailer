# Outcome O-006 — Brevo sending and provider submission (owner-test-address phase)

### Observable result

The server submits individual and bulk messages through Brevo. Bulk composition is shared, but delivery is always one separate provider message request per eligible recipient occurrence. Each request contains exactly one recipient; To/CC/BCC multi-recipient delivery is not supported. Every retained duplicate occurrence is a separate message and counts against the applicable provider limit. The operation's Reply-To is applied to each message.

The initial sending capability is restricted to an explicit allowlist of owner-controlled test addresses. If any recipient in an operation is not allowlisted, the entire operation is blocked before the first provider request. Provider acceptance is recorded as accepted, never presented as delivered. Real-recipient sending remains disabled until O-008 and O-012 pass.

### Acceptance evidence

- Individual and bulk test messages reach only owner-controlled allowlisted addresses.
- An operation containing even one non-allowlisted address is rejected before any provider request is made.
- Captured provider requests prove exactly one recipient per request, no CC/BCC fields, correct sender and Reply-To, and recipient-specific content.
- Provider accepted, rejected/failed and ambiguous/unknown outcomes are represented distinctly.
- Each provider submission is accounted against the verified applicable quota; no fixed quota is assumed without account evidence.
- Real-recipient addresses remain blocked regardless of UI manipulation or direct API calls until production gates pass.

### Authority

PM-SM-010 and PM-SM-011; owner decisions dated 2026-12-12 on recipient-specific delivery and staged sending; provider-status inference SM-INF-PROVIDER-STATUS-001.

### Dependencies / open decisions

Depends on O-001–O-005 and O-011. Must be tested only with owner-controlled addresses. Brevo account eligibility, sending semantics, quotas and pacing require account-specific verification; real-recipient sending is not authorized by this outcome.

### GitHub Actions completion gate

This outcome is not complete when implementation is merely reported as finished. At the end of its implementation, a dedicated GitHub Actions outcome-acceptance run MUST execute against the exact implementation commit. Every bullet in the Acceptance evidence section above MUST map to an executable check in this outcome's acceptance suite; checks must exercise the running application and relevant external service/runtime behaviour where applicable, not only source structure, types, linting or declared contracts. The run must publish test results and supporting runtime evidence as a retained workflow artifact. The workflow must fail if a required check or required evidence is missing or fails. The outcome may be marked complete/closed only after that outcome-specific GitHub Actions run succeeds and its run URL, commit SHA and evidence artifact are recorded. A passing OpenSpec/document-format check alone does not satisfy this gate. Implementation pull requests must also run the relevant outcome checks on proposed changes; the final completion run is the explicit end-of-outcome verification.