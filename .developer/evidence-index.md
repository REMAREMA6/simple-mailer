# Requirement traceability and evidence index

Updated: 2026-12-13. This index distinguishes declared architecture contracts, runtime observations, and source-derived provider/platform rules. A contract or a source document is not treated as proof that the application has passed runtime acceptance.

## Authority classes

- **Declared contract:** issue acceptance criteria and the architecture registry on `architect/openspec-init`.
- **Runtime observation:** a successful GitHub Actions workflow, isolated Neon database test, Render deploy/smoke, or sanitized provider API artifact.
- **Source-derived rule:** official Render/Brevo documentation. These describe platform/provider behaviour; they do not prove this account or deployment is eligible.
- **Owner decision required:** a value or approval that must not be inferred or set by the agent (paid compute, client sender identity, recipient-permission basis, provider policy approval, live send enablement).

## Outcome traceability

| Outcome | Declared authority | Runtime evidence | Current status / boundary |
|---|---|---|---|
| O-001 Authentication | [Issue #12](https://github.com/REMAREMA6/simple-mailer/issues/12) and architecture registry | [Acceptance run 49105126315](https://github.com/REMAREMA6/simple-mailer/actions/runs/49105126315) | Isolated auth/session acceptance passed; staging smoke is separate. |
| O-002 Neon persistence | [Issue #13](https://github.com/REMAREMA6/simple-mailer/issues/13) | [Acceptance run 49105126350](https://github.com/REMAREMA6/simple-mailer/actions/runs/49105126350) | Isolated Neon persistence and migration acceptance passed. |
| O-003 Sender identity | [Issue #14](https://github.com/REMAREMA6/simple-mailer/issues/14) | [Acceptance run 49105126301](https://github.com/REMAREMA6/simple-mailer/actions/runs/49105126301); sanitized Brevo account report [artifact 16671254710](https://github.com/REMAREMA6/simple-mailer/actions/runs/49103428750/artifacts/16671254710) | Sender/domain application flow accepted; this Brevo account has one active sender record but zero registered sending domains. Client sender details remain deferred to onboarding. |
| O-004 Recipient management | [Issue #15](https://github.com/REMAREMA6/simple-mailer/issues/15) | [Acceptance run 49105126313](https://github.com/REMAREMA6/simple-mailer/actions/runs/49105126313) | Contacts, groups, CSV preview/import and duplicate policy acceptance passed. CSV limits are documented below. |
| O-005 Composition | [Issue #16](https://github.com/REMAREMA6/simple-mailer/issues/16) | [Acceptance run 49105126319](https://github.com/REMAREMA6/simple-mailer/actions/runs/49105126319) | 107 tests passed, 0 failed, 2 skipped; desktop/mobile UI smoke passed on the latest worker-code commit. |
| O-006 Provider submission | [Issue #17](https://github.com/REMAREMA6/simple-mailer/issues/17) | [Acceptance run 49105153098](https://github.com/REMAREMA6/simple-mailer/actions/runs/49105153098) | 27/27 provider and worker-guard tests passed; Brevo API authentication was verified separately with read-only account/sender/domain requests. No live send was performed. |
| O-007 Durable bulk execution/recovery | [Issue #18](https://github.com/REMAREMA6/simple-mailer/issues/18) | [Acceptance run 49103428750](https://github.com/REMAREMA6/simple-mailer/actions/runs/49103428750) | Quota reservation, concurrent claims, cancellation, expired-lease-to-unknown recovery, and bounded execution accepted on isolated Neon. Additional worker queue-discovery/expired-lease tests and fail-closed worker-enable tests passed in [O-013 run 49106001114](https://github.com/REMAREMA6/simple-mailer/actions/runs/49106001114). Ambiguous provider outcomes are not retried blindly. |
| O-008 Unsubscribe/suppression | [Issue #19](https://github.com/REMAREMA6/simple-mailer/issues/19) | Offline [49101171223](https://github.com/REMAREMA6/simple-mailer/actions/runs/49101171223); live Free-staging lifecycle [49106268831](https://github.com/REMAREMA6/simple-mailer/actions/runs/49106268831) | Opaque per-occurrence HTTPS tokens, GET-preview/POST-confirm, idempotent suppression, audit, re-import protection and isolated DB tests passed. Live HTTP test confirmed GET no-op, explicit POST suppression, idempotent repeat, exactly one event/audit record, and fixture cleanup. This is staging-only; the required paid always-on O-011 deployment is still not approved, so production acceptance remains gated. |
| O-009 Delivery/bounce webhooks | [Issue #20](https://github.com/REMAREMA6/simple-mailer/issues/20) | [Acceptance run 49103376081](https://github.com/REMAREMA6/simple-mailer/actions/runs/49103376081) | 24 tests passed for auth, event mapping, dedupe, stale callbacks and early-callback races. Live Brevo webhook registration/callback acceptance remains gated by O-011. |
| O-010 Operational history | [Issue #21](https://github.com/REMAREMA6/simple-mailer/issues/21) | [Acceptance run 49105126325](https://github.com/REMAREMA6/simple-mailer/actions/runs/49105126325) (8/8 DB/API tests); latest responsive UI screenshots retained in O-013 artifact [16672324777](https://github.com/REMAREMA6/simple-mailer/actions/runs/49106001114/artifacts/16672324777) | Restart persistence, recipient occurrences, accepted/delivered/bounced/failed/unknown/partial states, provider event provenance, and responsive UI passed. |
| O-011 Hosting/deployment | [Issue #22](https://github.com/REMAREMA6/simple-mailer/issues/22) | [Render contract run 49105126303](https://github.com/REMAREMA6/simple-mailer/actions/runs/49105126303); [live staging smoke 49105126371](https://github.com/REMAREMA6/simple-mailer/actions/runs/49105126371) | Staging deploy and live smoke pass on Render Free, Frankfurt, one instance. Free service sleeps after 15 minutes idle; it is demo/staging only, not production always-on. |
| O-012 Provider policy/live-send gate | [Issue #23](https://github.com/REMAREMA6/simple-mailer/issues/23) | [Acceptance run 49103035425](https://github.com/REMAREMA6/simple-mailer/actions/runs/49103035425) | Fail-closed gate and owner-visible blocker UI passed. Production sending is disabled; provider policy and account eligibility remain pending owner review. |
| O-013 Evidence provenance | [Issue #24](https://github.com/REMAREMA6/simple-mailer/issues/24) | This index plus retained workflow runs and provider/deployment artifacts | Final [O-013 run 49105773759](https://github.com/REMAREMA6/simple-mailer/actions/runs/49105773759) passed traceability validation (13 outcomes / 18 retained workflow references), isolated Neon migration checks, 17/17 worker/recovery/suppression/webhook/history/worker-guard tests, and responsive Playwright UI smoke. Retained artifact [16672766810](https://github.com/REMAREMA6/simple-mailer/actions/runs/49105773759/artifacts/16672766810). Owner-only operational decisions remain explicit and do not invalidate the fail-closed release gate. |

## Runtime observations

- **Render staging:** service `simple-mailer-invitation-test-tm96`, `https://simple-mailer-invitation-test-tm96.onrender.com`, Render Free plan, Frankfurt, one instance, auto-deploy from `developer/simple-mailer-workspace`. The latest confirmed live smoke is run 49103376104. Production service `simple-mailer-3q2c` was not changed.
- **Neon test database:** isolated project `soft-math-99132004`, branch `simple-mailer-invitations-test` (`br-twilight-queen-bgjbeyc0`). Additive migrations 0007–0010 were applied only to this branch. Database acceptance tests use rollback or explicit cleanup; production/main database was not modified.
- **Brevo account read-only verification:** run 49103428750 successfully queried `/v3/account`, `/v3/senders`, and `/v3/senders/domains`. The sanitized artifact records Free plan, 300 `sendLimit` credits/day, transactional relay enabled, one active sender record, and zero registered sender domains. No account email, organization ID, sender address, company name or domain name was retained.
- **Email side effects:** no live email was sent. `BREVO_TEST_SENDS_ENABLED` remains false/unset, the test recipient allowlist remains empty, and the production send route has not been implemented.

## Source-derived platform/provider rules

- Render Free web services spin down after 15 minutes without inbound traffic and take about one minute to wake; Free services are not intended for production. Paid compute does not spin down. Source: https://render.com/docs/free
- Render currently lists the smallest paid compute size (0.5 CPU / 512 MB) at US$7/month per service; Background Workers have no Free compute plan. A paid always-on web service plus one worker would start around US$14/month before tax/add-ons. Sources: https://render.com/pricing and https://render.com/docs/background-workers
- Brevo Free plan includes 300 email sends/day. Source: https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan
- Brevo distinguishes marketing from transactional messages by content/purpose. Marketing messages require active, explicit, specific recipient consent; unsolicited/purchased lists are prohibited. Sources: https://help.brevo.com/hc/en-us/articles/360021196220-What-are-the-differences-between-marketing-transactional-and-automation-emails and https://help.brevo.com/hc/en-us/articles/209405205-What-is-the-anti-spam-policy-of-Brevo
- Brevo documents API rate limits and returns 429 when rate limits are exceeded. Source: https://developers.brevo.com/docs/api-limits
- Brevo webhook retry and secured-webhook rules are recorded in `.developer/handoff.md` and `.developer/provider-policy.md`.

## Declared implementation contracts and explicit boundaries

- CSV import accepts UTF-8 text (optional BOM), comma-delimited quoted fields, exactly one `Email`/`Email Address` column, at most one optional name column, up to 2 MB and 5,000 recipient rows. Duplicate handling is explicitly Allow or Reject when duplicates exist. This is a source-code contract, covered by O-004 runtime tests; it is not a provider limit.
- Unsubscribe tokens are 256-bit random opaque values, only SHA-256 hashes are stored, and the default link expiry is 180 days. Expired token records and unsubscribe audit events are not currently purged. Active suppression entries persist until explicitly removed; CSV re-import does not remove them.
- Suppression entries retain normalized email addresses to prevent re-contact. The retention period, deletion process, jurisdiction-specific notice text, and lawful basis must be confirmed by the client/owner before live use. No legal-compliance certification is claimed.
- Provider callbacks are idempotently deduplicated and stale events do not regress newer state. Provider submission is not claimed to be exactly-once: ambiguous submission outcomes remain `unknown` and are not automatically retried.
- The Render Background Worker entrypoint and database-backed polling are implemented but not deployed. The deployment configuration and cost gate are documented in `.developer/render-worker.md`. No paid worker has been created.

## Owner/client decisions still required

1. Approve or decline paid Render always-on web service and Background Worker compute. No paid resource will be created without explicit approval.
2. During client onboarding, provide the client's sender identity and authenticated domain; do not use the current owner's Brevo sender as the client's identity.
3. Confirm whether intended messages are marketing or strictly transactional and provide the appropriate recipient-permission basis and policy review.
4. Confirm suppression retention/deletion requirements and jurisdiction-specific privacy/marketing notices.
5. Only after those prerequisites, register the live Brevo webhook, verify callbacks and unsubscribe against the public always-on host, and separately approve any real test send.
