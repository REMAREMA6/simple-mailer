# O-005 — Composition, drafts and templates

## Composition modes

- **Individual:** one explicit recipient email.
- **Bulk:** one or more reusable recipient groups. Group membership occurrences are flattened in selected-group order and then group position order. Duplicate occurrences remain separate.
- Mixing an individual address with group selection is rejected.
- Subject and body are plain text only. No HTML editor, CC/BCC fields or attachment controls are provided.
- A per-composition Reply-To is required for preview. The optional sender-level default may prefill the field, but Reply-To is never inferred from the From address.
- The preview shows the configured From identity, Reply-To, exact subject/body, eligible recipient list, exclusions, separate message count and send-limit impact.
- Suppressed and invalid recipients are excluded from the eligible list. O-008 supplies the final unsubscribe-token/send integration; O-006 enforces send limits and submission.
- O-005 intentionally has no send endpoint or Send button.

## Drafts

Drafts persist composition mode, individual recipient or selected group IDs, subject, plain-text body and per-send Reply-To. Incomplete drafts may be saved and restored. Individual drafts cannot contain group IDs; bulk drafts cannot contain an individual address.

## Templates

Templates persist a unique case-insensitive name, subject and plain-text body. Applying a template copies those fields into the editor only; it never mutates the stored template or recipient groups. Templates can be created, edited, listed and deleted.

## Persistence and routes

- Neon migration: `0005_composition_drafts_templates.sql`.
- Drafts remain in `drafts`; templates remain in `email_templates`.
- Composition preview reads sender identity, recipient groups, ordered group occurrences and active suppression entries.
- Routes: `/compose`, `/api/composition/context`, `/api/composition/preview`, `/api/drafts`, `/api/templates` and their item routes. All require an authenticated owner session.

## Verification

Unit tests cover individual/bulk preview, duplicate occurrence handling, suppression exclusions, Reply-To, sender verification blocking, draft restoration and template uniqueness. Neon integration tests run in rollback-only transactions and verify draft/template CRUD and persisted recipient context. Playwright checks the compose UI at desktop and mobile viewports and captures screenshots in the O-005 Actions artifact.
