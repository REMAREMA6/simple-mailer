# Issue #57 — audit status

**Status: in progress.** This is a live-production audit record, not a completion claim. The
production application was exercised through the owner's signed-in visible Chrome session on
14 Dec 2026. Every finding below says whether it was observed on production or only read in code.

## Coverage completed so far

| Area | Coverage | Evidence |
|---|---|---|
| Application surface | Live page inventory for `/`, `/compose`, `/history`, `/settings/recipients`, `/settings/sender`, `/login`, `/signup`, `/admin/invitations`, `/health`, unknown route | `inventory/landing.json`, `inventory/pages.json` |
| Navigation and routes | Main navigation links resolve; unauthenticated HTML routes redirect to `/login`; unauthenticated APIs return `401`; `/health` public | `inventory/pages.json`, `evidence/live-api-snapshot.json` |
| Compose — recipient modes | Individual paste and group mode switch; group mode hides the paste field and preserves pasted text; no-group preview is rejected | `evidence/compose-behavior.json` |
| Compose — recipients | Empty recipients, malformed addresses, multi-address paste, duplicate removal, comma/newline/semicolon separators | `evidence/compose-validation.json`, `evidence/compose-behavior.json` |
| Compose — validation | Empty subject, empty body, invalid Reply-To, native and app validation | `evidence/compose-validation.json` |
| Compose — review | Recipient counts, separate-message count, sender, Reply-To, subject, body, quota, unsubscribe note, close/Escape | `evidence/compose-validation.json`, `evidence/compose-behavior.json` |
| Compose — recovery/autosave | Recovered composition after refresh; autosave status; state preserved across mode switch | `inventory/compose-inspect.json`, `evidence/compose-behavior.json` |
| Drafts and templates | Draft create/list/open/update/delete; template create/list/apply/edit/delete; template apply leaves the saved template unchanged | `evidence/drafts-templates.json` |
| History | List, detail panel, recipient outcome, provider-event section, refresh | `evidence/history.json` |
| CSV import preview | Valid, invalid, duplicate, malformed header, empty, and 1.39 MB body-limit case; finalize not run | `evidence/csv-preview.json` |
| Contacts | Add, duplicate rejection, search, no-results state, edit, delete, confirmation, tabs | `evidence/contacts.json` |
| Sender settings | Load, native validation, verification refresh, readiness panel, provider verification panel | `evidence/sender.json` |
| Responsive | Sender at 390 px; history and contacts at 390 px, including scroll-container reachability; composer at 390/768/1024/1440 px; review dialog at 390 px; initial desktop widths | `evidence/sender.json`, `evidence/history.json`, `evidence/contacts.json`, `evidence/responsive-tables.json`, `evidence/compose-responsive.json` |
| Security — access and headers | Unauthenticated page/API checks; admin page public but admin APIs key-gated; header checks on public and authenticated pages; public static assets | `evidence/live-api-snapshot.json`, `evidence/unauthenticated.json`, `inventory/pages.json` |

## Confirmed findings

Severity is an audit judgement. All findings marked **production-verified** were observed against
the live deployment, not a local or mocked environment.

| Finding | Severity | Tracking |
|---|---|---|
| F1 — live state contradicts the production-sending gate | Critical | #66 |
| F2 — provider delivery events are not recorded | High | #20 (existing outcome) |
| F3 — sending domain is not authenticated | High | #52 (existing owner gate) |
| F4 — compose validation error is sticky | Medium | #67 |
| F5 — review dialog focus escapes | Medium | #68 |
| F6 — contacts no-results state is wrong | Medium | #69 |
| F7 — main pages lack baseline security headers | Medium | #70 |
| F8 — contacts duplicate error is sticky | Low | #71 |
| F9 — history/contacts table overflow at 390 px | — | Not a defect; tables scroll inside `.table-wrap` |
| F10 — public favicon returns 401 | Low | #72 |
| F11 — CSV size promise exceeds the server body limit | Medium | #76 |

### F1 — Critical: the live state contradicts the production-sending gate

**Production-verified.** The live readiness API reports `mode: "test-only"`,
`liveSendingEnabled: false`, and blockers including “A production-recipient send route has not been
implemented and separately reviewed.” At the same time:

- `/api/composition/context` reports `sendEnabled: true`.
- `/api/send-operations` contains completed real sends, including the latest operation.
- The sender page displays **“Live sending blocked — test-only mode”**, repeats the blockers, and
  ends with **“Sending is switched on.”**
- The same page says “Sending stays disabled until Brevo confirms both the domain and sender
  address,” while the sender is verified, the domain is not, and sending works.

This is a production-state and safety defect: an operator cannot tell whether real-recipient
sending is enabled, and the readiness contract is not the contract the send route follows. The code
confirms it: `src/server.ts:938` instantiates the send pipeline only when
`BREVO_TEST_SENDS_ENABLED === "true"`, `src/server.ts:659` exposes `sendEnabled` as
`Boolean(options.bulkExecution)`, and the `POST /api/send-operations` route does not call
`assertProductionSendingAllowed` from `src/production-send-gate.ts`. Live behaviour implies the
test-sending flag is on in production. **Owner decision required before changing send behaviour.**

Evidence: `evidence/live-api-snapshot.json`, `evidence/sender.json`.

### F2 — High: provider delivery events are not being recorded

**Production-verified.** The latest completed operation shows one recipient accepted by Brevo,
zero delivered, and an empty provider-event section: “No provider delivery events have been
recorded for this operation.” The readiness API also lists “A live authenticated Brevo webhook has
not been registered and verified.”

Provider acceptance is not inbox delivery. Until the webhook is registered and verified, the
product cannot prove arrival, cannot move an accepted attempt to delivered/bounced, and cannot
satisfy issue #57's real-delivery requirement from its own data.

Evidence: `evidence/history.json`, `evidence/live-api-snapshot.json`.

### F3 — High: the sending domain is not authenticated

**Production-verified.** The sender record is `sender_verified: true`, but
`domain_verified: false`, `verification_status: "incomplete"`, with the provider error “The
sending domain is not registered in Brevo.” The configured sending domain is `gmail.com`.

This is a deliverability risk: a free mailbox domain cannot be authenticated as a Brevo sending
domain in the normal way, and messages are more likely to be filtered or placed in Promotions/Spam.
The UI's “From … Verified” label refers only to the sender identity and does not make the domain
state clear enough. Separating the provider/DNS fix from the product-display defect is required;
do not mark this resolved by changing the UI alone.

Evidence: `evidence/sender.json`, `evidence/live-api-snapshot.json`.

### F4 — Medium: compose validation errors remain after the error is corrected

**Production-verified.** With an empty body, Review & Send shows “Plain-text body is required
before preview.” After filling the body, the same visible alert remains. It is still present when
the valid review dialog opens and after the dialog is closed. The alert only changes when another
review attempt succeeds or a different message replaces it.

Evidence: `evidence/compose-behavior.json` (`emptyBodyReview`,
`afterFillingBodyBeforeRetry`, `afterFillingBodyReview`, `afterClose`).

### F5 — Medium: the review dialog does not trap keyboard focus

**Production-verified.** The review dialog opens with focus on its close button. Tabbing from Send
moves focus to `<body>` outside the dialog, then back into the dialog. The background page is
reachable while the modal is open. Escape closes the dialog and returns focus to Review & Send.

Evidence: `evidence/compose-validation.json` (`focus.trail`).

### F6 — Medium: contacts “no results” state is wrong

**Production-verified.** With at least one contact saved, searching for a non-existent value
returns the empty state “No contacts yet.” That is false: contacts exist; the search has no
matches. It should say that no contacts match the search and offer a clear reset.

Evidence: `evidence/contacts.json` (`searchEmpty`).

### F7 — Medium: main application pages lack baseline security headers

**Headers production-verified; impact assessed from code.** `GET /compose`, `/login`,
`/settings/sender`, `/settings/recipients`, and `/history` return no
`Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, or
`Referrer-Policy`. The public `/admin/invitations` page does set a strict CSP, `nosniff`,
`frame-ancestors 'none'`, `no-referrer`, and `no-store`, so the omission on the main pages is
inconsistent. The app relies on `SameSite=Strict` for CSRF protection; no CSRF tokens are present.

A related public-asset defect is confirmed separately as F10 below.

Evidence: `evidence/live-api-snapshot.json` authenticated page headers,
`evidence/unauthenticated.json` unauthenticated page headers; code review of the public/static
route allowlist.

### F8 — Low: contacts duplicate-error message is sticky

**Production-verified.** “A contact with this email already exists.” remains visible while the
operator searches, clears the search, and opens the edit form. It is replaced only by a later
successful action. Same class of defect as F4; group with it if the same fix is safe.

Evidence: `evidence/contacts.json` (`afterDuplicate`, `searchEmail`, `searchEmpty`,
`searchCleared`, `editOpened`).

### F9 — Not a defect: history and contacts tables scroll at 390 px

**Production-verified and closed as not a defect.** At a 390 px viewport both tables are wider
than the viewport, but each is inside a `.table-wrap` with `overflow-x: auto`. The container's
`scrollWidth` is 640 px against a 301 px client width; setting `scrollLeft` to the end reaches 339
px and brings the table's right edge inside the container. The page itself does not overflow
horizontally. Every column is reachable by scrolling.

Evidence: `evidence/responsive-tables.json`, `evidence/history.json` (`mobile.overflow`).

### F10 — Low: the public favicon is blocked

**Production-verified.** The public login page links `/static/favicon.svg`, but that path returns
`401` unauthenticated. `/static/theme.css` on the same page returns `200`, so the static allowlist
is inconsistent rather than static serving being disabled. The icon is broken on the first page a
client sees.

Evidence: `evidence/unauthenticated.json` (`/static/favicon.svg`, `/static/theme.css`).

### F11 — Medium: the CSV UI promises 2 MB but the server rejects files over 1 MiB

**Production-verified.** The CSV import page says “Maximum 2 MB and 5,000 recipient rows.” A
1,388,901-byte (1.32 MiB) CSV with valid rows is rejected with `413 Payload Too Large` and the UI
shows only “Payload Too Large.” Fastify's default request-body limit is 1 MiB, and the CSV parser's
own 2 MB check never runs. A file inside the documented limit cannot be previewed or imported.

Valid, invalid, duplicate, malformed-header, and empty CSVs behave correctly. The failure is
specifically the 1–2 MiB range.

Evidence: `evidence/csv-preview.json`, `evidence/live-api-snapshot.json`; code at
`src/recipients.ts:145` and the import routes in `src/server.ts`.

## Access-control observations (not yet classified as defects)

- `/admin/invitations` is a public page. The create/revoke APIs require a separate bearer key
  (minimum 32 characters, constant-time comparison). The page itself is noindex/no-store with a
  strict CSP. This may be deliberate; do not call it a vulnerability without testing key handling
  and rate limits.
- `/login` remains reachable while signed in; it serves the login form rather than redirecting.
- `/demo` always redirects to `/login`; there is no read-only demo.
- The application is single-account and single-tenant by design: there is no account scoping on
  contacts, groups, drafts, templates, sender config, or operations.

## Code-review risks — not production-verified, not counted as passes or failures

These were found by reading the current `main`; they need live reproduction before being filed as
defects:

1. `POST /api/send-operations` has no client idempotency key; a lost response plus a retry can
   create a second operation and resend the same batch.
2. The server does not require a preview token; a direct API call can submit arbitrary valid
   recipients that were never reviewed.
3. Hard bounces update the attempt to `bounced` but do not create a suppression entry; a hard-
   bounced address remains eligible for later sends.
4. The CSV validation limit is 2 MB but Fastify's default body limit is 1 MiB; a 1–2 MB CSV is
   likely rejected with 413 before the app's validation runs.
5. Group previews can exceed the 5,000-recipient send limit while Send remains enabled; the server
   then rejects the operation with a generic 400.
6. Operation status is not recomputed after later delivery/bounce webhooks; an operation can say
   `completed` while a recipient later bounces, and an all-bounced operation can still be
   `completed`.
7. A crash after the last outcome but before finalization can leave a `running` operation with no
   runnable attempts; the queue runner may stay in a fast poll loop.

## Blocked or not yet tested

| Area | Why it is not done |
|---|---|
| Real single, multi, and group sends | Need access to the owner-controlled inboxes (`owner-recipient-a@example.invalid`, `owner-recipient-b@example.invalid`) or owner confirmation of arrival. The automation Chrome is signed in only as the sender account. |
| Inbox arrival and spam/promotions placement | Same inbox-access blocker; provider acceptance alone is not sufficient. |
| Delivery webhook | Not registered/verified; provider events absent from the live operation. |
| CSV import finalize | Preview is tested, including the 1.39 MB size failure (F11 / #76). Finalizing creates a server-persisted group, so cleanup must be agreed. |
| Group creation and group send | Not yet exercised; the UI has no group delete, so test-data cleanup must be agreed. |
| Admin invitation create/revoke | Requires the administrator key; not held by the audit session. |
| Successful login, signup, invitation redemption | Requires the account password or a valid invitation token; do not guess or brute force. |
| Responsive matrix outside the composer | Composer was checked at 390/768/1024/1440 px; other pages were checked at 390 px and the current desktop viewport only. |
| Slow/failed network, offline/reconnect, concurrent tabs, session expiry | Not yet exercised. |
| Contrast, full keyboard traversal, screen-reader semantics | Labels and the modal focus path were checked; the rest is pending. |
| Performance and analytics reconciliation | Not yet measured. |

## Next actions

1. Defect issues are filed: #66 (F1), #67 (F4), #68 (F5), #69 (F6), #70 (F7), #71 (F8),
   #72 (F10), and #76 (F11). F2 is linked to existing #20; F3 is linked to existing #52. F9 was
   checked and closed as not a defect: both tables scroll inside `.table-wrap` at 390 px.
2. Fix the small UI/accessibility defects through branches and PRs; deploy and re-verify on
   production.
3. Ask the owner for a decision on F1 and F2/F3: whether to make real-recipient sending explicit,
   implement and enforce a production send gate, and authenticate a real sending domain before
   continuing real sends.
4. Obtain inbox access and run the real single/multi/group send checks; record provider acceptance
   and inbox/spam placement separately.
5. Continue CSV, drafts/templates, auth, admin, responsive, failure-path, and performance checks.
6. Update this file, `TEST-MATRIX.md`, and issue #57 after each block of checks.
