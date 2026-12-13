# Tasks

- [x] 1. Add additive Neon migration for invitation records and lifecycle constraints (applied and verified on the isolated invitation test branch; not applied to production).
- [x] 2. Implement invitation token generation, hashing, validation, expiry and administrator create/revoke workflow.
- [x] 3. Implement atomic invitation redemption and account creation in one database transaction.
- [x] 4. Add invitation-only signup page and server routes; keep public signup closed otherwise.
- [x] 5. Add separate administrator authentication and invitation management UI/API (protected Render admin page, token-checked create/revoke endpoints).
- [x] 6. Add disposable test-account invitation workflow without developer identity (randomized test identity, real PostgreSQL account creation and cleanup).
- [x] 7. Add unit, database, HTTP-route and browser tests for expiry, email binding, replay, concurrency and unauthorized admin access.
- [x] 8. Remove obsolete single-account owner bootstrap code, tests, package command and workflow.
- [x] 9. Update deployment environment documentation and outcome evidence.
- [x] 10a. Create and deploy dedicated Render Free staging service against isolated Neon test branch. Service `srv-dcf4t556e07s73bj8jpg` (`simple-mailer-invitation-test-tm96`) is live at deploy `dep-dcf4v3etlv9c73cdr2t0`, commit `692b73b3455ef4fa028348def92c0c2cd6f0dc80`; isolated Neon branch compute became active after app startup, and branch currently has zero accounts, invitations, audit events and contacts.
- [ ] 10b. Verify `/health` HTTP 200 with database readiness; verify signup/admin pages, unauthenticated invitation creation rejection, invalid signup rejection and protected contacts API; complete disposable invitation signup/login lifecycle; verify persistence across restart/redeploy and clean up test records. Never create the real client's account or invitation.

## Owner decision still needed

The current application schema and data access model enforce one client login. The request to create another one-time signup link for another person after the first person has registered would require multiple accounts and tenant isolation across contacts, groups, drafts, sender settings and send history. Do not relax the singleton account constraint or issue a second account invitation until the owner confirms whether multiple people need separate logins to the same client workspace.
