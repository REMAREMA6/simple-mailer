# Developer Handoff

**Current branch:** `developer/simple-mailer-workspace`  
**Current phase:** O-002 complete; O-001 automated acceptance passed; O-003/O-004/O-005 implementations and Neon migrations are in place, with final responsive UI acceptance being rerun.  
**Next gated work:** Finish O-005 acceptance, then complete live O-011 deployment before O-006 sending.

## Continue from here
1. Read `.developer/README.md`, `.developer/outcome-tracker.md`, `.developer/verification.md`, and the relevant outcome notes.
2. O-002 is complete. The Neon project `simple-mailer` was provisioned via GitHub Actions using the repository secret `NEON`; the initial schema and durability acceptance passed in run [49042152681](https://github.com/REMAREMA6/simple-mailer/actions/runs/49042152681).
3. O-001 authentication and route-security acceptance passed in run [49046314886](https://github.com/REMAREMA6/simple-mailer/actions/runs/49046314886). Do not provision the actual owner account until Render is live and the owner provides intended credentials plus a one-time bootstrap token.
4. O-003 sender identity, O-004 recipient management and O-005 composition/drafts/templates are implemented with additive Neon migrations, application tests and responsive Playwright checks. The latest combined acceptance runs are recorded in `.developer/outcome-tracker.md`. Review failures and rerun until green before advancing.
5. All Neon operations must continue through GitHub Actions using `NEON`; never run database commands from a local or agent terminal. The workflows retrieve and mask the connection URI at runtime. Do not log secrets or use destructive resets.
6. O-011 Blueprint validation and production build are implemented. Render currently exposes one workspace named `Rema6's workspace`, but no workspace has been selected. Ask the owner to confirm this is the intended workspace before creating the service or changing any Render resource. Then follow the Render deploy skill, inject the Neon pooled connection URL as a secret environment variable, deploy, verify `/health`, and test restart/recovery.
7. O-006 must not start live sends until O-005 and live O-011 pass. Use only an explicit allowlist of owner-controlled test addresses. Never send to real recipients. A Brevo API key and test-address allowlist will be needed for real provider acceptance; the Neon key is not a Brevo credential.
8. Continue O-007 through O-013 in the architecture registry order. Update each GitHub issue and this workspace tracker as work proceeds. Do not close issues or mark outcomes complete without all acceptance evidence.

## Safety boundaries
- No real-recipient email sending.
- No secrets committed or printed.
- No destructive database reset against the shared Neon database.
- Do not alter the Architect's branch.
- Do not mark an outcome complete without its required evidence.
- Ask the owner only for genuine product decisions or missing access; do not interrupt for routine engineering choices.
