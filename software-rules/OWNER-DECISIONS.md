# Simple Mailer — owner decisions required to close evidence gaps

This register translates the 12 unresolved entries in [inferred/rules.json](inferred/rules.json) into product decisions. These are not defects in the reference captures: they are properties that cannot be settled by copying a reference application or by inventing a generic inferred rule.

**Current state:** all 15 Software Rules facets have an explicit runtime, source and inference-stage disposition. Runtime evidence is partial for every facet; source evidence is captured for 14 facets and not-needed for the current empirical performance properties; the inference stage contains five standards-backed proposals and 12 retained gaps. The open items below prevent a full product-level completion claim.

## Decisions in dependency order

### 1. Mail provider and transport boundary
**Related gaps:** `GAP-INTEGRATIONS-001`, `GAP-CONFIGURATION-001`, `GAP-SECURITY-001`.

Choose the intended mailbox/SMTP provider or confirm that the product must remain provider-neutral for now. This determines which authentication/TLS contract, numeric quotas, rate limits, message-size caps, delivery events, scheduling limits and credential/secret lifecycle can be researched. Until a provider is selected, provider-specific limits must remain unresolved.

### 2. Authentication ownership
**Related gap:** `GAP-IDENTITY-001` (also `GAP-SECURITY-001`).

Clarify whether Simple Mailer will verify user credentials itself, delegate authentication to an IMAP/mailbox provider, or use another identity service. This determines who owns password verification, failed-login throttling, lockout, account recovery, session lifecycle and secret storage. Verifier-specific standards must not be applied to a provider-delegated flow without checking responsibility boundaries.

### 3. Account and authorization model
**Related inferred proposal:** `INF-AUTHORIZATION-001`.

Confirm whether the product supports one user with multiple mailboxes, multiple independent users, shared mailboxes, teams/roles, or some combination. The proposed function- and data-specific access rule is unverified until the principal/resource model is known and direct-object tests can cover every object type.

### 4. Bulk import policy
**Related gaps:** `GAP-DATA-001`, `GAP-BUSINESS-001`.

Define accepted file formats, required columns, address normalization, duplicate handling, malformed-row behaviour, row-level error reporting, maximum file/row size, and whether import is all-or-nothing or permits partial acceptance. Existing references differ, so there is no single reference behaviour to treat as the product rule.

### 5. Bulk job and retry semantics
**Related gaps:** `GAP-PERSISTENCE-001`, `GAP-BACKGROUND-001`, `GAP-ERRORS-001`.

Decide whether bulk sends need a durable server-side queue, how progress/checkpoints are stored, whether restart resumes or restarts, how duplicates are prevented, what a user can retry, and how ambiguous SMTP acceptance is reconciled. The runtime evidence shows that blindly restarting after an uncertain SMTP outcome can duplicate messages; the safe product policy is not determined by SMTP alone.

### 6. API boundary
**Related gap:** `GAP-API-001`.

Confirm whether the application exposes only private UI/backend endpoints or also a public/partner API. If a public API is required, define consumers, resources, authentication, mutation scope, versioning and error contract before inferring API rules.

### 7. Template and message data persistence
**Related gaps:** `GAP-DATA-001`, `GAP-PERSISTENCE-001`.

Confirm which data is browser-local versus server-side: templates, drafts, sent history, contacts, imports, job progress and settings. Current JMAP runtime evidence captures a browser-local template record only; it does not establish cross-device or server persistence for Simple Mailer.

### 8. Production configuration and deployment
**Related gap:** `GAP-CONFIGURATION-001`.

Choose the deployment environment and define environment separation, secret injection/rotation, HTTPS termination, database ownership/backups and operational configuration. Reference defaults and disposable test-container values are not production requirements.

### 9. Performance envelope
**Related gap:** `GAP-PERFORMANCE-001`.

Set representative message counts, maximum import size, expected concurrent users/jobs, target latency for key operations, and acceptable CPU/memory/storage budgets. The existing 22-message browser sample is a bounded observation, not a product SLO or capacity benchmark.

### 10. Workflow scope
**Related gap:** `GAP-BEHAVIOUR-001`.

Confirm which reference-specific behaviours are required in Simple Mailer and which are intentionally excluded: Inbox refresh/sync, compose/drafts, saved responses/templates, individual send, bulk send, status/history, recovery and scheduling. A reference's behaviour is evidence, not automatic product scope.

## Standards-backed proposals awaiting owner review

- `INF-MESSAGING-001`: SMTP acceptance/relay hand-off is distinct from final mailbox delivery (RFC 5321 §6.1).
- `INF-INTERFACE-001`: keyboard operability baseline (WCAG 2.2 SC 2.1.1).
- `INF-INTERFACE-002`: focused component not entirely obscured (WCAG 2.2 SC 2.4.11).
- `INF-AUTHORIZATION-001`: function-level and data-specific access control (OWASP ASVS 5.0.0 V8.2.1/V8.2.2).
- `INF-SECURITY-001`: conditional CSPRNG/128-bit reference-session-token rule (OWASP ASVS 5.0.0 V7.2.3).

All five remain unverified and not approved. Their cited standards do not prove that any reference or Simple Mailer implementation conforms.

## What can proceed without these decisions

Runtime/source evidence can continue to be expanded for the pinned references, and existing bounded properties can be retested. Product-level conclusions that depend on the decisions above must remain open; no numeric provider limits, durable retry guarantees, production security posture or performance SLO should be invented.
