# Issue #57 — production QA audit evidence

This folder is the GitHub-persisted evidence pack for the comprehensive production audit in
[issue #57](https://github.com/REMAREMA6/simple-mailer/issues/57). It is updated as the audit
progresses; it is not the final report and does not claim completion.

## Environment

- Production: <https://simple-mailer-3q2c.onrender.com>
- Repository baseline: `main` at `1b44664` (14 Dec 2026, 06:52 UTC)
- Audit browser: the owner's visible Chrome on CDP `127.0.0.1:9222`, signed in as the production
  account. No headless browser and no separate environment.
- Screenshots: not captured. The owner's browser procedure forbids screenshots; evidence is DOM,
  network, and API output recorded in the JSON files below.

## Contents

| Path | What it records |
|---|---|
| `STATUS.md` | Current coverage, confirmed findings, blockers, and next steps |
| `TEST-MATRIX.md` | Scenario, expected result, actual result, status, evidence |
| `inventory/landing.json` | First live landing-page inventory |
| `inventory/pages.json` | Live page-by-page inventory of routes, headings, controls, and console errors |
| `inventory/compose-inspect.json` | Compose controls, drafts/templates panels, review dialog, focus behaviour |
| `evidence/compose-validation.json` | Empty/invalid recipient, multi-recipient, duplicate, reply-to, subject, body, bulk-mode, unsubscribe, and keyboard-focus checks |
| `evidence/compose-behavior.json` | Valid multi-recipient review, bulk-mode switch, sticky-error reproduction, unsubscribe preview |
| `evidence/history.json` | History list, operation detail, recipient outcomes, provider-event absence, responsive check |
| `evidence/contacts.json` | Contact add/edit/delete/search/duplicate, empty states, tabs, responsive check |
| `evidence/sender.json` | Sender form, native validation, verification refresh, release gate, provider verification, responsive check |
| `evidence/live-api-snapshot.json` | Live API responses, readiness/sender/quota/context, authenticated page headers, latest operation detail |
| `evidence/unauthenticated.json` | Unauthenticated route/API access checks, public static assets, public/admin/signup headers |
| `evidence/responsive-tables.json` | 390 px scroll-container measurements for history and contacts tables |
| `evidence/csv-preview.json` | CSV preview: valid, invalid, duplicate, malformed header, empty, and 1.39 MB body-limit cases |
| `evidence/drafts-templates.json` | Draft create/list/open/update/delete and template create/list/apply/edit/delete |
| `evidence/compose-responsive.json` | Composer at 390, 768, 1024 and 1440 px; review dialog at 390 px |

## Defect tracking

Confirmed defects are filed as #66–#72. F2 is linked to the existing webhook outcome #20; F3 is
linked to the existing sender/domain owner gate #52. F9 was checked and closed as not a defect:
the history and contacts tables scroll inside `.table-wrap` at 390 px. See `STATUS.md` for the
finding-to-issue map.

## Redaction

The repository is public. Owner-controlled recipient addresses and provider message IDs are
replaced with placeholders in the committed evidence:

- `owner-recipient-a@example.invalid`
- `owner-recipient-b@example.invalid`
- `owner-sender@example.invalid`
- `<redacted-provider-message-id>`

Raw evidence remains in the local audit workspace and is not committed. No credentials, session
cookies, API keys, or private message contents are included here.

## How this pack is used

Every confirmed finding must name the live production check and the evidence file. Anything that
was only read in code is labelled as such and is not counted as a production pass. Real email
sending and inbox-arrival checks remain blocked until the owner provides access to the controlled
inboxes or confirms arrival directly.
