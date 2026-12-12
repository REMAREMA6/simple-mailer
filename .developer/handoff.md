# Developer Handoff

**Current branch:** `developer/simple-mailer-workspace`  
**Current phase:** O-002 complete; O-001 authentication implementation is next.  
**Next outcome:** O-001 — Authentication and single-account protection (GitHub issue #12).

## Continue from here
1. Read `.developer/README.md`, `.developer/outcome-tracker.md` and `.developer/verification.md`.
2. Read the O-002 architecture and issue #13.
3. The additive O-002 schema migration, structural checks and Actions workflow are committed.
4. O-002 migration `0001_initial_persistence` is applied to the Neon `simple-mailer` project. Workflow run [49042152681](https://github.com/REMAREMA6/simple-mailer/actions/runs/49042152681) passed schema constraints, unique attempt identity, committed state transition, fresh-connection durability, compute restart persistence and test-data cleanup.
5. O-002 is complete. Continue with O-001 by reading issue #12, the authentication spec and the design decisions. Implement application-owned single-account authentication with Argon2id hashes, server-side opaque sessions, rate limiting, deployment-only one-time bootstrap and route protection.
6. Add O-001 tests and GitHub Actions checks alongside implementation. Cover all acceptance scenarios in issue #12, including the two session-authentication exceptions and webhook authentication.
7. Update issue #12 and the tracker throughout implementation. Never request or print secret values; keep all Neon operations inside GitHub Actions.

## Safety boundaries
- No real-recipient email sending.
- No secrets committed or printed.
- No destructive database reset against the shared Neon database.
- Do not alter the Architect's branch.
- Do not mark an outcome complete without its required evidence.
- Ask the owner only for a genuine product decision or missing access; do not interrupt for routine engineering choices.
