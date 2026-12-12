# Developer Handoff

**Current branch:** `developer/simple-mailer-workspace`  
**Current phase:** O-002 complete; O-001 implementation and automated acceptance verified. O-011 deployment work is now in progress.  
**Next outcome:** O-011 — Render paid always-on deployment (GitHub issue #22).

## Continue from here
1. Read `.developer/README.md`, `.developer/outcome-tracker.md` and `.developer/verification.md`.
2. Read the O-002 architecture and issue #13.
3. The additive O-002 schema migration, structural checks and Actions workflow are committed.
4. O-002 migration `0001_initial_persistence` is applied to the Neon `simple-mailer` project. Workflow run [49042152681](https://github.com/REMAREMA6/simple-mailer/actions/runs/49042152681) passed schema constraints, unique attempt identity, committed state transition, fresh-connection durability, compute restart persistence and test-data cleanup.
5. O-002 is complete. O-001 implementation and automated acceptance are verified in Actions run [49043045941](https://github.com/REMAREMA6/simple-mailer/actions/runs/49043045941): typecheck/build, compiled bootstrap fail-closed check and 22/22 tests passed. Neon-backed throttling and session integration tests passed; test mutations were rolled back. Evidence artifact `o001-authentication-evidence` is attached.
6. The real owner account has not been provisioned. Keep issue #12 open until O-011 creates the Render service and the owner supplies the intended account email/password and deployment-only bootstrap token securely. Never invent credentials or seed a placeholder account.
7. Continue with O-011: verify current Render paid always-on service plan, prepare `render.yaml`, configure health checks and environment variable names, establish safe deployment verification, and update issue #22. Do not expose the Neon API key, database URI or other secret values. All Neon operations remain in GitHub Actions.

## Safety boundaries
- No real-recipient email sending.
- No secrets committed or printed.
- No destructive database reset against the shared Neon database.
- Do not alter the Architect's branch.
- Do not mark an outcome complete without its required evidence.
- Ask the owner only for a genuine product decision or missing access; do not interrupt for routine engineering choices.
