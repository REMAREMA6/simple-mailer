# Outcome O-012 — Provider policy and production-send gate

### Observable result

Sending to real recipients is disabled by default and remains disabled until the required sending, durable execution/recovery, unsubscribe/suppression, provider-event, operational-history and paid-hosting outcomes have passed their acceptance evidence. Before enabling real-recipient sending, the actual Brevo account's eligibility, permitted sending use, authenticated sender, event configuration/authentication, unsubscribe behaviour, quotas and pacing are verified and recorded.

The gate is enforced server-side for every send path, not merely hidden in the interface. The owner can see which prerequisites remain unsatisfied and why live sending is blocked.

### Acceptance evidence

- A retained verification record identifies the actual Brevo plan/account, relevant policy and eligibility, sender authentication, webhook contract, unsubscribe behaviour and applicable quotas/pacing.
- Automated server-side tests prove real/non-allowlisted recipients are rejected until every prerequisite is satisfied.
- Bypassing or manipulating the UI cannot bypass the production-send gate.
- Gate status identifies each missing or expired verification item.
- Enabling live sending is an explicit controlled state transition with an audit record.
- No claim of legal compliance or provider approval is made without authoritative evidence.

### Authority

Owner decision dated 2026-12-12 restricting initial sends to owner-controlled addresses and withholding real-recipient sends pending verification; accepted architecture design and provider verification requirements.

### Dependencies / open decisions

Depends on O-003 and O-006 through O-011. Actual Brevo account eligibility, policy interpretation, quota and pacing are verification items, not assumptions.

### GitHub Actions completion gate

This outcome is not complete when implementation is merely reported as finished. At the end of its implementation, a dedicated GitHub Actions outcome-acceptance run MUST execute against the exact implementation commit. Every bullet in the Acceptance evidence section above MUST map to an executable check in this outcome's acceptance suite; checks must exercise the running application and relevant external service/runtime behaviour where applicable, not only source structure, types, linting or declared contracts. The run must publish test results and supporting runtime evidence as a retained workflow artifact. The workflow must fail if a required check or required evidence is missing or fails. The outcome may be marked complete/closed only after that outcome-specific GitHub Actions run succeeds and its run URL, commit SHA and evidence artifact are recorded. A passing OpenSpec/document-format check alone does not satisfy this gate. Implementation pull requests must also run the relevant outcome checks on proposed changes; the final completion run is the explicit end-of-outcome verification.