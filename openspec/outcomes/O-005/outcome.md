# Outcome O-005 — Plain-text composition, drafts and templates

### Observable result

The owner can compose an individual message or one shared bulk message using a subject and plain-text body. HTML composition and attachments are outside the approved baseline. Bulk composition selects one or more groups, previews the final content and recipient/exclusion counts, and makes clear that each eligible recipient occurrence will receive a separate message. The operation's Reply-To is configured separately from the sender identity.

Drafts persist and can be restored without sending. Named templates can be created, viewed, edited, deleted and applied; applying a template does not mutate the saved template. The preview represents the exact plain-text content to be submitted, including recipient-specific unsubscribe content when that capability is available.

### Acceptance evidence

- Subject/body validation blocks incomplete submissions.
- Plain-text preview matches the content passed to the server-side submission boundary.
- No HTML editor, attachment control or attachment submission path is exposed.
- Drafts survive reload/restart and restoring a draft does not send it.
- Template CRUD persists; applying/editing a message does not mutate the source template.
- Bulk preview shows sender, Reply-To, subject, body, recipient occurrences and exclusions, and explains per-recipient submission/quota semantics.

### Authority

Product capability coverage; owner decision dated 2026-12-12 selecting plain text only and no attachments; accepted architecture design.

### Dependencies / open decisions

Depends on O-001 through O-004. Recipient-specific unsubscribe preview is completed with O-008; this outcome must not claim unsubscribe is operational before O-008 passes.