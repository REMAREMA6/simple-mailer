# O-005 — Composition, drafts and templates

## Composition modes

- Individual: one or more explicitly entered recipient email addresses.
- Bulk: one or more reusable recipient groups. Group membership occurrences are flattened in selected-group order and then group position order. Duplicate occurrences remain separate.
- Mixing an individual address with group selection is rejected.
- Subject and message body are composed as plain text. No rich-text editor, CC/BCC fields or attachment controls are provided. The send worker may generate a safe HTML alternative for the optional unsubscribe anchor.
- A per-composition Reply-To is required for review. The optional sender-level default may prefill the field, but Reply-To is never inferred from the From address.
- Include unsubscribe link is an optional per-message checkbox and defaults off. When selected, the worker creates a recipient-specific unsubscribe URL and renders it as a clean HTML anchor; when not selected, no unsubscribe token or link is added.
- The review modal shows the configured From identity, Reply-To, exact subject/body, eligible recipient list, exclusions, separate message count, sending-limit impact, and selected unsubscribe choice.
- Suppressed and invalid recipients are excluded from the eligible list. O-008 supplies unsubscribe-token and suppression handling; O-006 enforces send limits and provider submission.
- Compose actions are Draft, Template, and Review & Send. Review & Send opens the final review modal; the explicit Send action is inside that modal.

## Drafts

Drafts persist composition mode, individual recipient or selected group IDs, subject, plain-text body, per-send Reply-To, and the optional unsubscribe-link choice. Incomplete drafts may be saved and restored. Individual drafts cannot contain group IDs; bulk drafts cannot contain an individual address.

## Templates

Templates persist a unique case-insensitive name, subject and plain-text body. Applying a template copies those fields into the editor only; it never mutates the stored template or recipient groups. The unsubscribe choice remains a per-composition setting, not a template-wide default. Templates can be created, edited, listed and deleted.

## Persistence and routes

- Neon migrations: 0005_composition_drafts_templates.sql and 0011_optional_unsubscribe_preference.sql.
- Drafts remain in drafts; templates remain in email_templates.
- Immutable send-operation records retain the unsubscribe choice alongside the message snapshot.
- Composition preview reads sender identity, recipient groups, ordered group occurrences and active suppression entries.
- Routes: /compose, /api/composition/context, /api/composition/preview, /api/drafts, /api/templates and their item routes. All require an authenticated owner session.

## Verification

Unit and integration tests cover individual/bulk preview, both unsubscribe checkbox states, draft persistence and restore, duplicate occurrence handling, suppression exclusions, Reply-To, sender verification blocking, and template uniqueness. Browser UI checks verify the three-action row, modal review, final Send action, checkbox visibility, both preview states, and mobile/desktop layouts. CI provider calls are mocked; production acceptance requires the live website and real email delivery to the user's own inboxes.
