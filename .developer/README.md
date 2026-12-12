# Simple Mailer — Developer Workspace

This directory is the persistent engineering record for implementing the approved outcomes. It contains plans, software rules, implementation status, verification evidence and handoffs. The application deliverables themselves remain outside this workspace.

## Authorities
- Product/system requirements: `openspec/changes/simple-mailer-system-architecture/`
- Ordered outcomes: `openspec/outcomes-registry.md`
- Outcome issues: GitHub #12–#24 (O-001–O-013)
- Reference Software Rules research: issue #10 and `software-rules/`

The approved outcome register is the contract. Do not silently change product behaviour, architecture, dependencies or acceptance criteria.

## Build order
1. O-002 Neon persistence
2. O-001 authentication
3. O-011 Render paid always-on deployment
4. O-003 sender identity
5. O-004 contacts and groups
6. O-005 composition, drafts and templates
7. O-006 Brevo test-address sending
8. O-007 durable bulk execution and recovery
9. O-008 unsubscribe and suppression
10. O-009 Brevo events
11. O-010 send history
12. O-012 provider policy and production-send gate
13. O-013 evidence provenance and operational verification

Dependencies in the outcome register remain binding.

## Working rules
- Implement one outcome at a time and respect dependencies.
- Update its GitHub issue throughout implementation with progress, changes, Actions runs, acceptance results, evidence and remaining gaps.
- Keep this workspace current alongside implementation.
- An outcome is complete only when all acceptance evidence passes and is retained.
- Never report architecture as implementation evidence or claim an unrun test passed.
- Add automated checks with the functionality they protect; CI enforces Simple Mailer's own rules.
- **All Neon database operations (connection checks, migrations, schema changes, seeding and database acceptance tests) MUST run through GitHub Actions using the repository's existing Neon secret. Never run Neon CLI/SQL/database operations from a local or agent terminal. Never print or expose the secret.**
- Use GitHub Actions for CLI-related operations. Record workflow run links and outcomes in the relevant issue.
- Keep secrets out of source control. Use synthetic data and owner-controlled test recipients only.
- Real-recipient sending remains blocked until O-012 prerequisites and provider/policy gates are verified.
- Do not claim exactly-once delivery or legal compliance without evidence.
- Do not overwrite or merge the Architect's branch.

## Workspace files
- `outcome-tracker.md`: status and evidence index.
- `verification.md`: verification policy.
- `decisions.md`: discoveries and approved decisions.
- `handoff.md`: continuation point.
