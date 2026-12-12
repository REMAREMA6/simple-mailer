# Developer Handoff

**Current branch:** `developer/simple-mailer-workspace`  
**Current phase:** O-002 migration and Actions verification scaffold committed; Neon execution blocked until the existing repository secret name is confirmed.  
**Next outcome:** O-002 — Neon persistence foundation (GitHub issue #13).

## Continue from here
1. Read `.developer/README.md`, `.developer/outcome-tracker.md` and `.developer/verification.md`.
2. Read the O-002 architecture and issue #13.
3. Implement O-002 only, respecting the approved persistence contract.
4. Version the database migrations in the repository.
5. Run every Neon operation only through GitHub Actions using the existing repository Neon secret. Never use a local/agent terminal for Neon CLI, SQL or database changes; never expose the secret.
6. Add persistence, constraints, transaction and restart acceptance checks, and execute them through Actions.
7. Update issue #13 and the tracker with code changes, workflow run, results and retained evidence.
8. Do not begin O-001 until O-002 acceptance evidence passes.

## Safety boundaries
- No real-recipient email sending.
- No secrets committed or printed.
- No destructive database reset against the shared Neon database.
- Do not alter the Architect's branch.
- Do not mark an outcome complete without its required evidence.
- Ask the owner only for a genuine product decision or missing access; do not interrupt for routine engineering choices.
