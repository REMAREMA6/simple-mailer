# Tasks

- [x] 1. Add additive Neon migration for invitation records and lifecycle constraints (migration file created; database application still pending).
- [x] 2. Implement invitation token generation, hashing, validation and expiry; revocation service exists, but administrator revocation workflow remains pending.
- [x] 3. Implement atomic invitation redemption and account creation in one database transaction.
- [x] 4. Add invitation-only signup page and server routes; keep public signup closed otherwise.
- [x] 5. Add separate administrator authentication and invitation management UI/API (protected Render admin page, token-checked create/revoke endpoints).
- [ ] 6. Add disposable test-account invitation workflow without developer identity.
- [ ] 7. Add unit, database and browser tests for expiry, email binding, replay, concurrency and unauthorized admin access.
- [x] 8. Remove obsolete single-account owner bootstrap code, tests, package command and workflow.
- [x] 9. Update deployment environment documentation and outcome evidence.
- [ ] 10. Deploy to Render and verify the complete test-account signup flow before creating a real client invitation.

## Owner decision still needed

The current application schema and data access model enforce one client login. The request to create another one-time signup link for another person after the first person has registered would require multiple accounts and tenant isolation across contacts, groups, drafts, sender settings and send history. Do not relax the singleton account constraint or issue a second account invitation until the owner confirms whether multiple people need separate logins to the same client workspace.
