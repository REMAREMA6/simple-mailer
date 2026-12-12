# Outcome O-011 — Render paid always-on deployment

### Observable result

Immediately after Neon persistence (O-002) and login (O-001), the server-backed application is deployed to a paid Render service configured to remain always-on. A free sleeping service is not used for the sending runtime. Hosting is completed before end-to-end testing of sending, unsubscribe and Brevo provider-event callbacks so the application is reachable for those tests.

Neon remains the durable source of truth. A supported persistent worker or equivalent durable execution arrangement is selected within Render's paid service model; process memory is never used as the job queue. Secrets are configured outside source control. The owner's approximate US$7/month budget is an estimate, not a guaranteed current plan price.

### Acceptance evidence

- Deployment is running on a verified paid Render plan with always-on behaviour; plan name, current price, resource limits, region and worker capability are recorded.
- The deployed service is reachable over HTTPS and configured with production secrets outside source control.
- Restart/redeploy tests prove durable operation and recipient state survives process termination.
- Background execution/recovery is supported by the selected deployment arrangement and does not depend on in-memory queue state.
- This deployment is active before O-006, O-008 and O-009 end-to-end testing.

### Authority

Owner hosting decision dated 2026-12-12; accepted architecture design.

### Dependencies / open decisions

Depends on O-001 and O-002; build order is immediately after login. Verify current Render pricing, resources, region and persistent worker arrangement at deployment; do not represent the approximate US$7/month estimate as guaranteed.

### GitHub Actions completion gate

This outcome is not complete when implementation is merely reported as finished. At the end of its implementation, a dedicated GitHub Actions outcome-acceptance run MUST execute against the exact implementation commit. Every bullet in the Acceptance evidence section above MUST map to an executable check in this outcome's acceptance suite; checks must exercise the running application and relevant external service/runtime behaviour where applicable, not only source structure, types, linting or declared contracts. The run must publish test results and supporting runtime evidence as a retained workflow artifact. The workflow must fail if a required check or required evidence is missing or fails. The outcome may be marked complete/closed only after that outcome-specific GitHub Actions run succeeds and its run URL, commit SHA and evidence artifact are recorded. A passing OpenSpec/document-format check alone does not satisfy this gate. Implementation pull requests must also run the relevant outcome checks on proposed changes; the final completion run is the explicit end-of-outcome verification.