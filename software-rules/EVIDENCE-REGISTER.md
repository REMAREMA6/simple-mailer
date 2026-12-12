# Simple Mailer Software Rules — Evidence and Decision Register

This register links the product-facing rules in [SOFTWARE-RULES.md](SOFTWARE-RULES.md) to the reference findings and preserved research evidence. It intentionally distinguishes the reference product from the proposed Simple Mailer behaviour.

## 1. Reference targets

| Reference | Revision/version | Licence | What it establishes | Boundary |
|---|---|---|---|---|
| Smart-Mass-Mailer | `nakov/Smart-Mass-Mailer@cd4a6e48eb314732bb20254fd77dd6ecc6c5369f` | MIT | Spreadsheet import, per-recipient SMTP, sequential pacing, validation edge cases, partial failure, restart duplication and manual resume | Legacy app ran with a .NET 8 compatibility override; not a modern provider API or durable job system |
| Roundcube Webmail | 1.7.7, `roundcube/roundcubemail@3b774bc6272db5eeb680a802d83eb75d86a6fbb6` | GPL-3.0 | Inbox/read, compose/send, draft lifecycle, Sent, saved responses, auth/session, SMTP/IMAP failures, mailbox isolation, configuration, keyboard/accessibility and bounded performance | GreenMail/local SMTP sinks and synthetic data; no real provider or external recipients |
| JMAP Webmail | 1.7.3, `root-fr/jmap-webmail@fc7b22a74a50877c984b5e3427fe086a434d0ad0` | MIT | Subject/body template picker/store, message-local edit isolation and persistence; use in individual and bulk composition consumers | Component-level Chromium/jsdom and research harness; not a full authenticated JMAP server/browser session |

## 2. Runtime evidence register

### Smart-Mass-Mailer

- Happy path: [Actions run 48790407395](https://github.com/REMAREMA6/simple-mailer/actions/runs/48790407395); report `Reverse Engineering Workspace/captures/smart-mass-mailer-run-7.md`.
- Controlled SMTP failure: [run 48807093245](https://github.com/REMAREMA6/simple-mailer/actions/runs/48807093245); report `Reverse Engineering Workspace/captures/smart-mass-mailer-failure-run-22.md`.
- Import edge cases: [run 48809486489](https://github.com/REMAREMA6/simple-mailer/actions/runs/48809486489); report `Reverse Engineering Workspace/captures/smart-mass-mailer-import-edge-cases-run-33.md`.
- Mixed-row normalization: [run 48966278351](https://github.com/REMAREMA6/simple-mailer/actions/runs/48966278351); report `Reverse Engineering Workspace/captures/smart-mass-mailer-item-9-mixed-normalization-report.md`.
- Bulk recovery: [run 48968269541](https://github.com/REMAREMA6/simple-mailer/actions/runs/48968269541); report `Reverse Engineering Workspace/captures/smart-mass-mailer-item-10-bulk-recovery-report.md`; artifacts [restart-from-start 16614600561](https://github.com/REMAREMA6/simple-mailer/actions/runs/48968269541/artifacts/16614600561) and [manual resume 16614158533](https://github.com/REMAREMA6/simple-mailer/actions/runs/48968269541/artifacts/16614158533).

### Roundcube

- Core UI/runtime: [run 48798843190](https://github.com/REMAREMA6/simple-mailer/actions/runs/48798843190), [expanded run 48804147895](https://github.com/REMAREMA6/simple-mailer/actions/runs/48804147895).
- SMTP outage/recovery: [run 48807954760](https://github.com/REMAREMA6/simple-mailer/actions/runs/48807954760); report `Reverse Engineering Workspace/captures/roundcube/run-27-smtp-recovery-report.md`.
- Draft autosave/edit/reload/delete and unsaved-compose Cancel: [run 48960482481](https://github.com/REMAREMA6/simple-mailer/actions/runs/48960482481); report `Reverse Engineering Workspace/captures/roundcube/item-4-draft-lifecycle-report.md` and `item-5-discard-cancel-report.md`.
- Sent-message open/content verification: [run 48964459502](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964459502); report `Reverse Engineering Workspace/captures/roundcube/item-6-sent-open-report.md`.
- SMTP rejection, timeout and ambiguous acceptance: [run 48835236582](https://github.com/REMAREMA6/simple-mailer/actions/runs/48835236582); report `Reverse Engineering Workspace/captures/roundcube/item-3-smtp-fault-matrix-report.md`.
- Inbox empty/arrival/IMAP interruption/recovery: [run 48828579768](https://github.com/REMAREMA6/simple-mailer/actions/runs/48828579768); report `Reverse Engineering Workspace/captures/roundcube/item-2-inbox-imap-report.md`.
- Invalid credentials: [run 48816525089](https://github.com/REMAREMA6/simple-mailer/actions/runs/48816525089); session expiry: [run 48819380755](https://github.com/REMAREMA6/simple-mailer/actions/runs/48819380755). The exact execution contexts and limits are retained in `Reverse Engineering Workspace/software-rules/roundcube-capture.json`.
- API, mailbox isolation, security metadata, configuration, background processing, performance and keyboard/accessibility: [run 48969511142](https://github.com/REMAREMA6/simple-mailer/actions/runs/48969511142); report `Reverse Engineering Workspace/captures/roundcube/items-12-14-crosscutting-report.md`.
- Orca/Firefox follow-up: [run 48978695866](https://github.com/REMAREMA6/simple-mailer/actions/runs/48978695866); artifact [16618229221](https://github.com/REMAREMA6/simple-mailer/actions/runs/48978695866/artifacts/16618229221); final disposition `Reverse Engineering Workspace/captures/roundcube/items-12-15-final-disposition.md`.

### JMAP Webmail

- Template source inspection: `Reverse Engineering Workspace/research/jmap-webmail-templates-source-inspection.md`.
- Component-level template tests and picker/browser probes: [run 48804894200](https://github.com/REMAREMA6/simple-mailer/actions/runs/48804894200), [template browser run 48964530344](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964530344), [individual/bulk reuse run 48966278313](https://github.com/REMAREMA6/simple-mailer/actions/runs/48966278313).

## 3. Source-derived evidence

### Roundcube Webmail 1.7.7

Immutable source revision: `3b774bc6272db5eeb680a802d83eb75d86a6fbb6`.

- `program/actions/mail/show.php` — full-message show path and read/SEEN handling.
- `config/defaults.inc.php` — default draft autosave, IMAP/SMTP defaults, Sent/Drafts folder defaults, HTTPS/session defaults, send delay and max-recipient configuration.
- `program/actions/mail/compose.php` — effective autosave value exposed to client.
- `program/actions/settings/response_edit.php`, `response_save.php`, `response_get.php` — saved-response fields and insertion behaviour; no subject field in the built-in saved response.
- `program/actions/mail/send.php`, `program/include/rcmail_sendmail.php`, `program/lib/Roundcube/rcube_smtp.php` — recipient parsing, optional recipient cap and SMTP submission/error path.
- `program/include/rcmail_sendmail.php` — Sent-copy save path.
- `program/lib/Roundcube/rcube.php`, `program/lib/Roundcube/rcube_session.php` — session cookie construction and session configuration.
- `skins/elastic/ui.js` — visible tokenized recipient control and address parsing.

Readable source review: `Reverse Engineering Workspace/research/roundcube-source-inspection.md`. Source declarations/defaults are not evidence that a production deployment uses those values.

### Smart-Mass-Mailer

Immutable source revision: `cd4a6e48eb314732bb20254fd77dd6ecc6c5369f`.

- `SmartMassMailer.cs` — worksheet row loop, synchronous SMTP send, delay and progress estimate.
- The inspected send loop contains no explicit catch/retry/checkpoint around the synchronous send call. Runtime fault injection independently demonstrated process termination and restart duplication in the tested paths.

Readable source review: `Reverse Engineering Workspace/research/source-inspection.md`.

## 4. Declared contracts

- SMTP acceptance semantics and response classes: [RFC 5321](https://www.rfc-editor.org/rfc/rfc5321.html), especially reply classes and end-of-DATA completion.
- IMAP mailbox and message-state semantics: [RFC 9051](https://www.rfc-editor.org/rfc/rfc9051.html).
- JMAP protocol semantics, if that provider interface is selected: [RFC 8620](https://www.rfc-editor.org/rfc/rfc8620.html).
- Provider-specific recipient/request limits, quotas, payload ceilings, retry policy and delivery events are deliberately unresolved until a provider is selected. SendGrid research is illustrative only: `Reverse Engineering Workspace/research/provider-contracts/sendgrid-example.md`.

## 5. Known evidence gaps that must remain visible

| Area | Current evidence | What is not established |
|---|---|---|
| Human screen-reader behaviour | Orca 46.1/AT-SPI2 automated sessions; browser accessibility tree and keyboard focus captures | Human assistive-technology verification and complete spoken-control navigation |
| Security | Login/session, cookie attributes in HTTP test, CSRF field presence, unauthenticated route protection | Invalid-CSRF rejection, production HTTPS/Secure cookie, XSS, credential-at-rest, security headers and exhaustive direct-object checks |
| Authorization | Two synthetic mailbox principals isolated at Inbox-list level | Exhaustive read/update/delete/send/attachment/job ownership matrix |
| Provider integration | GreenMail, Mailpit and isolated SMTP fault sink | Real provider auth/TLS, numeric quotas, rate limits, payload caps, scheduling horizon and delivery events |
| Performance | One 22-message mailbox sample and resource snapshot | Repeated distributions, throughput, concurrency, saturation, large imports/messages and production budgets |
| Templates | JMAP component-level picker/store and individual/bulk consumers | Full authenticated JMAP server workflow; advanced templating is out of scope |
| Attachments | UI controls observed in Roundcube compose | Complete upload/download/forward/persistence and size/security rules |
| Mailbox sync | Manual refresh and one bounded background-refresh observation | Provider push/IDLE semantics, production polling interval and automatic outage recovery |
| Import | Workbook-based Smart-Mass-Mailer paths and parsing edge cases | Owner-confirmed file format, large-file limits and final duplicate policy |

## 6. Validation and completeness

The existing workspace captures are separate reference evidence records and remain bounded. Their historical schema/integrity validation is documented in the workspace README and issue #10.

The product-facing rule set is a design specification with explicit evidence-class labels. Its completeness assessment means all 15 facets have been considered and each currently in-scope workflow has a rule or an explicit unresolved decision. It does **not** mean all rules have runtime verification or that provider-dependent decisions are settled.

Before production readiness, validate Simple Mailer itself against the rules in `SOFTWARE-RULES.md`, and close the owner/provider decisions listed there.
