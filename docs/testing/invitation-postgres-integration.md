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
revocation, one-time redemption, token hashing, and concurrent replay. It
removes only the test records it created.

If the secret is absent, the test is reported as skipped; the rest of the
acceptance suite still runs.
