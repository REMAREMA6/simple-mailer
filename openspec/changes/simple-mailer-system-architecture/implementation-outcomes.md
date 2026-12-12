# Implementation Outcomes

The canonical ordered outcomes, dependencies, authorities and acceptance evidence are maintained in [the Implementation Outcomes Register](../../outcomes-registry.md). This artifact records the complete outcome set; it is not a developer task breakdown.

## Owner-approved build order

1. O-002 Neon persistence foundation.
2. O-001 Authentication and single-account protection (depends on O-002).
3. O-011 Render paid always-on deployment (immediately after login; depends on O-001 and O-002).
4. O-003 Sender identity and authenticated domain; O-004 manual contact and group management.
5. O-005 Plain-text composition, drafts and templates (no attachments).
6. O-006 Brevo sending, first tested only on owner-controlled addresses (requires O-011 hosting).
7. O-007 Durable bulk execution and recovery.
8. O-008 Unsubscribe and suppression, implemented after the sending test phase (requires O-011 hosting).
9. O-009 Brevo delivery and bounce event ingestion through a secret-protected HTTPS webhook (requires O-011 hosting).
10. O-010 Operational send history.
11. O-012 Provider policy and production-send gate.
12. O-013 Evidence provenance and operational verification.

## Release boundary

Neon persistence is implemented before login; paid always-on Render hosting is deployed immediately after login and before end-to-end send, unsubscribe or Brevo event testing. The initial sending phase is restricted to an explicit allowlist of owner-controlled test addresses. Any operation containing a non-allowlisted address is blocked before the first provider request. After sending is proven, unsubscribe/suppression is implemented and tested. Real-recipient sending remains disabled until both sending and unsubscribe pass their acceptance evidence and the Brevo account, sender, webhook, quota, policy and deployment gates are verified.

No outcome is complete until its runtime acceptance evidence exists.
