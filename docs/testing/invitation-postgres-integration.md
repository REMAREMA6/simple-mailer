# Invitation PostgreSQL integration test

The invitation service integration test is opt-in and runs only when
`INVITATION_TEST_DATABASE_URL` is present. It must point to a disposable Neon
branch, never the production branch.

## Prepared test branch

- Project: `soft-math-99132004`
- Branch: `simple-mailer-invitations-test`
- Branch ID: `br-twilight-queen-bgjbeyc0`
- Console: https://console.neon.tech/app/projects/soft-math-99132004/branches/br-twilight-queen-bgjbeyc0

Migration `0006_client_signup_invitations` is applied on this branch. The
branch was verified to contain zero accounts and zero invitations after the
schema and SQL-path checks.

## Enable the service-level test in GitHub Actions

1. In Neon, open the prepared test branch and copy its connection string.
2. In GitHub, open **Settings → Secrets and variables → Actions**.
3. Create a repository secret named `INVITATION_TEST_DATABASE_URL` and paste
   the test-branch connection string. Do not use the production connection
   string and do not commit the value to the repository.
4. Run the **O-001 authentication acceptance** workflow, or push a change that
   triggers it.

The test checks that the branch has migration 0006 and starts with no account
or invitation rows. It exercises the real `InvitationService` against
PostgreSQL, including wrong-email attempts, replacement links, expiry,
revocation, one-time redemption, token hashing, and concurrent replay. A
second integration test exercises the actual Fastify administrator and signup
HTTP routes against PostgreSQL: unauthorized admin access, invitation
creation, token-hash-only persistence, email mismatch, successful account
creation, Argon2id hashing, replay rejection, and the single-account guard.
Both tests remove only the records they create.

The browser acceptance suite also checks the signup token fragment handling
and administrator create/revoke screens. The combined O-001 run
[49082854786](https://github.com/REMAREMA6/simple-mailer/actions/runs/49082854786)
passed: 55 tests passed, 0 failed, and 6 were skipped because they belong to
other opt-in Neon integration suites. The isolated test branch was verified
clean afterward (zero accounts, invitations, and invitation audit events).

## Render staging verification still required

The existing Render service `simple-mailer-3q2c` is connected to the
production database and must not be used for disposable signup testing. The
production database has not received migration 0006.

A dedicated, free-tier staging Blueprint has been created and planned:
- Blueprint: `simple-mailer-invitation-test`
- Blueprint ID: `exs-dcf4pud6e07s73bis3d0`
- Planned service: `simple-mailer-invitation-test-tm96`
- [Review and approve the staging Blueprint sync](https://dashboard.render.com/blueprint/exs-dcf4pud6e07s73bis3d0/sync/exe-dcf4pul6e07s73bis4ag)
- Source file: `render.invitation-test.yaml`

No staging service has been created yet. The sync plan creates one separate
Frankfurt free web service and leaves the existing production-connected
service unchanged. It requires exactly one manual environment value:

1. Open the Blueprint sync link above and review the planned new service.
2. Approve the sync in the Render Dashboard. When prompted for
   `DATABASE_URL`, paste the connection string from the
   `simple-mailer-invitations-test` Neon branch above. Never use the
   production connection string.
3. Render generates `RATE_LIMIT_PEPPER` and
   `INVITATION_ADMIN_TOKEN` automatically. The service sets
   `NODE_ENV=production`; the application derives `APP_BASE_URL` from
   Render's documented `RENDER_EXTERNAL_URL` platform variable.
4. After the service is live, verify `/health`, open
   `/admin/invitations`, create a link for an owner-controlled disposable
   address, complete signup and login, then verify the account and consumed
   invitation in the isolated branch. Remove only that disposable account and
   its invitation/audit records after the live test.

Do not issue a real client invitation or apply migration 0006 to production
until the staging flow has passed and the production rollout is explicitly
approved.

If the GitHub Actions secret is absent, the PostgreSQL tests are reported as
skipped; the rest of the acceptance suite still runs.
