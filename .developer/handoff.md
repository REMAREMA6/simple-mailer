# Developer Handoff

**Current branch:** `developer/simple-mailer-workspace`  
**Current phase:** O-002 complete; O-001 authentication implementation and expanded acceptance checks are in progress.  
**Next outcome:** O-001 — Authentication and single-account protection (GitHub issue #12).

## Continue from here
1. Read `.developer/README.md`, `.developer/outcome-tracker.md` and `.developer/verification.md`.
2. Read the O-002 architecture and issue #13.
3. The additive O-002 schema migration, structural checks and Actions workflow are committed.
4. O-002 migration `0001_initial_persistence` is applied to the Neon `simple-mailer` project. Workflow run [49042152681](https://github.com/REMAREMA6/simple-mailer/actions/runs/49042152681) passed schema constraints, unique attempt identity, committed state transition, fresh-connection durability, compute restart persistence and test-data cleanup.
5. O-002 is complete. O-001 implementation is underway on this branch: Fastify/TypeScript server, Argon2id password hashing, deployment-only one-time account bootstrap, opaque hashed server-side sessions, Secure/HttpOnly/SameSite cookies, database-backed progressive login throttling, login page and default-deny route protection.
6. O-001 migration `0002_authentication` has been applied by Actions. Baseline run [49042495832](https://github.com/REMAREMA6/simple-mailer/actions/runs/49042495832) passed typecheck, build and 15 tests. Expanded tests now cover bootstrap one-time behaviour, route categories, session rotation, public unsubscribe confirmation, webhook bearer authentication and Neon-backed cross-IP throttling; verify the latest run before treating these as passed.
7. Review any remaining acceptance gaps, especially production configuration of `RATE_LIMIT_PEPPER`, `ACCOUNT_BOOTSTRAP_TOKEN`, and `BREVO_WEBHOOK_BEARER_TOKEN`. Do not provision the real account until deployment is ready and the owner supplies the intended email/password securely. Never request or print secret values; keep all Neon operations inside GitHub Actions.

## Safety boundaries
- No real-recipient email sending.
- No secrets committed or printed.
- No destructive database reset against the shared Neon database.
- Do not alter the Architect's branch.
- Do not mark an outcome complete without its required evidence.
- Ask the owner only for a genuine product decision or missing access; do not interrupt for routine engineering choices.
