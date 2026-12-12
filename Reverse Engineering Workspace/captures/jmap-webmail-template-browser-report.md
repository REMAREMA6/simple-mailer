# Ordered work queue item 7 — browser-level template verification

**Status:** Browser runtime captured for the actual JMAP template picker and placeholder modal components.  
**Reference:** JMAP Webmail 1.7.3, MIT, immutable source commit `fc7b22a74a50877c984b5e3427fe086a434d0ad0`.  
**Workflow:** [GitHub Actions run 48964530344](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964530344).  
**Evidence artifact:** [jmap-template-browser-evidence, artifact 16612427142](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964530344/artifacts/16612427142).  
**Artifact SHA-256:** `d134c61360b9586f0ada4c68fae6413ed4f13136fb988aaf6eb5002d8cf808f3`.

## Runtime boundary

The pinned reference's actual `TemplatePicker`, `PlaceholderFillModal`, Zustand template store, and placeholder substitution utility were mounted in Chromium through an isolated Vite harness. The test exercised the real component UI and browser localStorage, but did **not** boot the complete JMAP Webmail application, authenticate to a JMAP server, or connect to a mailbox. Treat this as browser-level component integration evidence, not a full authenticated JMAP session or server-side persistence claim.

Environment: GitHub Actions Ubuntu 24.04, Node 22.23.5, Playwright 1.57.0 / Chromium 143, Vite 7.2.2. The reference checkout was pinned to the immutable commit above. The harness used synthetic template data only.

## Browser observations

1. **Placeholder prompt:** Selecting a template containing `{{recipient_name}}`, `{{company}}`, and `{{sender_name}}` opened the visible fill-in dialog.
2. **Skip / insert raw:** Selecting “Insert without filling” preserved unresolved placeholder tokens verbatim in both subject and body.
3. **Confirm with blank fields:** Selecting “Insert with values” while leaving fields blank replaced those placeholder values with empty strings. Example: `Hello ` and `Dear , your  update is ready. Sent by .`
4. **Partial values:** Supplying `recipient_name=Amina` while leaving the other fields blank produced `Dear Amina, your  update is ready. Sent by .` Known values are substituted; empty inputs are not retained as unresolved tokens.
5. **Persistence after browser reload:** A full page reload preserved the template in localStorage under `template-storage`; the picker reopened and the template remained selectable.

All four browser assertions passed. Screenshots, DOM snapshots, browser video, request metadata, `observations.json`, source revision, runtime versions, and lockfile hash are in the artifact.

## Behavioural distinction

The reference has two different missing-value paths:

- **Skip** passes an empty values object, so the substitution utility leaves all placeholder tokens intact.
- **Confirm with blank inputs** passes keys whose values are empty strings, so those tokens are replaced with empty strings.

This distinction matters when designing Simple Mailer's placeholder UX: skipping is not equivalent to confirming an empty form.

## Outcome and limits

Item 7 is complete for the requested browser-level placeholder and persistence checks. Template management create/edit/delete and composer application have separate source/component-level tests. This browser harness does not claim to verify those workflows in a full JMAP session, cross-device synchronization, server-side template persistence, or JMAP protocol CRUD. Those are outside this item's specific browser checks and remain bounded by the existing JMAP reference limitations.
