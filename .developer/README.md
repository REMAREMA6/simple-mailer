# Simple Mailer — Developer Workspace

This directory is the persistent working record for implementing the approved Simple Mailer outcomes. It contains plans, decisions, software rules, implementation status, verification evidence and handoffs. It does not contain the application deliverables themselves.

## Authorities
- Product/system requirements: `openspec/changes/simple-mailer-system-architecture/`
- Ordered outcome register: `openspec/outcomes-registry.md`
- Outcome execution issues: GitHub issues #12–#24 (O-001–O-013)
- Reference Software Rules research: issue #10 and `software-rules/` when captured

The approved outcome register is the contract. Do not silently change product behaviour, architecture, dependencies or acceptance criteria while implementing. Record a discovered conflict and resolve it through the appropriate architecture/owner path before proceeding.

## Build order
1. O-002 — Neon persistence foundation
2. O-001 — Authentication and single-account protection
3. O-011 — Render paid always-on deployment
4. O-003 — Sender identity and authenticated domain
5. O-004 — Contact and group management
6. O-005 — Plain-text composition, drafts and templates
7. O-006 — Brevo sending (owner-controlled test addresses only)
8. O-007 — Durable bulk execution and recovery
9. O-008 — Unsubscribe and suppression
10. O-009 — Brevo delivery and bounce events
11. O-010 — Operational send history
12. O-012 — Provider policy and production-send gate
13. O-013 — Evidence provenance and operational verification

Dependencies in the outcome register remain binding.

## Working rules
- Implement one outcome at a time, respecting dependencies.
- Update its GitHub issue as work progresses: queued, in progress, implementation complete, verification results, remaining gaps and evidence links.
- Keep this workspace current in the same changes as implementation.
- An outcome is complete only when its stated acceptance evidence has passed and is retained. A commit, merged code or a passing build alone is not acceptance.
- Never report architecture as implementation evidence or claim an unrun test passed.
- Add automated checks with the functionality they verify; CI must enforce Simple Mailer software rules as they become implementable.
- Keep secrets out of source control. Use synthetic data and owner-controlled test recipients only.
- Real-recipient sending remains blocked until O-012's prerequisites and provider/policy gates are verified.
- Do not implement or claim unsupported exactly-once delivery or legal compliance.
- Do not overwrite or merge the Architect's branch. This developer workspace is based on the approved architecture branch.

## Workspace files
- `outcome-tracker.md`: live status and evidence index for all outcomes.
- `verification.md`: verification policy and evidence requirements.
- `decisions.md`: implementation discoveries, unresolved questions and approved decisions.
- `handoff.md`: current continuation point for the next developer session.
