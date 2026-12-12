# Developer Handoff

**Current branch:** `developer/simple-mailer-workspace`  
**Current phase:** Workspace established; application implementation not started.  
**Next outcome:** O-002 — Neon persistence foundation (GitHub issue #13).

## Continue from here
1. Read `.developer/README.md`, `.developer/outcome-tracker.md` and `.developer/verification.md`.
2. Read the O-002 architecture specification and GitHub issue #13.
3. Implement O-002 only, respecting the approved schema and persistence contract.
4. Add database and persistence/restart acceptance checks with the implementation and run them through GitHub Actions.
5. Update issue #13 and the tracker with concrete changes, workflow run, results and retained evidence.
6. Do not begin O-001 until O-002 acceptance evidence passes.

## Safety boundaries
- No real-recipient email sending.
- No secrets committed.
- Do not alter the Architect's branch.
- Do not mark an outcome complete without its required runtime/automated evidence.
- Ask the owner only when an actual product decision or credential/access is required; do not interrupt for routine engineering choices.
