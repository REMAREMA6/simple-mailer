# Outcome O-011 — Render free-tier deployment (initial phase)

### Observable result

Immediately after Neon persistence (O-002) and login (O-001), the server-backed application is deployed to Render's free plan for the initial development and testing phase. Free-tier sleeping and availability limitations are accepted temporarily and SHALL NOT block implementation. The deployed HTTPS service is available for end-to-end testing, with tests accounting for cold starts and wake-up delays.

Neon remains the durable source of truth. Send operations and recipient-attempt state SHALL survive application restarts; process memory SHALL NOT be the only record or queue. The execution design must support a later move to a paid always-on plan without a fundamental redesign. Secrets are configured outside source control.

### Acceptance evidence

- The application is deployed and reachable over HTTPS on the selected free Render service.
- The actual service type, free-tier limits, sleep behaviour, cold-start implications and restart characteristics are recorded.
- Production secrets are configured outside source control.
- Restart/redeploy tests prove durable operation and recipient state survives process termination through Neon.
- Background execution/recovery does not depend on in-memory queue state and the deployment design supports a later paid-plan upgrade.
- This deployment is active before O-006, O-008 and O-009 end-to-end testing; tests account for free-tier wake-up delays.

### Authority

Owner hosting decision dated 2026-12-13: use Render free tier for now; paid always-on hosting may be considered later.

### Dependencies / open decisions

Depends on O-001 and O-002; build order is immediately after login. Free-tier sleeping and availability are accepted temporary limitations. Verify and record actual free-tier capabilities at deployment rather than assuming specific limits. Upgrade to paid always-on hosting is a later operational decision, not a prerequisite for the current build.

### GitHub Actions completion gate

This outcome is not complete when implementation is merely reported as finished. At the end of its implementation, a dedicated GitHub Actions outcome-acceptance run MUST execute against the exact implementation commit. Every bullet in the Acceptance evidence section above MUST map to an executable check in this outcome's acceptance suite; checks must exercise the running application and relevant external service/runtime behaviour where applicable, not only source structure, types, linting or declared contracts. The run must publish test results and supporting runtime evidence as a retained workflow artifact. The workflow must fail if a required check or required evidence is missing or fails. The outcome may be marked complete/closed only after that outcome-specific GitHub Actions run succeeds and its run URL, commit SHA and evidence artifact are recorded. A passing OpenSpec/document-format check alone does not satisfy this gate. Implementation pull requests must also run the relevant outcome checks on proposed changes; the final completion run is the explicit end-of-outcome verification.