# Verification Policy

CI and acceptance checks enforce Simple Mailer's approved software rules. Reference-software research in issue #10 is separate evidence, not a substitute for product requirements.

## Required practice
1. Derive checks from approved outcomes, architecture requirements or approved software rules.
2. Add checks with the implementation they protect.
3. Run code checks in GitHub Actions for relevant pushes and pull requests.
4. Retain test output and acceptance evidence as Actions artifacts.
5. Link workflow runs and evidence from the corresponding outcome issue and tracker.
6. A failed or missing required check blocks completion.
7. O-006 provider tests must use only owner-controlled test recipients and reject the entire operation before submission if any recipient is outside the explicit allowlist.

## Neon execution boundary
- Use the connected Neon integration for direct database inspection and approved additive migrations; do not run SQL or Neon CLI from a local/agent terminal.
- GitHub Actions runs code CI. Database-backed Actions tests require a deliberately configured database connection secret; they must not assume an API token is a PostgreSQL connection URL.
- Never print credentials, include them in artifacts, or commit them.
- Keep migrations versioned, additive and reviewable. Do not run destructive/reset operations against the shared Neon database.
- Record whether each DB verification ran through the Neon integration or Actions.

## Evidence classes
- Automated: unit, integration, database, security, API and end-to-end checks.
- Runtime: observable behaviour of the running application.
- External contract: provider, hosting and protocol facts verified against authoritative current sources/account configuration.
- Operational: restart/recovery, secrets configuration, webhook delivery and deployment records.

A test is not evidence until it has actually run. Architecture documents and planned test names do not count as passed evidence.
