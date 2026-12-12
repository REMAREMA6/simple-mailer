# Verification Policy

## Purpose
CI and acceptance checks enforce Simple Mailer's own approved software rules. The reference-software research in issue #10 is a separate evidence source; it is not a substitute for Simple Mailer's product requirements.

## Required practice
1. Derive each check from an approved outcome, architecture requirement or approved software rule.
2. Add the check with the implementation it protects.
3. Run checks in GitHub Actions for relevant pushes and pull requests.
4. Retain test output and other acceptance evidence as Actions artifacts where appropriate.
5. Link the workflow run and relevant evidence from the corresponding outcome issue and tracker.
6. A failed or missing required check blocks completion.
7. Keep provider integration tests isolated from real recipients; O-006 is restricted to owner-controlled test addresses and must block the whole operation if any recipient is outside the explicit allowlist.

## Evidence classes
- Automated: unit, integration, database, security, API and end-to-end checks.
- Runtime: observable behaviour of the running deployed application.
- External contract: provider, hosting and protocol facts verified against authoritative current sources/account configuration.
- Operational: restart/recovery, secrets configuration, webhook delivery and deployment records.

A test is not evidence until it has actually run. Architecture documents and planned test names do not count as passed evidence.
