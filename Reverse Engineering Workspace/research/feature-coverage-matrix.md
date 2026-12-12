# Simple Mailer — cross-reference feature coverage matrix

> **Owner decision — frozen evidence pool:** The only reference applications are Smart-Mass-Mailer, Roundcube 1.7.7, JMAP Webmail 1.7.3, Cypht, Iris, and SnappyMail. Do not add software or run further reference captures/source investigations. Complete gaps using the evidence already captured: existing runtime rules first, existing source-derived rules second, and clearly labelled, justified inference only when neither is sufficient. Provider/product-policy choices remain owner decisions. Any older “remaining evidence needed” entry below is a recorded limitation, not an instruction to conduct more capture.


This is the implementation-readiness matrix across the reference software. It separates runtime observations from source-derived findings and provider/protocol contracts. A passing test or a source declaration does not count as a runtime observation.

## Reference key

- **SMM:** Smart-Mass-Mailer, MIT, commit cd4a6e48eb314732bb20254fd77dd6ecc6c5369f; happy-path, controlled SMTP partial-failure runs 48806689253/48807093245, and blank/invalid/duplicate import matrix run 48809486489.
- **RC:** Roundcube Webmail 1.7.7, GPL-3.0, commit 3b774bc6272db5eeb680a802d83eb75d86a6fbb6; successful baseline run #21; expanded follow-up run #26, SMTP outage/manual-retry run #27, invalid-credentials run #38, session-expiry/reauthentication run #42, and empty-Inbox/new-arrival/refresh/IMAP outage-recovery run #46, and SMTP rejection/timeout/ambiguous-acceptance run #7 passed.
- **JMAP-WM:** JMAP Webmail 1.7.3, MIT, commit fc7b22a74a50877c984b5e3427fe086a434d0ad0; utility and React component tests passed, plus Chromium browser capture run 48964530344 for placeholder skip/blank/partial-value semantics and localStorage persistence. Isolated component harness only; no full JMAP-server browser session.
- **GreenMail:** 2.1.15 disposable local IMAP/SMTP test server used with RC.
- **Mailpit:** image pinned by resolved digest sha256:e8e223dffcee725fc0e54371980e4c640a8994bcc38426a381f71988ef0749ec in the repeat bulk capture.

## Feature behaviour coverage

| Required behaviour | Reference evidence | Current status | Evidence limitation / inference assessment (no further capture) |
|---|---|---|---|
| Authenticate to mailbox and establish session | RC successful login, invalid-password rejection, logout/relogin, server-side expiry and reauthentication; source inspection | Runtime captured for valid login, one invalid credential attempt, session expiry after 180002ms without successful background refresh, and reauthentication | Rate-limit/lockout thresholds and default 10-minute expiry duration remain untested |
| Receive and list incoming messages | RC + GreenMail; seeded Inbox, explicit empty state, new arrival after manual refresh, independent IMAP check; run #46 | Runtime captured for happy path, empty Inbox, new arrival after manual refresh, and unread IMAP state | Automatic arrival polling/push latency and other IMAP failure classes remain untested |
| Open full message and mark read | RC full message-show action; IMAP Seen check | Runtime captured | Unread-before-open state and row preview distinction retained |
| Compose new individual message | RC visible composer controls | Runtime captured | Field validation/error cases |
| Send individual message | RC send to GreenMail and Sent copy; SMTP fault matrix run #7 against isolated sink | Runtime captured for local SMTP acceptance, connection failure/manual retry (run #27), MAIL FROM 451/550, RCPT TO 450/550, DATA 554, five-second final-response timeout, and ambiguous acceptance followed by duplicate manual retry | Real-provider response policies, TLS/auth failures, other timeout positions, automatic retry and delivery events |
| Save draft and list in Drafts | RC UI + IMAP; draft lifecycle run #6 | Runtime captured | Default 300-second autosave timer measured at 300.006s; edit/autosave re-save, manual re-save, unchanged-form no-op, browser reload/reopen, and delete-to-Trash all verified with independent IMAP checks. |
| Reopen draft and restore fields | RC UI | Runtime captured | Edit then re-save and delete |
| Protect unsaved compose when navigating/logout | RC runs #26 and #6 | Runtime captured | Discard and Cancel branches verified. Cancel keeps Compose active, preserves recipient/subject/body, creates no new Drafts item, and leaves the prior saved draft unchanged. |
| Show Sent folder and sent copy | RC UI + GreenMail IMAP; opened-message browser capture run 48964459502 and independent IMAP RFC822 fetch | Runtime captured: Sent row opened; subject, recipient and complete body rendered; independent IMAP confirmed matching From/To/Subject/Message-ID/body | HTML MIME, attachment rendering and external-provider Sent-copy policy remain untested |
| Distinguish acceptance from delivery | SMTP sink boundary; RFC 5321 §§4.2.1 and 4.2.5; SMTP fault matrix run #7 | Runtime captured for explicit rejection/no-acceptance timeout and ambiguous accepted-but-unacknowledged submission; SMTP final 250 boundary documented | Selected provider's delivery event/receipt contract when provider is selected; local sink acceptance is not final delivery |
| Create and name reusable template | JMAP-WM source and form implementation | Source-derived + component-level runtime evidence | Full browser/JMAP-server UI capture |
| Store complete subject and body together | JMAP-WM template model, component tests and Chromium localStorage reload capture run 48964530344 | Source-derived + component/browser evidence; template subject/body record persisted under `template-storage` across full browser reload | Full authenticated JMAP session and server-side persistence are not established; reference persistence is browser-local |
| Select template and prefill subject/body | JMAP-WM component picker and placeholder modal in Chromium run 48964530344; composer component tests | Browser picker selection and placeholder substitution captured; harness displayed resulting subject/body values. Actual EmailComposer field wiring remains covered by component tests, not this browser harness. | Full authenticated browser session with composer and JMAP server |
| Edit message after template insertion without changing saved template | JMAP-WM uses controlled composer state and separate store object | Component-level runtime tested | Full browser session not yet tested |
| Placeholder prompt, fill and skip | JMAP-WM TemplatePicker/PlaceholderFillModal Chromium run 48964530344 | Browser runtime captured: Skip preserves unresolved tokens; confirm with blank values replaces those tokens with empty strings; supplied values substitute while blank fields become empty | Full authenticated JMAP server session; browser harness is component-level and isolated |
| Reuse same template for individual and bulk | JMAP-WM template picker/composer supports compose; bulk integration not shown | Partial | Demonstrate same subject/body model can feed individual and bulk composer, or record Simple Mailer integration rule |
| Import recipient list | SMM Excel workbook successful path plus isolated blank/invalid/duplicate cases in run 48809486489 | Runtime captured for happy path and three edge cases | Blank/malformed values terminate with unhandled exceptions before SMTP; exact duplicate address is sent twice. Mixed valid-invalid row order and normalization remain untested; owner file-format requirement unresolved. |
| Send separate message per recipient | SMM + Mailpit | Runtime captured | Verify additional recipient edge cases |
| Recipient privacy / avoid exposing other recipients | SMM per-recipient messages | Runtime captured for tested one-recipient-per-message design | Error/failure case |
| Sequential bulk batches and delay | SMM configured per-message pacing | Runtime captured for simple sequential loop | Larger batch, boundary conditions, interruption/resume |
| Provider per-request and rate limits | SendGrid example only | Declared contract example | Provider-neutral policy plus selected provider contract at implementation time |
| Bulk partial failure, retry, no duplicate resubmission | SMM controlled SMTP failure runs 48806689253/48807093245 and import matrix 48809486489 | Partial | SMTP 451 after one accepted message terminates the process; blank/malformed email also terminates before SMTP; duplicate exact address is sent twice. Retry, restart/idempotency, mixed-row recovery and resume remain untested. |
| Schedule/delay batches | SMM in-process delay only; SendGrid scheduled-send example | Partial | Durable scheduling/recovery behaviour if required by scope |
| Progress and completion | SMM console per-recipient and final output | Runtime captured for console output | UI-level progress/result model |
| Security, configuration, persistence, API and messaging facets | RC/JMAP-WM source reviews and declared contracts; RC run #46 observes empty Inbox, manual arrival refresh, IMAP host-unreachable error and recovery | Mixed runtime/source-derived/unknown; IMAP outage/recovery captured for one network-unreachable case | Other IMAP/SMTP rejection and timeout variants, automatic recovery, API/security/configuration gaps and final validation |

## Fifteen Software Rules facets

| Facet | Current status | Reference source / next work |
|---|---|---|
| Interface | Partial | RC desktop and phone/tablet viewport metrics captured; JMAP template picker and placeholder dialog rendered in Chromium via isolated component harness; not full JMAP app |
| Behaviour | Partial | Core RC and SMM happy paths, SMTP 451 partial failure, blank/malformed import aborts and duplicate-recipient behaviour captured; remaining error/recovery paths incomplete |
| Business Rules | Partial/source-derived | Recipient validation observed in RC screenshot; template-name and bulk semantics documented |
| Data | Partial runtime/source-derived | JMAP browser runtime now captures the actual template-storage record fields; RC source + JMAP template schema remain source-derived. Broader Roundcube metadata/message records remain open |
| Persistence | Partial | IMAP folder persistence and draft/response relogin persistence captured; JMAP template localStorage (`template-storage`) survives full Chromium page reload and remains selectable; no server/cross-device sync claim |
| API | Partial/runtime-observed | Roundcube login POST/302 and authenticated Inbox list/getunread request-response metadata captured in run 48969511142; request bodies/credentials redacted; other routes and mutations remain untested |
| Messaging | Partial | GreenMail SMTP/IMAP happy path, Roundcube SMTP network outage/manual retry and SMM controlled SMTP 451 rejection observed; IMAP outage/recovery and ambiguous-acceptance idempotency remain |
| Identity and Authentication | Observed for tested properties; facet remains partial | Successful login, one invalid-password rejection, logout/relogin, server-side session expiry and reauthentication observed in runs #38 and #42. The test used a one-minute override with a source-enforced 120-second minimum and blocked 12 keep-alive plus 3 refresh requests during the 180002ms idle interval. | Rate limiting, account lockout, broader credential lifecycle and the production default 10-minute expiry duration remain untested |
| Authorization and Permissions | Partial/runtime-observed | Two independent GreenMail mailbox users each saw only their own Inbox marker in run 48969511142; full action/resource policy and direct-object checks remain untested |
| Security Controls | Partial/runtime-observed | Unauthenticated route returns login form; session cookies HttpOnly/SameSite=Lax; CSRF field present. HTTPS Secure, CSRF rejection, XSS, credential-at-rest and security-header checks remain untested |
| Background Processing | Partial/source-derived | SMM sequential pacing and termination on SMTP rejection observed; Roundcube autosave default remains source-derived/partial; Roundcube browser keep-alive and refresh requests were runtime-observed (12 and 3 over 180002ms) during the session-expiry test; durable schedule behaviour not demonstrated |
| Errors and Recovery | Partial | SMM second-recipient SMTP 451 rejection, blank/malformed import aborts, duplicate-row sends and Roundcube missing-recipient/discard, SMTP connection-failure/manual-retry (run #27), invalid-login feedback (run #38) and expired-session redirect/reauthentication (run #42) observed; IMAP outage/recovery, SMTP rejection variants, mixed-row continuation, restart/idempotency and ambiguous acceptance remain |
| Integrations | Partial | GreenMail IMAP/SMTP success, IMAP host-unreachable refresh failure/recovery (run #46), and isolated SMTP sink fault matrix covering MAIL/RCPT 4xx/5xx, DATA 554, timeout and ambiguous acceptance (run #7); Mailpit and JMAP server contract; no full JMAP server session or real provider |
| Configuration | Partial/runtime-observed | Effective IMAP/SMTP endpoints and SQLite environment values inspected in live container; full resolved Roundcube config and all effective preferences remain incomplete |
| Performance and Resource Behaviour | Partial/runtime-observed | One 22-message Inbox navigation/resource/heap sample and Docker CPU/memory snapshot captured in run 48969511142; no repeated distribution, concurrency, saturation or capacity benchmark |



### Roundcube source-stage follow-up — facet records

Five additional formal sourceRules were added to the pinned Roundcube capture, with corresponding research-workspace copy and source inspection notes:
- API: `RC-SRC-API-001` — AJAX mailbox-list handler and response boundary.
- Identity and Authentication: `RC-SRC-IDENTITY-001` — session storage driver and configured lifetime.
- Authorization and Permissions: `RC-SRC-AUTHZ-001` — session-bound mailbox storage identity; not a complete authorization matrix.
- Errors and Recovery: `RC-SRC-ERRORS-001` — SMTP command-stage error recording and failure return.
- Integrations: `RC-SRC-INTEGRATIONS-001` — documented HTTP/IMAP/SMTP/PDO dependencies and separate framework adapters.

The Roundcube capture now contains 15 sourceRules. The additional records remain bounded and do not close their facets automatically. Performance/resource metrics remain runtime-only for the current property inventory; source inspection is recorded as not needed for those empirical measurements.

### JMAP template data-model runtime capture — run 48986423952

- [GitHub Actions run 48986423952](https://github.com/REMAREMA6/simple-mailer/actions/runs/48986423952) succeeded; [artifact 16621249330](https://github.com/REMAREMA6/simple-mailer/actions/runs/48986423952/artifacts/16621249330), SHA-256 `ebada068c6bc3586c85884364fb681a44d0c2681997a319e287f3d3f13d25fbc`.
- The browser harness read the actual persisted template object from Zustand `template-storage` after creating the synthetic template. Runtime fields: `id`, `name`, `subject`, `body`, `category`, `isFavorite`, `createdAt`, `updatedAt`.
- The data property is now represented by `JMAP-OBS-DATA-MODEL-001` and `JMAP-RULE-DATA-001` in the structured JMAP capture. This establishes a browser-local record shape only; it does not establish server-side/cross-device persistence or Roundcube's full SQL/mailbox data model.

## Completion rule

The matrix is complete only when each required row has evidence-backed status and all unknown/partial gaps are either closed or explicitly resolved as not applicable/excluded for the owner's product scope. Any source-derived or declared-contract result stays labelled as such. Final readiness requires integrated Software Rules schema and cross-record integrity validation.


### Roundcube Inbox/IMAP follow-up — run #46

- [Runtime run #46](https://github.com/REMAREMA6/simple-mailer/actions/runs/48828579768) passed the browser scenarios and independent IMAP verifier.
- [Evidence artifact](https://github.com/REMAREMA6/simple-mailer/actions/runs/48828579768/artifacts/16545744299) — SHA-256: `7c107ee9a76515efd3660af689a46c6e65d3709caaf98151ccea570ceb814df1`.
- [Readable report](../captures/roundcube/item-2-inbox-imap-report.md).
- The empty Inbox displayed “The list is empty.” / “Mailbox is empty” with zero message rows; a newly injected message appeared after manual Refresh.
- During an IMAP host-unreachable injection, Roundcube's `check-recent` AJAX call returned HTTP 200 but displayed an application-level server error. After network reconnection and Inbox reload, the message reappeared and independent IMAP inspection found it unread (`FLAGS ()`).
- Limits: only Docker-network/DNS unreachability was injected; other IMAP error classes, automatic polling, and recovery without a user reload remain untested.


### Roundcube SMTP rejection, timeout and ambiguous acceptance — run #7

- [Runtime workflow run #7](https://github.com/REMAREMA6/simple-mailer/actions/runs/48835236582) passed the browser scenarios and independent acceptance-ledger assertions.
- [Evidence artifact](https://github.com/REMAREMA6/simple-mailer/actions/runs/48835236582/artifacts/16550562634) — SHA-256: `116dcdf328b60e40e2d69344b520794ba60f3b572dda245bf665525a4456492d`.
- [Readable report](../captures/roundcube/item-3-smtp-fault-matrix-report.md).
- Roundcube displayed stage-specific errors for MAIL FROM 451/550, RCPT TO 450/550 and DATA 554, retaining the compose form for all tested failures.
- With `smtp_timeout=5`, a 15-second final-response delay produced `SMTP Error: [-1]`; the sink had not accepted the message in that specific timeout scenario.
- In the ambiguous case, the sink stored the message then dropped the connection before final 250. Roundcube reported an error and retained the compose form. A manual retry was accepted, resulting in two sink records with the same Message-ID. This is direct evidence that a blind retry after an ambiguous SMTP outcome can duplicate a message.
- Protocol interpretation: [RFC 5321](https://www.rfc-editor.org/rfc/rfc5321.html), especially §§4.2.1 and 4.2.5. Local sink acceptance does not establish external delivery.
- Limits: custom private sink, synthetic recipients, no relay; other timeout points, TLS/authentication failures, automatic retry and real-provider policies remain untested.


### Roundcube draft lifecycle and unsaved-compose cancellation — run #6

- [GitHub Actions run #6](https://github.com/REMAREMA6/simple-mailer/actions/runs/48960482481) passed all draft lifecycle assertions.
- [Evidence artifact 16610584709](https://github.com/REMAREMA6/simple-mailer/actions/runs/48960482481/artifacts/16610584709) — SHA-256: `cf00e1d52bedef19ceb0eaeae3ef13bc08b57e3d4246477292d47a4a97f6ec27`.
- Run-specific structured observations and independent mailbox snapshots: `Reverse Engineering Workspace/captures/roundcube/draft-lifecycle-evidence/run-6/`.
- The effective user autosave preference and `rcmail.env.draft_autosave` were both 300 seconds. The actual framed save POST occurred 300.006 seconds after the timer was armed, returned HTTP 200 and assigned draft UID 1. Independent IMAP confirmed the saved item without navigating away from Compose.
- The accelerated 20-second test instance verified the timer independently. An unchanged saved form generated no redundant save over two further intervals.
- Editing the body autosaved and replaced the prior Drafts UID; editing the subject and activating Save Draft re-saved immediately and again replaced the UID. Exactly one current Drafts item remained.
- Browser reload and Drafts-list reload/reopen restored the last saved recipient, subject and body. A later unsaved edit did not survive reload; a beforeunload warning was observed.
- Delete removed the message from Drafts and moved it to Trash, confirmed independently over IMAP. This is soft deletion, not permanent expunge.
- Cancel branch: screenshot evidence shows the prompt and the retained composer after Cancel. Recipient, subject and body remained in the form; no new Drafts item was created and the previously saved draft was unchanged.
- All mail stayed within disposable GreenMail; no real recipients or external SMTP relay were used.


### Ordered queue items 6–7 — browser/runtime evidence

- **Item 6:** [Roundcube Sent-message open workflow 48964459502](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964459502), [artifact 16612441939](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964459502/artifacts/16612441939). The opened Sent item displayed the exact subject, recipient and complete plain-text body; GreenMail IMAP RFC822 fetch independently confirmed the stored headers and body. Report: [item-6-sent-open-report.md](../captures/roundcube/item-6-sent-open-report.md).
- **Item 7:** [JMAP template browser workflow 48964530344](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964530344), [artifact 16612427142](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964530344/artifacts/16612427142). Chromium verified placeholder Skip, blank confirmation, partial values, and full-reload localStorage persistence. This mounted the pinned reference components in an isolated harness, not a full JMAP-server session. Report: [jmap-webmail-template-browser-report.md](../captures/jmap-webmail-template-browser-report.md).


### Integrated validation after ordered items 6–7

Both capture JSON Schemas and cross-record integrity passed after adding the Roundcube Sent-open runtime scenario: [validation run 48965117913](https://github.com/REMAREMA6/simple-mailer/actions/runs/48965117913). The Roundcube capture remains correctly marked incomplete overall because unrelated cross-cutting properties remain open.


## Ordered queue items 8–9

- **Item 8 — template reuse across individual and bulk composition:** [Actions run 48966278313](https://github.com/REMAREMA6/simple-mailer/actions/runs/48966278313), [artifact 16613074914](https://github.com/REMAREMA6/simple-mailer/actions/runs/48966278313/artifacts/16613074914). Actual JMAP picker/store loaded the same template into individual and bulk research harnesses; both were editable without mutating the saved template, and the bulk recipient list remained intact. Bulk consumer is a harness, not native JMAP functionality. Report: `Reverse Engineering Workspace/captures/jmap-template-reuse-browser-report.md`.
- **Item 9 — mixed import and address normalization:** captured in [Actions run 48966278351](https://github.com/REMAREMA6/simple-mailer/actions/runs/48966278351). Mixed valid/invalid/valid input sent the first row then aborted on the malformed second row; the third was not attempted. Whitespace around an address was accepted and parsed away; mixed-case address spelling was preserved; display-name syntax was parsed into display name and address. Full report: `Reverse Engineering Workspace/captures/smart-mass-mailer-item-9-mixed-normalization-report.md`. Runtime remains bounded by the .NET 8 compatibility override for the pinned .NET Core 2.0 reference.


**Integrated validation after items 8–9:** all three Software Rules capture files passed schema and cross-record integrity validation in [run 48967168547](https://github.com/REMAREMA6/simple-mailer/actions/runs/48967168547).


## Ordered work queue items 12–14 — cross-cutting runtime evidence

- Runtime workflow: [48969511142](https://github.com/REMAREMA6/simple-mailer/actions/runs/48969511142); evidence artifact [16614713315](https://github.com/REMAREMA6/simple-mailer/actions/runs/48969511142/artifacts/16614713315); SHA-256 `87fea6d3d32175de5d6b6c938769076e2302d068bcb89e2e1aa23179d3a3e2f7`.
- **API:** login POST/302 and authenticated mail/list/getunread request/response metadata captured without bodies, credentials, cookie values or CSRF values.
- **Authorization:** two independent GreenMail mailbox identities each saw their own Inbox marker and not the other account's marker. Unauthenticated mail route returned the login form. Full authorization policy and direct-object matrix remain untested.
- **Security:** both session cookies were HttpOnly, SameSite=Lax and session-only; CSRF field present. Secure was false because the test used HTTP on a private network. HTTPS, CSRF rejection, XSS, credential-at-rest and security-header tests remain open.
- **Configuration:** effective IMAP/SMTP host/port and SQLite environment values were inspected in the live container. Full resolved Roundcube configuration and every user preference remain partial.
- **Background processing:** one refresh POST observed in a 65-second idle interval. Existing runs cover the 12 keep-alive/3 refresh requests over 180002ms and the 300-second draft autosave timer.
- **Integrations:** two-account IMAP interaction and local GreenMail/SQLite configuration observed; earlier dedicated runs cover SMTP send/rejection/timeout/ambiguous acceptance. No external provider.
- **Performance:** one 22-message Inbox sample: DOMContentLoaded 178.2ms, load event end 197.9ms, 21 resource entries, 17.1MB JS heap; Roundcube 0.01% CPU/61.38MiB and GreenMail 1.06% CPU/114.6MiB in one Docker stats snapshot. This is not a capacity benchmark.
- **Responsive:** no horizontal overflow at 390, 768, 1440 or 1920 CSS-pixel widths.
- **Keyboard/accessibility:** 30 Tab focus steps, Chromium accessibility tree and axe-core WCAG 2.1 A/AA results captured. Six violation categories were found: `aria-command-name`, `aria-required-parent`, `color-contrast`, `link-name`, `list`, `meta-viewport`. Orca 46.1/AT-SPI2 session and 18 physical Tab events were captured, but no Roundcube control utterances were spoken in the recorded session; human screen-reader verification remains required and the property is `partial`.

Readable report: `../captures/roundcube/items-12-14-crosscutting-report.md`.

## Item 15 — final coverage-gap disposition

The Roundcube property inventory has explicit statuses, observation/evidence references and rationales. Remaining required gaps are not silently treated as passed:
- Screen-reader speech/interaction: `not-observed`; requires a real assistive-technology session.
- Security: partial; HTTPS Secure-cookie behaviour, CSRF rejection, XSS, credential-at-rest and security headers not exercised.
- Authorization: partial; two-account Inbox isolation observed, full resource/action matrix and direct-object checks not exercised.
- API: partial; login/list/unread observed, other routes and mutations not exhaustively captured.
- Configuration: partial; selected effective environment values captured, full resolved config/preferences remain.
- Performance: partial; one bounded sample only, no repeated distribution or load/capacity test.
- Integrations: partial; local IMAP/SMTP boundary captured, external provider/TLS/authentication behaviour remains.
- Accessibility: partial; keyboard/tree/axe evidence includes six violation categories that need remediation review.

The capture completeness status therefore remains `incomplete` with an explicit rationale. This is an evidence-backed disposition of remaining coverage, not a claim that every property passed.


- **Orca follow-up:** [run 48971301718](https://github.com/REMAREMA6/simple-mailer/actions/runs/48971301718) · [artifact 16615920703](https://github.com/REMAREMA6/simple-mailer/actions/runs/48971301718/artifacts/16615920703). Orca 46.1 launched with AT-SPI2 and Speech Dispatcher; 18 OS-level Tab events and the browser accessibility tree were retained. The speech log announced the reader startup and Chrome frame, but no Roundcube control utterances. This is a negative/inconclusive automated screen-reader observation; manual assistive-technology verification remains open.


- **Second Orca capture:** [run 48977693527](https://github.com/REMAREMA6/simple-mailer/actions/runs/48977693527), [artifact 16617989143](https://github.com/REMAREMA6/simple-mailer/actions/runs/48977693527/artifacts/16617989143). Orca 46.1/AT-SPI2 processed 18 physical Tab events. It announced startup, the Chrome frame and browser address bar; no Roundcube control utterances were captured. The property remains partial and human screen-reader verification is unresolved.


- **Firefox/Orca follow-up:** [run 48978695866](https://github.com/REMAREMA6/simple-mailer/actions/runs/48978695866), [artifact 16618229221](https://github.com/REMAREMA6/simple-mailer/actions/runs/48978695866/artifacts/16618229221). Firefox Nightly exposed the Roundcube document to Orca 46.1/AT-SPI2; 18 physical Tab events traversed application DOM focus targets. Orca spoke only startup and browser frame, with no Roundcube control utterances. Screen-reader property remains partial.


## Owner decision: freeze reference software and infer remaining gaps

**Do not add or capture any more reference software.** The research set is frozen at the six applications already captured: Smart-Mass-Mailer, Roundcube 1.7.7, JMAP Webmail 1.7.3, Cypht, Iris, and SnappyMail.

From now on, do not start new reference installations, runtime sessions, source-code investigations, or test workflows to fill gaps. Work only from the evidence already captured from these six applications in this repository.

Where existing captured runtime evidence does not establish a behaviour, use existing captured source-code evidence if it does. Where neither existing runtime nor source evidence establishes it, write a clearly labelled **inferred rule**. Every inference must name the gap, explain its reasoning, cite relevant authoritative protocol/standards/platform material where appropriate, and record assumptions, confidence, and limitations. Never describe an inference as something a reference application was observed to do.

Do not infer owner-only product decisions such as the selected delivery provider or exact production policy where evidence cannot determine them. Record those as unresolved decisions. Do not add another reference application to resolve them.

This owner decision overrides all earlier “remaining evidence needed”, “work in progress”, and ordered work-queue instructions that call for further reference-software capture. The six existing applications are the fixed and final reference set for this research.

## Decision: the combined reference rules must cover all 14 Simple Mailer capabilities

**Decision recorded:** the purpose of this research is to capture enough rules from the selected reference software, in aggregate, to explain and inform all 14 capabilities in the agreed Simple Mailer scope. We are not expecting one reference application to implement the whole product, and we are not requiring every capability or facet to have three independent forms of evidence.

The 14 capability areas are:

1. Inbox — receive, list, open and manage ordinary incoming email.
2. Individual composition and sending.
3. Bulk recipient management, including the researched import/paste behaviour.
4. Bulk composition for a recipient set.
5. Multiple named reusable email templates containing subject and body.
6. Template selection and reuse in individual and bulk composition, with editable prefill before explicit send.
7. Draft saving, listing, reopening and restoration.
8. Sent items and access to sent messages.
9. Submission of individual and bulk messages through an email delivery transport.
10. Invalid and duplicate recipient validation/handling.
11. Bulk-send progress, per-recipient outcomes, partial failures and provider errors.
12. Duplicate-send prevention, including restart/retry and uncertain-acceptance recovery.
13. Suppression/unsubscribe and basic compliance handling.
14. Minimal send history/status sufficient to confirm and troubleshoot sends.

### Evidence fallback rule

For every capability and its relevant behaviours, use the strongest available evidence in this order:

1. **Runtime rules first** — capture what the running reference demonstrably does.
2. **Source-code rules second** — where runtime evidence is missing, inaccessible or cannot establish the property, inspect the pinned source and record the implemented behaviour with exact provenance.
3. **Inferred rules only as the final fallback** — where neither runtime nor source can establish the needed rule, record a justified inference, clearly label it as inferred, and cite authoritative supporting material. Do not present inference as observed reference behaviour.

This is a fallback sequence. It does **not** mean that every capability must independently have runtime, source and inferred rules. A capability can be adequately covered by runtime evidence alone, or by source evidence where runtime cannot establish it. Inference is used only for the remaining gaps.

### Aggregate coverage and completion

- Map each of the 14 capabilities to the actual rule IDs, observations and evidence records across **all** selected references.
- Combine complementary reference behaviour. For example, ordinary webmail workflows may be evidenced by Roundcube/Cypht/SnappyMail, bulk recipient and send behaviour by Smart-Mass-Mailer/Iris, and reusable subject/body templates by JMAP Webmail.
- Preserve limitations and negative findings. A reference that lacks a feature is not proof that the capability is impossible; it is a documented difference or gap in that reference.
- Distinguish a **research evidence gap** from a **Simple Mailer product decision**. Provider choice, final suppression policy, and product-specific retry/idempotency guarantees must not be invented from reference behaviour.
- Mark a capability covered only when its relevant behaviour is supported by linked runtime/source evidence or a justified, explicitly labelled inference. Mark it partial only for a specific, named evidence gap—not merely because no single reference implements the entire capability.
- The final handoff must contain a 14-row capability-to-evidence map and a concise list of genuine remaining gaps/owner decisions. The 15 Software Rules facets remain the cross-cutting classification system; they are not a substitute for checking the 14 product capabilities.

**Important correction:** the older requirement that every facet pass three mandatory evidence stages is not the acceptance rule. The accepted rule is aggregate coverage of all 14 capabilities using runtime first, source as fallback, and inference only as the final fallback.


## Simple Mailer product capability map (14 capabilities)

The complete product-facing mapping is maintained in [software-rules/PRODUCT-CAPABILITY-COVERAGE.md](../../software-rules/PRODUCT-CAPABILITY-COVERAGE.md). All 14 capability definitions are filled using existing runtime evidence, existing source-derived evidence, then justified inference. Product inferences are isolated in [software-rules/PRODUCT-INFERENCE-REGISTER.md](../../software-rules/PRODUCT-INFERENCE-REGISTER.md); they are not reference capture rules. Remaining provider/import/unsubscribe configuration choices are owner decisions, not unfilled capability rules. The six-reference research boundary remains frozen.
