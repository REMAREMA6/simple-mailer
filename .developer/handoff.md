# Developer Handoff

**Current branch:** `developer/simple-mailer-workspace`  
**Current phase:** O-002 migration and Actions verification scaffold committed; Neon execution blocked until the existing repository secret name is confirmed.  
**Next outcome:** O-002 — Neon persistence foundation (GitHub issue #13).

## Continue from here
1. Read `.developer/README.md`, `.developer/outcome-tracker.md` and `.developer/verification.md`.
2. Read the O-002 architecture and issue #13.
3. The additive O-002 schema migration, structural checks and Actions workflow are committed.
4. The previous workflow incorrectly expected a database URL. The owner confirmed the existing repository secret is `NEON`, containing a Neon API key, and authorized creating the project because none exists yet.
5. The updated workflow reads `secrets.NEON`, creates or reuses a project named `simple-mailer` in `aws-eu-central-1`, obtains the database URI without printing it, applies the additive migration and runs structural plus persistence checks.
6. Inspect the Actions run. If provisioning fails, diagnose from sanitized logs and update the workflow; never request or print the key value.
7. Update issue #13 and the tracker with the workflow run, acceptance results and evidence. Do not begin O-001 until O-002 acceptance evidence passes.

## Safety boundaries
- No real-recipient email sending.
- No secrets committed or printed.
- No destructive database reset against the shared Neon database.
- Do not alter the Architect's branch.
- Do not mark an outcome complete without its required evidence.
- Ask the owner only for a genuine product decision or missing access; do not interrupt for routine engineering choices.
