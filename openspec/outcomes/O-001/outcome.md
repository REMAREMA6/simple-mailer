# Outcome O-001 — Authentication and single-account protection

### Observable result

The deployed application provides email/password access for exactly one owner account. Neon persistence (O-002) is available before account provisioning. Initial account creation is performed through a deployment-only, one-time bootstrap using secrets supplied outside source control; public registration is absent. Passwords are stored as modern adaptive hashes. Failed login attempts are rate-limited, sessions use Secure, HttpOnly and SameSite cookies with bounded expiry and rotation, and logout invalidates the session.

Every application page, data API, send route and recovery route requires an authenticated browser session. The only session-authentication exceptions are (1) the public unsubscribe confirmation endpoint and (2) the dedicated Brevo provider-event webhook. The webhook does not require a browser cookie, but every request must be authenticated using a server-held secret and Brevo's verified signature/header mechanism before event state is read or changed. Invalid webhook requests are rejected before mutation.

### Acceptance evidence

- Unauthenticated requests to every protected page/API/send/recovery surface are rejected.
- Valid login creates a correctly attributed session; cookie attributes, expiry, rotation and logout invalidation are verified.
- Password storage contains only adaptive hashes; rate limits are exercised.
- Bootstrap creates one account, cannot create a second account and cannot be rerun after completion.
- Unsubscribe confirmation works without login.
- Valid Brevo webhook requests work without a browser cookie; missing/invalid authentication is rejected before state access or mutation.
- No public registration route or alternate session-authentication exception exists.

### Authority

Owner decisions dated 2026-12-12; single-user product boundary PM-SM-001; accepted architecture in `openspec/changes/simple-mailer-system-architecture/design.md`.

### Dependencies / open decisions

Depends on O-002. Must precede O-011. Authentication/session implementation details may be selected within the stated security contract; no multi-user or public-registration model is authorized.

### GitHub Actions completion gate

This outcome is not complete when implementation is merely reported as finished. At the end of its implementation, a dedicated GitHub Actions outcome-acceptance run MUST execute against the exact implementation commit. Every bullet in the Acceptance evidence section above MUST be mapped to an executable check in this outcome's acceptance suite; checks must exercise the running application and relevant external service/runtime behaviour where applicable, not only source structure, types, linting or declared contracts. The run must publish its test results and supporting runtime evidence as a retained workflow artifact. The workflow must fail if a required check or required evidence is missing or fails. The outcome may be marked complete/closed only after that outcome-specific GitHub Actions run succeeds and its run URL, commit SHA and evidence artifact are recorded. A passing OpenSpec/document-format check alone does not satisfy this gate. Implementation pull requests must also run the relevant outcome checks on proposed changes; the final completion run is the explicit end-of-outcome verification.