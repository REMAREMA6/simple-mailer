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
- [x] 10b. Run the `Invitation staging live smoke` workflow against the isolated Render staging URL. GitHub Actions [run 49086055979](https://github.com/REMAREMA6/simple-mailer/actions/runs/49086055979) passed database-ready `/health`, signup/admin page content and security headers, unauthenticated invitation creation rejection, invalid signup rejection, protected contacts API, email binding, one-time redemption, replay rejection, Argon2id storage, login/session and authenticated contacts access. The runner used only `INVITATION_TEST_DATABASE_URL` for isolated Neon branch `br-twilight-queen-bgjbeyc0`, generated an `example.invalid` test identity, cleaned up only its own records and verified 0 accounts, invitations, audit events and contacts. The first runs exposed a missing-lockfile `npm ci` assumption, corrected to a lockfile-free pg-only install; an overlapping acceptance run also collided with the temporary invitation, and the rerun after cleanup passed. O-001 CI [run 49086055929](https://github.com/REMAREMA6/simple-mailer/actions/runs/49086055929) passed 61 tests (55 passed, 6 skipped, 0 failed), type-check, build and desktop/mobile UI acceptance. Never create the real client's account or invitation.
- [ ] 10c. Verify a disposable marker survives a staging-only Render redeploy, then clean it up and verify the isolated branch is empty. Also record a Free-tier sleep/wake recovery observation. Production service/database remain untouched.

## Owner decision still needed

The current application schema and data access model enforce one client login. The request to create another one-time signup link for another person after the first person has registered would require multiple accounts and tenant isolation across contacts, groups, drafts, sender settings and send history. Do not relax the singleton account constraint or issue a second account invitation until the owner confirms whether multiple people need separate logins to the same client workspace.
