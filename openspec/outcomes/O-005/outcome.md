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

### GitHub Actions completion gate

This outcome is not complete when implementation is merely reported as finished. At the end of its implementation, a dedicated GitHub Actions outcome-acceptance run MUST execute against the exact implementation commit. Every bullet in the Acceptance evidence section above MUST map to an executable check in this outcome's acceptance suite; checks must exercise the running application and relevant external service/runtime behaviour where applicable, not only source structure, types, linting or declared contracts. The run must publish test results and supporting runtime evidence as a retained workflow artifact. The workflow must fail if a required check or required evidence is missing or fails. The outcome may be marked complete/closed only after that outcome-specific GitHub Actions run succeeds and its run URL, commit SHA and evidence artifact are recorded. A passing OpenSpec/document-format check alone does not satisfy this gate. Implementation pull requests must also run the relevant outcome checks on proposed changes; the final completion run is the explicit end-of-outcome verification.