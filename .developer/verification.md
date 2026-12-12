# Verification Policy

CI and acceptance checks enforce Simple Mailer's approved software rules. Reference-software research in issue #10 is separate evidence, not a substitute for product requirements.

## Required practice
1. Derive checks from approved outcomes, architecture requirements or approved software rules.
2. Add checks with the implementation they protect.
3. Run checks in GitHub Actions for relevant pushes and pull requests.
4. Retain test output and acceptance evidence as Actions artifacts.
5. Link workflow runs and evidence from the corresponding outcome issue and tracker.
6. A failed or missing required check blocks completion.
7. O-006 provider tests must use only owner-controlled test recipients and reject the entire operation before submission if any recipient is outside the explicit allowlist.

## Neon execution boundary
- All Neon operations MUST execute in GitHub Actions using the repository's existing Neon secret.
- This includes connectivity checks, applying migrations, schema changes, database setup/seeding and database-backed acceptance tests.
- Do not run Neon CLI, psql, SQL or database mutations from a local/agent terminal.
- Reference the secret in workflow environment variables; never echo it, print it, put it in artifacts, or commit it.
- Workflows must fail clearly when the expected secret is unavailable, without displaying its value.
- Database migrations must be versioned in the repository and applied by an explicit, reviewable Actions workflow. Do not run destructive/reset operations against the shared Neon database.

## Evidence classes
- Automated: unit, integration, database, security, API and end-to-end checks.
- Runtime: observable behaviour of the running application.
- External contract: provider, hosting and protocol facts verified against authoritative current sources/account configuration.
- Operational: restart/recovery, secrets configuration, webhook delivery and deployment records.

A test is not evidence until it has actually run. Architecture documents and planned test names do not count as passed evidence.
