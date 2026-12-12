# Simple Mailer — Software Rules Evidence Register

This register indexes the structured captures in this workspace. The capture JSON files are the authoritative records for scenarios, executions, observations, rules, evidence, coverage and replication-scope inventories.

## 1. Capture inventory

| Capture | Target revision | Runtime rules | Source-derived rules | Observations | Evidence records | Completeness |
|---|---|---:|---:|---:|---:|---|
| [Smart-Mass-Mailer](captures/smart-mass-mailer.capture.json) | cd4a6e48eb314732bb20254fd77dd6ecc6c5369f | 11 | 2 | 14 | 14 | Incomplete |
| [Roundcube Webmail](captures/roundcube.capture.json) | 3b774bc6272db5eeb680a802d83eb75d86a6fbb6 | 35 | 15 | 60 | 17 | Incomplete |
| [JMAP Webmail](captures/jmap-webmail.capture.json) | fc7b22a74a50877c984b5e3427fe086a434d0ad0 | 2 | 0 | 4 | 2 | Complete for bounded template-reuse and browser-local data-model scope only |
| [Cypht](captures/cypht.capture.json) | 3020c01d54dd27d6ed7518d1579dad18ea6294a2 | 5 | 9 | 9 | 9 | Login/logout and responsive runtime capture passed in workflow #48991613192; mail source not configured |
| [Iris](captures/iris.capture.json) | fd7ddb3f1ba735887be0a403aaea7df7769ddd58 | 0 | 11 | 0 | 5 | Source inspection; workflow #48991344243 passed (341 passed, 43 skipped on initial no-display test pass; GUI screenshots captured) |
| [SnappyMail](captures/snappymail.capture.json) | 0e1f52677e54c3caed7ca70120a22a8e058808d3 | 0 | 10 | 0 | 4 | Source inspection only; runtime not yet captured |

Totals across the six imported captures: **62 runtime rules; 47 source-derived rules; 93 observations; 52 evidence records.** Cypht adds five runtime rules, nine source-derived rules, nine observations and nine evidence records; Iris adds nine runtime rules, eleven source-derived rules, six observations and six evidence records; SnappyMail adds ten source-derived rules and four source-file evidence records.

## 2. Runtime evidence — investigation stage one

### Smart-Mass-Mailer

- Happy path, two valid recipients, one separate message per recipient, recipient isolation, configured pacing and completion output: [Actions run 48790407395](https://github.com/REMAREMA6/simple-mailer/actions/runs/48790407395); [report](../Reverse%20Engineering%20Workspace/captures/smart-mass-mailer-run-7.md).
- Controlled SMTP 451 partial failure: [run 48807093245](https://github.com/REMAREMA6/simple-mailer/actions/runs/48807093245); [report](../Reverse%20Engineering%20Workspace/captures/smart-mass-mailer-failure-run-22.md).
- Blank, malformed and duplicate address import cases: [run 48809486489](https://github.com/REMAREMA6/simple-mailer/actions/runs/48809486489); [report](../Reverse%20Engineering%20Workspace/captures/smart-mass-mailer-import-edge-cases-run-33.md).
- Mixed-row and address parsing matrix: [run 48966278351](https://github.com/REMAREMA6/simple-mailer/actions/runs/48966278351); [report](../Reverse%20Engineering%20Workspace/captures/smart-mass-mailer-item-9-mixed-normalization-report.md).
- Restart-from-start duplication and manual resume: [run 48968269541](https://github.com/REMAREMA6/simple-mailer/actions/runs/48968269541); [report](../Reverse%20Engineering%20Workspace/captures/smart-mass-mailer-item-10-bulk-recovery-report.md); [restart artifact](https://github.com/REMAREMA6/simple-mailer/actions/runs/48968269541/artifacts/16614600561); [manual-resume artifact](https://github.com/REMAREMA6/simple-mailer/actions/runs/48968269541/artifacts/16614158533).

### Roundcube Webmail 1.7.7

- Core UI/runtime: [run 48798843190](https://github.com/REMAREMA6/simple-mailer/actions/runs/48798843190); expanded validation and viewport run [48804147895](https://github.com/REMAREMA6/simple-mailer/actions/runs/48804147895).
- SMTP outage and manual retry: [run 48807954760](https://github.com/REMAREMA6/simple-mailer/actions/runs/48807954760); [report](../Reverse%20Engineering%20Workspace/captures/roundcube/run-27-smtp-recovery-report.md).
- Inbox empty/arrival, IMAP interruption and recovery: [run 48828579768](https://github.com/REMAREMA6/simple-mailer/actions/runs/48828579768); [report](../Reverse%20Engineering%20Workspace/captures/roundcube/item-2-inbox-imap-report.md).
- SMTP rejection, timeout and ambiguous acceptance matrix: [run 48835236582](https://github.com/REMAREMA6/simple-mailer/actions/runs/48835236582); [report](../Reverse%20Engineering%20Workspace/captures/roundcube/item-3-smtp-fault-matrix-report.md).
- Draft autosave, edit/re-save, reload, delete-to-Trash and unsaved-compose Cancel: [run 48960482481](https://github.com/REMAREMA6/simple-mailer/actions/runs/48960482481); [draft report](../Reverse%20Engineering%20Workspace/captures/roundcube/item-4-draft-lifecycle-report.md); [discard report](../Reverse%20Engineering%20Workspace/captures/roundcube/item-5-discard-cancel-report.md).
- Sent-folder message open/content verification: [run 48964459502](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964459502); [report](../Reverse%20Engineering%20Workspace/captures/roundcube/item-6-sent-open-report.md).
- Invalid credentials: [run 48816525089](https://github.com/REMAREMA6/simple-mailer/actions/runs/48816525089); session expiry and reauthentication: [run 48819380755](https://github.com/REMAREMA6/simple-mailer/actions/runs/48819380755).
- API, mailbox isolation, security metadata, configuration, background processing, performance, keyboard and accessibility tree: [run 48969511142](https://github.com/REMAREMA6/simple-mailer/actions/runs/48969511142); [report](../Reverse%20Engineering%20Workspace/captures/roundcube/items-12-14-crosscutting-report.md).
- Orca/Firefox follow-up: [run 48978695866](https://github.com/REMAREMA6/simple-mailer/actions/runs/48978695866); [final disposition](../Reverse%20Engineering%20Workspace/captures/roundcube/items-12-15-final-disposition.md). Actual screen-reader control announcements remain partial/unobserved.

### JMAP Webmail template components 1.7.3

- Saved template reuse in individual and bulk composition consumers, edit isolation, recipient-list preservation and reload persistence: [run 48966278313](https://github.com/REMAREMA6/simple-mailer/actions/runs/48966278313); [report](../Reverse%20Engineering%20Workspace/captures/jmap-template-reuse-browser-report.md).
- Runtime template data shape: [run 48986423952](https://github.com/REMAREMA6/simple-mailer/actions/runs/48986423952), [artifact 16621249330](https://github.com/REMAREMA6/simple-mailer/actions/runs/48986423952/artifacts/16621249330). The actual `template-storage` record fields were captured: id, name, subject, body, category, isFavorite, createdAt and updatedAt. Structured records: `JMAP-OBS-DATA-MODEL-001` / `JMAP-RULE-DATA-001`.
- The bulk consumer was a research-owned harness. It is not evidence of native JMAP bulk-send functionality or a complete authenticated JMAP server workflow; template persistence remains browser-local.

### Iris source inspection

- Pinned revision: `MarcoLombardoDev/Iris@fd7ddb3f1ba735887be0a403aaea7df7769ddd58` (AGPL-3.0-or-later).
- Eleven source-derived rules are recorded in [Iris capture](captures/iris.capture.json) and the [source inspection report](../Reverse%20Engineering%20Workspace/research/iris-source-inspection.md).
- Covered source paths include recipient parsing, validation/deduplication, config load/save and password handling, MIME construction, SMTP session reuse/reconnect, batch error/stop behaviour, GUI background worker/progress and .eml/.msg generation.
- Pinned upstream test suite passed in workflow [#48991213647](https://github.com/REMAREMA6/simple-mailer/actions/runs/48991213647); the real GUI screenshot step is still running. The suite uses fake SMTP objects and synthetic fixtures, not a live SMTP server.

### SnappyMail source inspection

- Pinned revision: `the-djmaze/snappymail@0e1f52677e54c3caed7ca70120a22a8e058808d3` (AGPL-3.0).
- Ten source-derived rules are recorded in [SnappyMail capture](captures/snappymail.capture.json) and the [source inspection report](../Reverse%20Engineering%20Workspace/research/snappymail-source-inspection.md).
- Covered paths include SMTP/IMAP connection, authentication and transaction handling; message-list API; draft APPEND; send/Sent copy; account credential wrappers and account initialization.
- Runtime capture has not yet been performed.

### Cypht source inspection

- Pinned revision: `cypht-org/cypht@3020c01d54dd27d6ed7518d1579dad18ea6294a2` (LGPL-2.1).
- Nine source-derived rules are recorded in [Cypht capture](captures/cypht.capture.json) and the [source inspection report](../Reverse%20Engineering%20Workspace/research/cypht-source-inspection.md).
- Covered source paths include SMTP transaction/connection handling, IMAP search/header retrieval, session authentication/cookie handling, scheduled messages, draft attachment restoration and database-backed user configuration.
- Runtime verification has not yet been performed. These rules remain unverified source-derived findings.

## 3. Source-derived evidence — investigation stage two

Source-derived records are embedded in each capture's sourceRules array and link to source-artifact evidence. They are not runtime rules.

### Smart-Mass-Mailer

- Pinned revision: nakov/Smart-Mass-Mailer@cd4a6e48eb314732bb20254fd77dd6ecc6c5369f.
- Main inspected source: SmartMassMailer.cs — worksheet row iteration, synchronous SMTP send, pacing and progress estimate.
- Source review: [source-inspection.md](../Reverse%20Engineering%20Workspace/research/source-inspection.md).
- The source-derived rules include the displayed remaining-duration calculation/label issue and source-level send-loop behaviour. Runtime evidence separately confirms only the tested failure paths.

### Roundcube Webmail 1.7.7

- Pinned revision: roundcube/roundcubemail@3b774bc6272db5eeb680a802d83eb75d86a6fbb6.
- Source locations include:
  - program/actions/mail/show.php — full-message display and SEEN handling.
  - config/defaults.inc.php — defaults for autosave, IMAP/SMTP, folders, HTTPS/session and sending configuration.
  - program/actions/mail/compose.php — effective autosave value exposed to the client.
  - program/actions/settings/response_edit.php, response_save.php, response_get.php — saved-response data and insertion flow.
  - program/actions/mail/send.php, program/include/rcmail_sendmail.php, program/lib/Roundcube/rcube_smtp.php — recipient parsing, SMTP submission and error paths.
  - program/include/rcmail_sendmail.php — Sent-copy path.
  - program/lib/Roundcube/rcube.php, program/lib/Roundcube/rcube_session.php — session construction/configuration.
  - skins/elastic/ui.js — recipient control and address parsing.
- Source review: [roundcube-source-inspection.md](../Reverse%20Engineering%20Workspace/research/roundcube-source-inspection.md).
- Source defaults do not prove the effective production configuration. Each record preserves reachability, build inclusion, deployment and execution status.

### JMAP Webmail

- Pinned revision: root-fr/jmap-webmail@fc7b22a74a50877c984b5e3427fe086a434d0ad0.
- Source review: [jmap-webmail-templates-source-inspection.md](../Reverse%20Engineering%20Workspace/research/jmap-webmail-templates-source-inspection.md).
- The imported item 8 capture contains runtime component observations; no source-derived rule was recorded in that capture.

## 4. Declared contracts and standards — distinct from observations

The research register identifies relevant protocol sources, but a protocol document is not proof that a reference implementation or Simple Mailer follows it:

- [RFC 5321 — Simple Mail Transfer Protocol](https://www.rfc-editor.org/rfc/rfc5321.html).
- [RFC 9051 — Internet Message Access Protocol (IMAP) Version 4rev2](https://www.rfc-editor.org/rfc/rfc9051.html).
- [RFC 8620 — The JSON Meta Application Protocol (JMAP)](https://www.rfc-editor.org/rfc/rfc8620.html).

Provider-specific quotas, batch/request limits, rate limits, scheduling horizons, delivery events and authentication requirements remain provider-selection dependencies. The SendGrid research is illustrative only: [provider-neutral bulk limits and scheduling](../Reverse%20Engineering%20Workspace/research/provider-neutral-bulk-limits-scheduling.md) and [SendGrid example](../Reverse%20Engineering%20Workspace/research/provider-contracts/sendgrid-example.md).

## 5. Standards-backed inferred rules — investigation stage three

These are product-level proposals for properties not established by the current runtime/source captures. They are **not** observations of Smart-Mass-Mailer, Roundcube or JMAP Webmail. Each rule records its derivation, applicability, assumptions, authoritative source and exact clause in [inferred/rules.json](inferred/rules.json).

The local record format is documented in [inferred/FORMAT.md](inferred/FORMAT.md) and checked against [inferred/rule-format.schema.json](inferred/rule-format.schema.json). It is an owner-authorised interim workspace convention, not an upstream Software Rules schema amendment.

| Rule | Facet | Authority | Rule intent | Verification |
|---|---|---|---|---|
| INF-AUTHORIZATION-001 | Authorization and Permissions | OWASP ASVS 5.0.0 V8.2.1/V8.2.2 | Enforce function-level and data-specific access checks. | Not verified |
| INF-SECURITY-001 | Security Controls | OWASP ASVS 5.0.0 V7.2.3 | Use unique CSPRNG reference session tokens with at least 128 bits entropy when that token model is used. | Not verified |
| INF-MESSAGING-001 | Messaging | IETF RFC 5321 §6.1 | Distinguish SMTP server acceptance/relay handoff from final recipient mailbox delivery. | Not verified |
| INF-INTERFACE-001 | Interface | W3C WCAG 2.2 SC 2.1.1 (Level A) | Make all product functionality keyboard operable. | Not verified |
| INF-INTERFACE-002 | Interface | W3C WCAG 2.2 SC 2.4.11 (Level AA) | Do not allow author-created content to entirely obscure a keyboard-focused component. | Not verified |

### Authority notes

- [IETF RFC 5321 — Simple Mail Transfer Protocol](https://www.rfc-editor.org/rfc/rfc5321.html), §6.1: after successful completion of DATA, the receiving SMTP server accepts responsibility for delivering or relaying the message. This supports an accurate SMTP handoff status, not a claim of final mailbox delivery. [Source](https://www.rfc-editor.org/rfc/rfc5321.html).
- [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/), SC 2.1.1 (Level A): keyboard operability of functionality. The application-specific keyboard test inventory is the product-level application of the criterion.
- [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/), SC 2.4.11 (Level AA): focused components must not be entirely hidden by author-created content. The record deliberately does not claim the stronger AAA requirement in SC 2.4.12.
- [OWASP ASVS 5.0.0](https://github.com/OWASP/ASVS/tree/master/5.0), V8.2.1 and V8.2.2: function-level and data-specific access must be restricted to consumers with explicit permissions. These verification requirements support the proposed per-action/per-object authorization rule; they do not establish that the references pass it.
- [OWASP ASVS 5.0.0](https://github.com/OWASP/ASVS/tree/master/5.0), V7.2.3: if reference tokens represent user sessions, they must be unique, generated using a CSPRNG and have at least 128 bits of entropy. The inferred rule is conditional on that session architecture.

All five rules remain `not-verified` and `not-requested` for owner decision. Standards are the basis for proposed design rules; they do not prove implementation conformance.

The inferred register retains 12 unresolved properties where a sufficiently specific authoritative basis or product decision is not yet available. See the `unresolved` array in [inferred/rules.json](inferred/rules.json) and the dependency-ordered [owner decision register](OWNER-DECISIONS.md). These gaps are not converted into inferred rules without an applicable authority or owner decision.

## 6. Evidence limitations and unresolved properties

| Area | Current evidence | Remaining gap |
|---|---|---|
| Accessibility | Browser accessibility tree, keyboard traversal, axe-core checks and automated Orca/AT-SPI attempts | Human assistive-technology verification and actual Roundcube control speech |
| Security | Login/session, cookie attributes in HTTP test, CSRF field presence and unauthenticated route response | CSRF rejection, production HTTPS/Secure cookie, XSS, credential-at-rest, security headers and exhaustive authorization |
| Provider integration | Local GreenMail, Mailpit and controlled SMTP fault sink | Real-provider authentication/TLS, numeric quotas, rate limits, payload caps, scheduling and delivery events |
| Performance | Bounded 22-message browser/resource sample and container snapshot | Repeated distributions, throughput, concurrency, saturation, large inputs and product SLOs |
| Templates | JMAP picker/store component and research-owned consumers | Full authenticated JMAP server workflow; no native bulk-send claim |
| Attachments | Roundcube compose controls observed | Complete upload/download/forward/persistence/size/security behaviour |
| Mailbox sync | Manual refresh and bounded background refresh observation | Provider push/IDLE semantics and production polling policy |
| Import | Spreadsheet paths and address edge cases | Owner-confirmed product import format, large-file limits and final duplicate policy |

These gaps remain gaps. They must not be converted into successful observations or inferred product requirements without the appropriate evidence or authoritative standards basis.

## 7. Validation boundary

The original capture files in Reverse Engineering Workspace/software-rules/ were previously validated against the Software Rules 0.2.0 schemas and cross-record integrity checks; the historical validation runs are recorded in that workspace README and Issue #10. The root copies preserve the structured capture model. A successful combined validation after the facet-specific reference checks were added is recorded in [run 48987829805](https://github.com/REMAREMA6/simple-mailer/actions/runs/48987829805). It validates the capture schemas and cross-record integrity, the interim inferred-rule schema/provenance, and the 15-facet three-stage register. The dedicated facet validator also checks that anchored references resolve to the correct record class and facet.

The 15-facet three-stage register is documented in [FACET-STAGE-COVERAGE.md](FACET-STAGE-COVERAGE.md), with its machine-readable source in [facet-stage-coverage.json](facet-stage-coverage.json), the validator in [validate-facet-stage-coverage.mjs](validate-facet-stage-coverage.mjs), and unresolved owner inputs in [OWNER-DECISIONS.md](OWNER-DECISIONS.md). Each facet has a distinct runtime, source-code and inferred-stage disposition; the current partial/gap statuses are open, not completion.

The governing Software Rules capture model separates scenarios, executions, observations, rules, evidence, coverage and replication scope. JSON Schema validates record shape; cross-record integrity validates references; neither alone establishes complete replication scope.
