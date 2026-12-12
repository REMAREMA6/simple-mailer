# Outcome O-003 — Sender identity and authenticated domain

### Observable result

The owner can configure a sender display name and sender email address. The configured sender identity is distinct from the per-operation Reply-To address. Sending is blocked until the domain is authenticated with Brevo and the selected sender address is verified or otherwise authorized by the provider. Provider credentials remain server-side.

### Acceptance evidence

- Sender name/address can be configured, persisted and retrieved.
- The application displays provider verification state accurately and does not infer verification from configuration alone.
- Attempts to send with an unauthenticated domain or unverified/unauthorized sender are blocked before provider submission.
- A permitted provider request uses the configured sender identity and the operation's Reply-To value.
- No Brevo credential is exposed to the browser or committed to source control.

### Authority

PM-SM-011, PM-SM-012 and PM-SM-013; owner decisions dated 2026-12-12; accepted architecture design.

### Dependencies / open decisions

Depends on O-001 and O-002. The exact Brevo verification procedure and supported sender configuration must be verified against the actual account before this outcome is declared complete.