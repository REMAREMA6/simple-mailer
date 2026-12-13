# Developer Handoff

**Implementation branch:** `developer/simple-mailer-workspace`  
**Production isolation:** Production Render service/database remain unchanged. Production migration 0006 has not been applied. No real client account, invitation, or email has been created/sent.

## Verified outcome state

- **O-002 Neon persistence — complete.** Read-only Neon inspection of the production/main branch confirms migrations `0001_initial_persistence` through `0005_composition_drafts_templates` are recorded. Migration 0006 is absent. Expected account, contacts/groups, composition, sender, operation/attempt, suppression, unsubscribe and audit tables exist. No destructive operation was performed.
- **O-001 authentication/invitation signup — complete in isolated staging.** [Run 49090683259](https://github.com/REMAREMA6/simple-mailer/actions/runs/49090683259) passed type-check/build, 69 tests (63 passed, 6 skipped, 0 failed), including isolated PostgreSQL invitation lifecycle, token hashing, email binding, expiry, one-time redemption and single-account protection, plus desktop/mobile UI. [Live staging run 49089716942](https://github.com/REMAREMA6/simple-mailer/actions/runs/49089716942) passed public pages/security headers, protected-route rejection, disposable signup/login lifecycle and cleanup. Issues #12 and #27 are closed.
- **O-004 contacts/groups — complete.** [Run 49090683242](https://github.com/REMAREMA6/simple-mailer/actions/runs/49090683242) passed type-check/build, 69 tests (61 passed, 8 skipped, 0 failed), and desktop/mobile UI. Isolated Neon persistence evidence is [run 49088879237](https://github.com/REMAREMA6/simple-mailer/actions/runs/49088879237). Issue #15 is closed.
- **O-005 composition/drafts/templates — complete.** [Run 49090683238](https://github.com/REMAREMA6/simple-mailer/actions/runs/49090683238) passed type-check/build, 69 tests (67 passed, 2 skipped, 0 failed), rollback-only Neon persistence and desktop/mobile Playwright UI with retained screenshots. [Live staging run 49089003821](https://github.com/REMAREMA6/simple-mailer/actions/runs/49089003821) passed authenticated composer context/preview and Neon-backed draft/template CRUD; cleanup was verified. Issue #16 is closed.
- **O-003 sender identity — application tests pass; provider setup pending.** [Run 49090683243](https://github.com/REMAREMA6/simple-mailer/actions/runs/49090683243) passed type-check/build, 69 tests (61 passed, 8 skipped, 0 failed), and desktop/mobile UI. Staging Neon has no sender-config row. Render key-name audit found no `BREVO_API_KEY` or `BREVO_TEST_RECIPIENT_ALLOWLIST`; values were not read. No Brevo API request/email has been sent.
- **O-011 paid always-on hosting — blocked on owner approval.** The separate Free staging service is live in Frankfurt at [Render dashboard](https://dashboard.render.com/web/srv-dcf4t556e07s73bj8jpg), latest deploy `dep-dcf5psgu01pc73avfcdg` at commit `4de0d092a7ceaf9cacd1f63c8024c057870b6c67`. Live staging acceptance is [run 49089716942](https://github.com/REMAREMA6/simple-mailer/actions/runs/49089716942). Redeploy persistence passed [run 49086693346](https://github.com/REMAREMA6/simple-mailer/actions/runs/49086693346); Free-tier idle/wake passed [run 49086789506](https://github.com/REMAREMA6/simple-mailer/actions/runs/49086789506), with HTTP 200 in 13 seconds after 16 idle minutes. This Free service does not satisfy the Architect's paid always-on O-011 gate. The listed smallest paid compute is US$7/month (0.5 CPU/512 MB), plus applicable workspace charges; confirm checkout pricing. No paid service has been created/upgraded. Production service `simple-mailer-3q2c` remains unchanged on Free at commit `786ff2dc071ca79b287c9e158fad061bc854e253`.
- **O-006 Brevo sending — safe primitives implemented; live sending correctly gated.** `src/brevo-submission.ts` implements a fail-closed owner test-recipient allowlist, full-batch preflight, one recipient per request, configured From/per-send Reply-To and accepted/failed/unknown results without blind retries. `src/send-operation-repository.ts` persists operation snapshots and independent recipient-occurrence attempts, transitions queued attempts to submitting once, and records accepted/failed/unknown distinctly from delivered. Dedicated [O-006 run 49090721873](https://github.com/REMAREMA6/simple-mailer/actions/runs/49090721873) passed type-check/build and all 9 tests (7 mocked provider safety + 2 rollback-only isolated-Neon persistence tests; 9/9 passed). These primitives are not yet wired to an HTTP send route. Staging has no sender config, Brevo API key or owner test allowlist; no provider request/email has been sent. Live O-006 requires paid always-on O-011, sender/domain/API-key setup and an owner-controlled test address. Real-recipient sending remains disabled until O-008 and O-012 pass.

## Next steps and owner gates

1. Do not create/upgrade paid Render infrastructure without owner approval. The Architect requires a paid always-on service before live send/webhook tests. The current listed smallest compute is US$7/month (0.5 CPU/512 MB), plus applicable workspace costs; verify checkout price.
2. After approval, create a separate paid staging web service in Frankfurt connected only to isolated Neon branch `br-twilight-queen-bgjbeyc0`. Do not repoint production or use production database credentials.
3. Owner must configure the intended sender display name/email/domain and Brevo API key directly in staging Render. Never paste or print secrets in chat.
4. Owner must identify an owner-controlled test recipient address and configure `BREVO_TEST_RECIPIENT_ALLOWLIST` directly in staging. Until then the allowlist must remain empty/deny-all.
5. Once these gates are met, wire the tested provider primitive to a protected test-only send route and persist each operation/recipient outcome using the existing `send_operations` and `recipient_attempts` tables. Keep no multi-recipient To/CC/BCC payloads, no blind retry of unknown outcomes, and no real-recipient sending.
6. Continue O-007 through O-013 in architecture order. Do not close issues or mark outcomes complete without runtime acceptance evidence.

## Isolation rules

- Work only on `developer/simple-mailer-workspace`; do not alter the Architect's branch.
- Never apply production migration 0006.
- Never create a real client account/invitation or send an invitation email.
- Use isolated Neon branch `br-twilight-queen-bgjbeyc0` and disposable `example.invalid` data for acceptance.
- Do not read or reveal secret values.
- Do not run destructive database resets against shared Neon.
- Do not send real-recipient email or enable production sending.
- Keep updating `.developer/outcome-tracker.md` and the corresponding GitHub issue with exact evidence.
