# Developer Handoff

**Current branch:** `developer/simple-mailer-workspace`  
**Current phase:** O-002 complete; O-001 implementation and automated acceptance verified. O-011 Blueprint and CI are verified; actual Render provisioning awaits the owner's Render connection.  
**Next outcome:** O-011 — Render paid always-on deployment (GitHub issue #22).

## Continue from here
1. Read `.developer/README.md`, `.developer/outcome-tracker.md` and `.developer/verification.md`.
2. Read the O-002 architecture and issue #13.
3. The additive O-002 schema migration, structural checks and Actions workflow are committed.
4. O-002 migration `0001_initial_persistence` is applied to the Neon `simple-mailer` project. Workflow run [49042152681](https://github.com/REMAREMA6/simple-mailer/actions/runs/49042152681) passed schema constraints, unique attempt identity, committed state transition, fresh-connection durability, compute restart persistence and test-data cleanup.
5. O-002 is complete. O-001 implementation and automated acceptance are verified in Actions run [49043045941](https://github.com/REMAREMA6/simple-mailer/actions/runs/49043045941): typecheck/build, compiled bootstrap fail-closed check and 22/22 tests passed. Neon-backed throttling and session integration tests passed; test mutations were rolled back. Evidence artifact `o001-authentication-evidence` is attached.
6. The real owner account has not been provisioned. Keep issue #12 open until O-011 creates the Render service and the owner supplies the intended account email/password and deployment-only bootstrap token securely. Never invent credentials or seed a placeholder account.
7. O-011 Blueprint and CI are now complete. Actions run [49043349363](https://github.com/REMAREMA6/simple-mailer/actions/runs/49043349363) passed Blueprint validation, typecheck/build and app tests; artifact `o011-render-deployment-evidence` is retained. Current plan verified: `0.5c-512mb`, 0.5 CPU/512 MB, $7/month per instance; paid web services do not spin down; background workers are available continuously on the same plan (separate compute charge).
8. Actual Render service creation is blocked until the Render account integration is connected. Do not pretend the service is deployed. Once connected: create the Blueprint from `render.yaml`, set the Neon pooled `DATABASE_URL` without logging it, deploy, verify `/health`, test a Render restart/recovery against Neon, then run the one-time owner bootstrap after the owner supplies intended credentials. Do not expose the Neon API key, database URI or other secret values. All Neon operations remain in GitHub Actions.

## Safety boundaries
- No real-recipient email sending.
- No secrets committed or printed.
- No destructive database reset against the shared Neon database.
- Do not alter the Architect's branch.
- Do not mark an outcome complete without its required evidence.
- Ask the owner only for a genuine product decision or missing access; do not interrupt for routine engineering choices.
