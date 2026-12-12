# Ordered work queue items 12–15 — final evidence disposition

**Reference:** Roundcube Webmail 1.7.7, source revision `3b774bc6272db5eeb680a802d83eb75d86a6fbb6`.
**Cross-cutting runtime:** [run 48969511142](https://github.com/REMAREMA6/simple-mailer/actions/runs/48969511142) · [artifact 16614713315](https://github.com/REMAREMA6/simple-mailer/actions/runs/48969511142/artifacts/16614713315).
**Latest Firefox/Orca runtime:** [run 48978695866](https://github.com/REMAREMA6/simple-mailer/actions/runs/48978695866) · [artifact 16618229221](https://github.com/REMAREMA6/simple-mailer/actions/runs/48978695866/artifacts/16618229221).
**Latest integrated validation:** [run 48979158521](https://github.com/REMAREMA6/simple-mailer/actions/runs/48979158521) — JSON Schema and cross-record integrity passed for the Smart-Mass-Mailer, Roundcube and JMAP Webmail captures.

## Item 12 — API, authorization, mailbox isolation and security

**Runtime evidence captured; several security properties remain partial.**

- Authenticated UI network capture recorded login POST/302, mail/list and getunread request/response metadata, statuses and content types.
- Two independent synthetic accounts each saw their own Inbox marker and not the other account's marker.
- Unauthenticated mailbox route returned the login form and exposed no mailbox content.
- Session cookies were HttpOnly, SameSite=Lax and session-only. A 32-character CSRF token field was present; token values and credentials were not retained.
- Pinned source findings cover CSRF token insertion and rejection paths, session cookie construction, frame/referrer headers, current-folder message lookup, and default HTTPS/login-rate settings.
- Remaining partial properties: HTTPS Secure-cookie behaviour, invalid-CSRF rejection, XSS, credential-at-rest, live security headers, full direct-object authorization and exhaustive API mutation routes.

Source-derived records include `RC-SRC-SESSION-001`; source locations and additional checks are in [cross-cutting report](items-12-14-crosscutting-report.md).

## Item 13 — configuration, background processing and integrations

**Runtime evidence captured; provider/deployment boundaries remain explicit.**

- Effective runtime configuration: GreenMail IMAP host/port, GreenMail SMTP host/port and SQLite.
- Background activity: one refresh POST in the 65-second idle sample; existing captures include 12 keep-alive and 3 refresh requests over 180002ms, and the 300.006-second draft autosave trigger.
- Integration boundary: two synthetic IMAP mailboxes, local SMTP test sink, SQLite application metadata; prior isolated SMTP runs cover success, rejection, timeout and ambiguous acceptance.
- Source defaults for session lifetime, autosave, HTTPS, send pacing and recipient caps are separately identified.
- External provider, production TLS and complete resolved configuration remain untested.

## Item 14 — performance/resource behaviour and keyboard/screen-reader accessibility

**Runtime evidence captured; screen-reader conformance remains partial.**

- One 22-message mailbox sample: DOMContentLoaded 175.7ms, load event 196.4ms, 21 resource entries, 17.1MB browser JS heap; Roundcube 63.52MiB and GreenMail 112.4MiB in the Docker resource snapshot.
- Four viewport widths (390, 768, 1440, 1920 CSS px) had no horizontal overflow.
- Thirty keyboard Tab steps, browser accessibility tree, 163 interactive controls (131 with detected names) and axe-core WCAG 2.1 A/AA results were captured. Six violation categories were found: `aria-command-name`, `aria-required-parent`, `color-contrast`, `link-name`, `list`, and `meta-viewport`.
- Orca 46.1 was exercised in Chromium and Firefox Nightly with AT-SPI2. Firefox exposed the Roundcube document and the 18-step DOM focus sequence. Orca's spoken output contained only reader startup and browser-frame announcements; no Roundcube control utterances were captured.
- This is a captured negative/inconclusive automated assistive-technology result, not a claim of screen-reader conformance. Human assistive-technology verification remains outstanding.
- Performance remains a bounded hosted-runner sample, not a capacity benchmark.

Evidence: [Firefox/Orca run 48978695866](https://github.com/REMAREMA6/simple-mailer/actions/runs/48978695866), [artifact 16618229221](https://github.com/REMAREMA6/simple-mailer/actions/runs/48978695866/artifacts/16618229221).

## Item 15 — coverage matrix, integrated rules and handoff

**Completed as an evidence-backed disposition.**

- All 15 facets have explicit coverage states; Business Rules and Data gaps were supplemented with pinned source-derived records `RC-SRC-BUSINESS-001` and `RC-SRC-DATA-002`.
- Property-level inventory links scenarios, executions, observations, evidence and limitations. Remaining gaps are marked partial or otherwise explicitly dispositioned.
- Runtime, source-derived and declared-contract evidence remain separate.
- All three capture files pass JSON Schema and cross-record integrity validation in [run 48979158521](https://github.com/REMAREMA6/simple-mailer/actions/runs/48979158521).

**Overall reference-capture status remains incomplete and not implementation-ready.** Unresolved security, authorization, screen-reader, performance and provider-specific properties remain visible in the matrix and are not marked as passed.

Related files:
- `software-rules/roundcube-capture.json`
- `research/feature-coverage-matrix.md`
- `captures/roundcube/items-12-14-crosscutting-report.md`
- `handoff.md`
