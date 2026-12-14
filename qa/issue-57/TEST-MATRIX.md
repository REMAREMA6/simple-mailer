# Issue #57 — production QA test matrix

Legend: **Pass** = exercised on live production with the expected result. **Fail** = exercised on
live production and the result is wrong. **Partial** = some cases exercised, others not. **Blocked** =
cannot be exercised without owner access or an owner decision. **Not tested** = no live execution
yet. Code review alone never earns a Pass.

Environment for every row: production `https://simple-mailer-3q2c.onrender.com`, signed-in Chrome
session, unless stated otherwise.

## A. Surface and navigation

| ID | Scenario | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|
| A1 | Load `/` signed in | Home dashboard with navigation and current operational summary | Loaded; dashboard, navigation, send summary, quota | Pass | `inventory/pages.json` |
| A2 | Load Compose, History, Contacts, Sender | Each page loads without console errors | All loaded; no console errors on initial load | Pass | `inventory/pages.json` |
| A3 | Direct route to `/admin/invitations` signed in | Admin page or access-controlled response | Public page served; create/revoke APIs are key-gated | Partial | `inventory/pages.json`, `evidence/live-api-snapshot.json`, `evidence/unauthenticated.json` |
| A4 | Direct route to unknown path signed in | 404 or explicit not-found state | Route inventory recorded; verify final response | Not tested | `inventory/pages.json` |
| A5 | Unauthenticated protected HTML route | Redirect to `/login` | `/compose`, `/history`, `/settings/*` → 302 `/login` | Pass | `evidence/unauthenticated.json` |
| A6 | Unauthenticated protected API | 401, no data | `/api/session`, `/api/drafts`, `/api/contacts`, `/api/send-operations`, `/api/sending/readiness` → 401 | Pass | `evidence/unauthenticated.json` |
| A7 | `/health` public | Minimal health response | `200`; health response | Pass | `evidence/unauthenticated.json`, `evidence/live-api-snapshot.json` |
| A8 | `/login` while signed in | Sensible signed-in behaviour | Login form still served | Partial | `inventory/pages.json` |
| A9 | Navigation links preserve unsent compose work | No silent loss; recovered on return | Autosave/recovery observed; navigation-loss matrix not completed | Partial | `inventory/compose-inspect.json` |

## B. Compose — recipients

| ID | Scenario | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|
| B1 | Empty recipient list + Review | Inline error; no review dialog | “Enter at least one recipient email address.”; no dialog | Pass | `evidence/compose-validation.json` |
| B2 | One malformed address | Address rejected with clear error; nothing sent | “`not-an-email` is not a valid email address.”; no dialog | Pass | `evidence/compose-validation.json` |
| B3 | Mixed valid/invalid addresses | Valid recipients not sent while invalid present, or invalid excluded visibly | Whole preview blocked with the invalid-address error | Pass (current contract) | `evidence/compose-validation.json` |
| B4 | Two valid addresses plus duplicate | Duplicates removed; two separate messages | Eligible 2; separate-message count 2; no exclusions | Pass | `evidence/compose-behavior.json` (`validMulti`) |
| B5 | Comma, newline, and semicolon separators | All separators accepted | Accepted in the multi-recipient test | Pass | `evidence/compose-behavior.json` |
| B6 | Bulk/group mode switch | Paste input hidden, group selector shown; no mixing | Hide/show behaviour correct; pasted value preserved on switch back | Pass | `evidence/compose-behavior.json` (`bulk`, `individualAfterBulk`) |
| B7 | Bulk mode with no groups + Review | Clear no-group error | “Select at least one valid recipient group.” | Pass | `evidence/compose-behavior.json` (`bulkReview`) |
| B8 | 5,000-recipient boundary and >5,000 | Accept 5,000, reject excess with clear error | Not yet exercised; previous oversized attempt was aborted before review | Not tested | — |
| B9 | Whitespace, mailto:, angle brackets, mixed case | Normalized and de-duplicated | Code supports; live cases not yet exercised | Not tested | — |
| B10 | Suppressed recipient | Excluded and explained | No suppression fixture available yet | Not tested | — |

## C. Compose — message and validation

| ID | Scenario | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|
| C1 | Empty subject + Review | Clear error; no dialog | “Subject is required before preview.”; no dialog | Pass | `evidence/compose-validation.json` |
| C2 | Empty body + Review | Clear error; no dialog | “Plain-text body is required before preview.”; no dialog | Pass | `evidence/compose-validation.json` |
| C3 | Invalid Reply-To | Clear error; no dialog | Native message + “A valid per-send Reply-To address is required.” | Pass | `evidence/compose-validation.json` |
| C4 | Correct the invalid field | Error clears or is replaced appropriately | Body error remains visible after correction and through the next successful review/close | **Fail** | `evidence/compose-behavior.json` |
| C5 | Unsubscribe checkbox | Review states the link will be included | “A clean unsubscribe link will be included…” | Pass | `evidence/compose-behavior.json` (`unsubscribe`) |
| C6 | Actual unsubscribe token and footer | Working one-click unsubscribe in delivered mail | Not yet exercised; needs a real send and inbox/link | Not tested | — |
| C7 | Long subject/body, Unicode, special characters, HTML-like input | Accepted/escaped safely; no injection | Not yet exercised | Not tested | — |
| C8 | Autosave and refresh recovery | Composition survives refresh; recovery status accurate | Recovered composition restored after refresh | Pass | `inventory/compose-inspect.json` |
| C9 | New composition clears recovery/operation state | Clean composer; no stale operation panel | Not yet exercised; stale “Sending complete” panel observed before reset | Not tested | `inventory/compose-inspect.json` |
| C10 | Offline/reconnect and interrupted request | No data loss; clear error; retry possible | Not yet exercised | Not tested | — |
| C11 | Draft save/list/open/update/delete | Drafts persist and reload correctly; delete removes them | Create 201; open restores recipient, subject and body; update 200; delete 204; no drafts left | Pass | `evidence/drafts-templates.json` |
| C12 | Template save/list/apply/edit/delete | Template CRUD works; applying does not change the saved template | Create 201; apply copied subject/body; edit 200; delete 204; pre-existing introduction template unchanged | Pass | `evidence/drafts-templates.json` |

## D. Compose — review and send

| ID | Scenario | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|
| D1 | Review content | Counts, sender, Reply-To, subject, body match the composition | Matched; quota and separate-message count shown | Pass | `evidence/compose-behavior.json` |
| D2 | Review dialog close | Close/Escape returns to editing; nothing sent | Close button and Escape both close; focus returns to Review & Send | Pass | `evidence/compose-validation.json` |
| D3 | Keyboard focus containment | Tab stays within the dialog | Focus moves to `<body>` outside the dialog | **Fail** | `evidence/compose-validation.json` (`focus.trail`) |
| D4 | Double click/repeated Send | Exactly one operation or idempotent response | Not yet exercised; no request idempotency key in code | Not tested | code review |
| D5 | Real single-recipient send | UI accepts, operation tracked, provider accepts, inbox receives | Existing operation shows provider acceptance only; no inbox verification | Blocked | `evidence/live-api-snapshot.json` |
| D6 | Real multi-recipient send | Separate message per recipient; independent outcomes | Not yet exercised | Blocked | — |
| D7 | Real group send | One message per eligible occurrence; duplicate policy correct | Not yet exercised | Blocked | — |
| D8 | Send quota boundary | Blocked at zero; warning near limit | Live quota 296/300 shown; boundary not exercised | Not tested | `evidence/live-api-snapshot.json` |
| D9 | Provider error/rate limit/timeout | Honest failure state; no false success | Not yet exercised | Not tested | — |
| D10 | Partial failure and retry/resume | Per-recipient outcomes; safe recovery | History has no retry/resume control; not exercised | Not tested | `evidence/history.json` |

## E. History

| ID | Scenario | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|
| E1 | Load history list | Operations with subject, status, recipient count, time | Six operations, all completed | Pass | `evidence/history.json` |
| E2 | Open operation details | Per-recipient outcome and provider provenance | Accepted by provider; no provider events | Pass (display) | `evidence/history.json` |
| E3 | Delivery/bounce tracking | Delivered/bounced events appear | No provider events recorded | **Fail / blocked by webhook** | `evidence/history.json`, `evidence/live-api-snapshot.json` |
| E4 | Refresh | Fresh data without reload errors | Refresh re-fetches the list | Pass | `evidence/history.json` |
| E5 | Processing updates without refresh | Live progress while running | Not yet exercised with a running operation | Not tested | — |
| E6 | Completed operation does not restart | No new send or resume on view | Viewing history triggers `resume-pending`; with no pending work it returns no work | Partial | `evidence/history.json` (`network`) |
| E7 | Mobile table readability | All columns reachable | Table is wider than the viewport but scrolls inside `.table-wrap`; right edge reachable | Pass | `evidence/responsive-tables.json` |
| E8 | Stale operation state | Final status matches attempts and events | Operation status is not recomputed after later webhook events (code review) | Not tested | code review |

## F. Contacts and groups

| ID | Scenario | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|
| F1 | Empty state | Clear empty message | “No contacts yet.” | Pass | `evidence/contacts.json` |
| F2 | Add valid contact | Contact persisted and listed | Added; success message | Pass | `evidence/contacts.json` |
| F3 | Duplicate contact | 409 with clear message | “A contact with this email already exists.” | Pass | `evidence/contacts.json` |
| F4 | Invalid email | Native validation blocks submit | Native message; no API call | Pass | `evidence/contacts.json` (`invalidEmail`) |
| F5 | Search by email | Matching contact shown | Matching row shown | Pass | `evidence/contacts.json` (`searchEmail`) |
| F6 | Search with no matches | “No contacts match” or equivalent | “No contacts yet.” (false) | **Fail** | `evidence/contacts.json` (`searchEmpty`) |
| F7 | Edit contact | Prefilled form; update persisted | Prefilled; updated name/notes persisted | Pass | `evidence/contacts.json` (`afterEdit`) |
| F8 | Delete contact | Confirmation; contact removed; suppression retained | Confirmed; removed; message says suppression history retained | Pass | `evidence/contacts.json` (`afterDelete`) |
| F9 | Sticky duplicate message | Clears when the condition is resolved | Remains across search/edit until another success | **Fail** | `evidence/contacts.json` |
| F10 | Create group | Group created from selected contacts | Not yet exercised | Not tested | — |
| F11 | Derived group | Combined group created | Not yet exercised | Not tested | — |
| F12 | Group detail | Members and suppression flags correct | Not yet exercised | Not tested | — |
| F13 | CSV preview — valid/invalid/duplicate rows | Summary and duplicate policy correct | Valid 2/0/0; invalid 1/0/1; duplicate 1/1/0 with duplicate policy shown; malformed header and empty file return clear 400 errors | Pass | `evidence/csv-preview.json` |
| F14 | CSV finalize | Group created; count correct | Not yet exercised | Not tested | — |
| F15 | 1–2 MB CSV | Accepted per documented 2 MB limit | 1,388,901 bytes → `413 Payload Too Large`; Fastify 1 MiB body limit blocks the parser | **Fail** | `evidence/csv-preview.json`; issue #76 |
| F16 | Group deletion/rename | Manageable lifecycle | No UI control in current code | Not applicable / product gap | code review |

## G. Sender and provider configuration

| ID | Scenario | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|
| G1 | Load sender settings | Identity, readiness, verification | Loaded; all panels present | Pass | `evidence/sender.json` |
| G2 | Empty/invalid display name/email | Native validation blocks save | Native messages; no save | Pass | `evidence/sender.json` |
| G3 | Refresh Brevo verification | Honest current provider state | Refresh succeeded; domain still unverified | Pass | `evidence/sender.json` |
| G4 | Readiness vs live sending | Consistent, enforceable state | “Live sending blocked — test-only mode” while composing/sending is enabled | **Fail (critical)** | `evidence/sender.json`, `evidence/live-api-snapshot.json` |
| G5 | Domain authentication display | Domain state distinct from sender state | Domain “Not verified”; sender “Verified” | Pass (display) | `evidence/sender.json` |
| G6 | Save changed sender identity | Persist and reset verification appropriately | Not exercised; would reset verification | Not tested | — |
| G7 | Configuration changes during operation | No mid-flight inconsistency | Not yet exercised | Not tested | — |
| G8 | Secret exposure | No API keys or provider credentials in client responses | No key material observed in checked responses | Pass | `evidence/live-api-snapshot.json` |

## H. Auth, invitations, and access control

| ID | Scenario | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|
| H1 | Unauthenticated API | 401 | 401 for checked endpoints | Pass | `evidence/live-api-snapshot.json` |
| H2 | Invalid login | Generic failure, throttled | Not yet exercised | Not tested | — |
| H3 | Successful login | Session and redirect | Not exercised; do not log out the only session | Blocked | — |
| H4 | Signup without token | Clear invalid-link state, no form | Missing/invalid link message; form hidden | Pass | `inventory/pages.json` |
| H5 | Valid invitation redemption | Account created once | Requires admin key/token | Blocked | — |
| H6 | Admin invitation create/revoke | Key-gated and audited | Page public; APIs require bearer key; not exercised | Blocked | `evidence/live-api-snapshot.json` |
| H7 | Session expiry while on a page | Consistent redirect/error handling | Not yet exercised | Not tested | — |
| H8 | CSRF protection | Token or equivalent | No CSRF token; relies on `SameSite=Strict` | Partial | code review |

## I. Security and resilience

| ID | Scenario | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|
| I1 | Security headers on app pages | CSP, nosniff, frame protection, referrer policy | Missing on `/compose`, `/login`, `/history`, `/settings/*`; present on `/admin/invitations` and `/signup` | **Fail** | `evidence/live-api-snapshot.json`, `evidence/unauthenticated.json` |
| I2 | Public favicon | Public pages can load their icon | `/static/favicon.svg` returns `401`; `/static/theme.css` returns `200` | **Fail** | `evidence/unauthenticated.json` |
| I3 | Malformed IDs | 400/404, not 500 | Code likely returns 500 for malformed UUIDs | Not tested | code review |
| I4 | Recipient/payload injection | Validated/escaped | Not yet exercised with hostile input | Not tested | — |
| I5 | Slow/failed API requests | Clear loading/error state | Not yet exercised | Not tested | — |
| I6 | Offline/reconnect | Recovery without duplicate sends | Not yet exercised | Not tested | — |
| I7 | Concurrent tabs/edits | No lost work or conflicting writes | Not yet exercised | Not tested | — |

## J. Responsive, accessibility, assets, performance, analytics

| ID | Scenario | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|
| J1 | Sender at 390 px | No clipping/overflow | No overflow measured | Pass | `evidence/sender.json` (`mobile`) |
| J2 | Contacts at 390 px | Forms and lists usable | Form usable; table scrolls inside `.table-wrap` and remains reachable | Pass | `evidence/contacts.json` (`mobile`), `evidence/responsive-tables.json` |
| J3 | History at 390 px | All columns/actions reachable | Table scrolls inside `.table-wrap`; all columns reachable | Pass | `evidence/responsive-tables.json` |
| J4 | Compose at 390/768/1024/1440 | No clipping; controls reachable | No document overflow; panel/controls inside viewport; review dialog fits 390 px | Pass | `evidence/compose-responsive.json` |
| J5 | Labels and names | Every control labelled | Labels present on tested forms | Pass | inventories |
| J6 | Focus visibility and modal trap | Visible focus; trapped dialog | Trap fails (F5 / #68) | **Fail** | `evidence/compose-validation.json` |
| J7 | Contrast/typography | Meets WCAG AA | Not yet measured | Not tested | — |
| J8 | Broken assets | No 401/404 assets | `/static/favicon.svg` returns `401`; theme CSS and other static assets return `200` | **Fail** | `evidence/unauthenticated.json`; F10 / #72 |
| J9 | Page/API performance | Measured, no unsupported claims | Not yet measured | Not tested | — |
| J10 | Dashboard analytics | Totals reconcile with records | Not yet reconciled | Not tested | `evidence/live-api-snapshot.json` |
