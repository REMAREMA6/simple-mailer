# Implementation Outcomes

The canonical ordered outcomes, dependencies, authorities and acceptance evidence are maintained in [the Implementation Outcomes Register](../../outcomes-registry.md). This artifact records the complete outcome set; it is not a developer task breakdown.

## Owner-approved build order

1. O-001 Authentication and single-account protection.
2. O-002 Neon persistence foundation.
3. O-003 Sender identity and authenticated domain; O-004 manual contact and group management.
4. O-005 Plain-text composition, drafts and templates (no attachments).
5. O-006 Brevo sending, first tested only on owner-controlled addresses.
6. O-007 Durable bulk execution and recovery.
7. O-008 Unsubscribe and suppression, implemented after the sending test phase.
8. O-009 Brevo delivery and bounce event ingestion through a secret-protected HTTPS webhook.
9. O-010 Operational send history.
10. O-011 Render paid always-on deployment.
11. O-012 Provider policy and production-send gate.
12. O-013 Evidence provenance and operational verification.

## Release boundary

The initial sending phase is restricted to an explicit allowlist of owner-controlled test addresses. Any operation containing a non-allowlisted address is blocked before the first provider request. After sending is proven, unsubscribe/suppression is implemented and tested. Real-recipient sending remains disabled until both sending and unsubscribe pass their acceptance evidence and the Brevo account, sender, webhook, quota, policy and deployment gates are verified.

No outcome is complete until its runtime acceptance evidence exists.
