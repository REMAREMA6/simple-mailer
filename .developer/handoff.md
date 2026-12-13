# Developer Handoff

**Current branch:** `developer/simple-mailer-workspace`  
**Current phase:** O-002 Neon schema verified; O-001, O-003, O-004 and O-005 application acceptance passing. O-003 still needs real Brevo sender/domain verification. O-011 contract checks pass but live deployment awaits owner confirmation of the Render workspace.  
**Next gated work:** Complete live O-011, then O-006 test-address-only Brevo sending.

## Continue from here
1. Read `.developer/README.md`, `.developer/outcome-tracker.md`, `.developer/verification.md`, and the relevant outcome notes.
2. O-002: connected Neon integration found project `simple-mailer`, main branch `br-patient-queen-bg5oautn`. Read-only verification on 2026-12-13 confirmed migrations `0001_initial_persistence` through `0005_composition_drafts_templates` are recorded and expected tables exist. Do not reset or destructively alter this shared database.
3. O-001 authentication and route-security acceptance passed in run [49047089085](https://github.com/REMAREMA6/simple-mailer/actions/runs/49047089085). Do not provision the actual owner account until Render is live and the owner provides intended credentials plus a one-time bootstrap token.
4. O-004 recipient/group management passed in [49047089071](https://github.com/REMAREMA6/simple-mailer/actions/runs/49047089071). O-003 sender acceptance passed in [49047089146](https://github.com/REMAREMA6/simple-mailer/actions/runs/49047089146), but actual Brevo sender/domain verification remains pending. O-005 composition acceptance passed in [49047089091](https://github.com/REMAREMA6/simple-mailer/actions/runs/49047089091).
5. Neon operations use the connected Neon integration directly for inspection and approved additive migrations. GitHub Actions remains the code CI runner. Do not assume the Neon API token is a PostgreSQL connection URL or add a database secret to Actions without owner approval.
6. O-011 contract checks passed in [49047089080](https://github.com/REMAREMA6/simple-mailer/actions/runs/49047089080). Render has no existing Simple Mailer service. The available workspace is `Rema6's workspace`; confirm with the owner before creating paid infrastructure. Then inspect required env vars, inject the Neon pooled connection URL securely, deploy on the smallest suitable paid always-on plan in Frankfurt, verify `/health`, and test restart/recovery. Do not claim live deployment until verified.
7. O-006 must not send until O-011 is live. Provider acceptance must use only an explicit allowlist of owner-controlled test addresses. Any non-allowlisted recipient blocks the whole operation before the first provider request. A Brevo API key and owner-controlled test-address allowlist are needed; the Neon key is not a Brevo credential. No email has been sent yet.
8. Continue O-007 through O-013 in architecture registry order. Update each GitHub issue and this workspace tracker as work proceeds. Do not close issues or mark outcomes complete without all acceptance evidence.

## Safety boundaries
- No real-recipient email sending.
- No secrets committed or printed.
- No destructive database reset against the shared Neon database.
- Do not alter the Architect's branch.
- Do not mark an outcome complete without its required evidence.
- Ask the owner only for genuine product decisions or missing access; do not interrupt for routine engineering choices.
