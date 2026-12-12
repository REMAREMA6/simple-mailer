# Outcome O-008 — Unsubscribe and suppression enforcement

### Observable result

After the owner-address sending path is proven, every bulk recipient occurrence receives its own distinct HTTPS unsubscribe URL containing an opaque, single-purpose token. Only a hash of the token is stored. The public unsubscribe page works without login, reveals no other recipient information and requires explicit confirmation; GET never changes subscription state. Confirmed unsubscribe creates durable suppression and an audit event, and repeated confirmation is idempotent.

A central suppression gate blocks the normalized address from every individual, bulk, resumed and retried send path. Importing or editing contacts cannot remove suppression. The owner can add suppression manually; removal requires an explicit auditable action. Real-recipient sending remains disabled until this outcome passes acceptance evidence.

### Acceptance evidence

- Every recipient occurrence has a distinct, unguessable token and URL; token hashes, not raw tokens, are stored.
- GET is side-effect free; confirmed POST applies suppression without login; repeated POST is idempotent.
- Token use cannot authenticate an account or authorize unrelated actions; tokens are redacted from logs.
- Suppression blocks every send/retry path, including pasted/imported/recreated contacts.
- Manual suppression and any removal are audited.
- Test messages show only the intended recipient's unsubscribe link.
- Production sending remains blocked until this outcome and O-012 pass.

### Authority

Owner decision dated 2026-12-12 requiring per-recipient unsubscribe links and sequencing unsubscribe after test-address sending; suppression inference SM-INF-SUPPRESSION-001; accepted architecture design.

### Dependencies / open decisions

Depends on O-001, O-002, O-006, O-007 and O-011. Retention/deletion policy and jurisdiction-specific notices remain open verification items; they do not permit weakening the suppression gate.

### GitHub Actions completion gate

This outcome is not complete when implementation is merely reported as finished. At the end of its implementation, a dedicated GitHub Actions outcome-acceptance run MUST execute against the exact implementation commit. Every bullet in the Acceptance evidence section above MUST map to an executable check in this outcome's acceptance suite; checks must exercise the running application and relevant external service/runtime behaviour where applicable, not only source structure, types, linting or declared contracts. The run must publish test results and supporting runtime evidence as a retained workflow artifact. The workflow must fail if a required check or required evidence is missing or fails. The outcome may be marked complete/closed only after that outcome-specific GitHub Actions run succeeds and its run URL, commit SHA and evidence artifact are recorded. A passing OpenSpec/document-format check alone does not satisfy this gate. Implementation pull requests must also run the relevant outcome checks on proposed changes; the final completion run is the explicit end-of-outcome verification.