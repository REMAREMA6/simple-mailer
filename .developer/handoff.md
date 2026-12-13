# Developer Handoff

**Current branch:** `developer/simple-mailer-workspace`  
**Current phase:** O-002 Neon schema verified; O-001 automated acceptance and real PostgreSQL invitation/HTTP-route tests pass; O-003, O-004 and O-005 application acceptance pass. O-003 still needs real Brevo sender/domain verification. The owner-approved O-011 free-tier initial deployment is live; restart/redeploy persistence and sleep/recovery evidence remain pending. O-001's dedicated staging signup verification also remains incomplete.  
**Next gated work:** Complete isolated Render staging signup and O-011 free-tier restart/sleep recovery verification before O-006 test-address-only Brevo sending.

## Continue from here
1. Read `.developer/README.md`, `.developer/outcome-tracker.md`, `.developer/verification.md`, and the relevant outcome notes.
2. O-002: connected Neon integration found project `simple-mailer`, main branch `br-patient-queen-bg5oautn`. Read-only verification on 2026-12-13 confirmed migrations `0001_initial_persistence` through `0005_composition_drafts_templates` are recorded and expected tables exist. Do not reset or destructively alter this shared database.
3. O-001 invitation-only signup acceptance passed in [49082854786](https://github.com/REMAREMA6/simple-mailer/actions/runs/49082854786): type-check, production build, 55 tests passed/0 failed, real PostgreSQL service and HTTP-route lifecycle, plus desktop/mobile UI acceptance. The isolated Neon branch was clean after the run. The live Render test still requires a dedicated staging service connected to that branch; do not use the production service for disposable signup.
4. O-004 recipient/group management passed in [49047089071](https://github.com/REMAREMA6/simple-mailer/actions/runs/49047089071). O-003 sender acceptance passed in [49047089146](https://github.com/REMAREMA6/simple-mailer/actions/runs/49047089146), but actual Brevo sender/domain verification remains pending. O-005 composition acceptance passed in [49047089091](https://github.com/REMAREMA6/simple-mailer/actions/runs/49047089091).
5. Neon operations use the connected Neon integration directly for inspection and approved additive migrations. GitHub Actions secret `INVITATION_TEST_DATABASE_URL` is configured for the isolated test branch. Never print or commit its value. Production branch remains unmigrated for invitation signup.
6. O-011 contract checks passed in [49047089080](https://github.com/REMAREMA6/simple-mailer/actions/runs/49047089080). Render service `simple-mailer-3q2c` exists in `Rema6's workspace`, Frankfurt, on the free plan, currently deployed at commit `b063256050e73a5dab8991af42f8daba3f8a03fe`. This is the owner-approved free-tier initial phase; its acceptance still needs restart/redeploy persistence and free-tier sleep/recovery evidence. Its `DATABASE_URL` points to production; do not repoint it to the test branch. The isolated Render staging procedure is in `docs/testing/invitation-postgres-integration.md`. Do not upgrade to a paid plan unless the owner later approves that operational change.
7. O-006 must not send until O-011 is live. Provider acceptance must use only an explicit allowlist of owner-controlled test addresses. Any non-allowlisted recipient blocks the whole operation before the first provider request. A Brevo API key and owner-controlled test-address allowlist are needed; the Neon key is not a Brevo credential. No email has been sent yet.
8. Continue O-007 through O-013 in architecture registry order. Update each GitHub issue and this workspace tracker as work proceeds. Do not close issues or mark outcomes complete without all acceptance evidence.

## Safety boundaries
- No real-recipient email sending.
- No secrets committed or printed.
- No destructive database reset against the shared Neon database.
- Do not alter the Architect's branch.
- Do not mark an outcome complete without its required evidence.
- Ask the owner only for genuine product decisions or missing access; do not interrupt for routine engineering choices.
