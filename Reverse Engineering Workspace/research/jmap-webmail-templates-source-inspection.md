# JMAP Webmail 1.7.3 — source inspection and template reference record

**Purpose:** complete reusable email-template workflow (Roundcube saved responses do not store a subject).
**Repository:** https://github.com/root-fr/jmap-webmail
**Immutable source revision:** `fc7b22a74a50877c984b5e3427fe086a434d0ad0`
**Release:** 1.7.3
**Licence:** MIT (repository LICENSE at the pinned revision)
**Inspection date:** 2026-12-11
**Evidence class:** source-derived and declared project documentation only. No runtime execution is claimed in this report.

## Why this reference was selected

Roundcube 1.7.7's saved responses store a name and body data but no subject field. This reference implements a dedicated email-template manager and composer picker, so it fills the missing subject-plus-body template capability. It is used only to understand that feature; its unrelated calendar, contacts, filters, multi-account, and groupware capabilities are excluded.

## Software and dependencies inspected

| Software / component | Exact pin or identity | Role |
|---|---|---|
| JMAP Webmail | `root-fr/jmap-webmail@fc7b22a74a50877c984b5e3427fe086a434d0ad0` | Reference webmail application |
| Next.js | `package.json` at the pinned revision; declared `^16.3.5` | Web application framework |
| React / React DOM | declared `^19.3.0` | UI runtime |
| Zustand + persist middleware | declared `^5.0.9` | Client template state and persistence |
| DOMPurify | declared `^3.4.15` | Sanitizes imported/substituted template text |
| Playwright | declared `^1.63.0` dev dependency | Browser automation framework; no runtime scenario claimed here |
| Stalwart Mail Server | README identifies it as the target JMAP server | JMAP backend dependency; no live server was contacted |
| JMAP | README identifies RFC 8620 client implementation | Mail protocol; protocol claims require separate RFC evidence |

All version ranges above are the project's declarations at the immutable source revision, not a claim that a particular resolved package build was installed. The lockfile is committed at the same revision.

## Source-derived behaviour

1. **Template record:** `lib/template-types.ts` defines an email template with id, name, subject, body, category, optional default To/Cc/Bcc recipients, optional sender identity, favourite flag, and created/updated timestamps.
2. **Create/edit validation:** `components/templates/template-form.tsx` captures name, category, subject, body, optional default recipients and sender identity. It validates a non-empty name with a maximum length of 200 characters, splits recipient lists on commas, and calls the supplied save callback.
3. **Management:** `components/templates/template-manager-modal.tsx` provides create, edit, delete, duplicate, favourite and search operations. It displays a confirmation step for deletion.
4. **Selection:** `components/templates/template-picker.tsx` offers search, categories, favourites and recent templates. Selecting a template records usage. Templates with placeholders open a fill-in step before insertion.
5. **Composer application:** `components/email/email-composer.tsx::handleTemplateSelect` substitutes values into subject and body. In new-compose mode it replaces the current subject/body and applies stored default To/Cc/Bcc values when present. In reply/forward modes it prepends the filled template body to the existing body; subject and recipients are not replaced by this branch. A template sender identity is selected when specified.
6. **Placeholder behaviour:** `lib/template-utils.ts` extracts `{{name}}` variables, preserves unresolved variables when no value is supplied, strips HTML from replacement values using DOMPurify, and supplies date/day-of-week and sender-name autofill values where available. Recipient name/company are listed as built-in placeholders but require user/context values.
7. **Persistence:** `stores/template-store.ts` uses Zustand `persist` with storage key `template-storage` and version 1. The persist middleware's default browser storage is localStorage. This is client/browser-local persistence, not mailbox-server or cross-device synchronization.
8. **Import/export:** Settings exports templates as JSON and imports JSON files. The UI limits import files to 1 MiB. The utility validates JSON/type/version/array shape, sanitizes textual fields, and reports invalid entries.
9. **Search:** the manager filters on template name, subject and category (not body) through `filterTemplates`.
10. **Usage:** the store keeps up to five recently used template IDs; favourites are separate.

## Exact inspected source paths

All paths below are from the immutable revision above:
- `README.md`
- `package.json`
- `docker-compose.yml`
- `playwright.config.ts`
- `components/settings/template-settings.tsx`
- `components/templates/template-form.tsx`
- `components/templates/template-manager-modal.tsx`
- `components/templates/template-picker.tsx`
- `components/templates/placeholder-fill-modal.tsx`
- `components/email/email-composer.tsx`
- `stores/template-store.ts`
- `lib/template-types.ts`
- `lib/template-utils.ts`
- `lib/__tests__/template-utils.test.ts`

## Runtime status and limitations

- **Browser/runtime UI execution:** not yet performed. Source inspection and unit tests must not be reported as a successful UI/runtime capture.
- **Pinned source unit tests:** executed in GitHub Actions run #1; 52/52 tests passed in two files: 48 upstream utility tests plus four research-owned React component tests covering template-picker placeholder prompt, direct selection, complete composer subject/body prefill, editing the inserted message without mutating the saved template, and localStorage rehydration. Report: [run #7](../captures/jmap-webmail-template-tests-run-1.md); Actions: [run #7](https://github.com/REMAREMA6/simple-mailer/actions/runs/48804458923); artifact: [16532111985](https://github.com/REMAREMA6/simple-mailer/actions/runs/48804458923/artifacts/16532111985).
- **Template create/edit/delete, picker selection, field application, placeholder prompts, localStorage persistence, import/export:** source-inferred pending runtime demonstration.
- **Backend persistence:** templates are held in client-side persisted state; no server-side template storage is established by this reference.
- **Bulk sending:** not demonstrated by this reference and not within this template-only investigation.
- **JMAP server feasibility:** the project's compose file starts only the webmail container and expects an external JMAP server URL/configuration. A disposable JMAP test server or a carefully scoped mock is needed before a full authenticated browser scenario can run.
- **Product scope caution:** this application also stores optional default recipients and sender identity in templates. Those are reference capabilities, not automatically Simple Mailer requirements. The user's confirmed minimum remains a named reusable subject and body, editable after selection, usable in individual and bulk composition.
- **Delivery caution:** no real account, real recipient, or external mail service was used.

## Outcome for Simple Mailer

This reference closes the **source-level design gap** for complete templates: the reference model and composer logic explicitly support both subject and body, with editable composer state after insertion. It does **not** close the runtime evidence gap. A runtime capture is still required before marking this behaviour runtime-captured in the integrated Software Rules capture.


## Browser-level placeholder and persistence verification — ordered queue item 7

The source-derived findings above are now supplemented by Chromium browser runtime evidence from [Actions run 48964530344](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964530344), [artifact 16612427142](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964530344/artifacts/16612427142), with the readable report at `Reverse Engineering Workspace/captures/jmap-webmail-template-browser-report.md`.

The actual pinned `TemplatePicker` and `PlaceholderFillModal` components were mounted in an isolated browser harness. Skip preserved unresolved tokens; confirming blank fields substituted empty strings; partial values substituted supplied values while empty fields became blank; a full page reload preserved the template in localStorage under `template-storage` and kept it selectable.

**Boundary:** this is browser-level component integration evidence, not a full authenticated JMAP Webmail session. No JMAP server, real mailbox, or external mail service was connected. It does not establish server-side or cross-device template persistence, nor full composer field wiring.
