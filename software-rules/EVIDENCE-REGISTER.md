# Reference Software Rules — Evidence Register

> **Frozen evidence pool:** the six existing captures are final. Do not add reference applications or run additional captures. Use existing runtime evidence first, existing source-derived evidence second, and justified, clearly labelled inference only when neither is sufficient. Keep owner decisions explicit rather than inventing them.

> **Frozen evidence pool:** these six captures are final. Do not add reference applications or run additional reference captures. Complete the capability/facet assessment using existing runtime evidence, then existing source-derived evidence, then justified and clearly labelled inference. Unresolved owner decisions must remain explicit.

**Assignment:** Issue [#10](https://github.com/REMAREMA6/simple-mailer/issues/10). Capture evidence-backed rules from existing email-client and bulk-sending software. This register is not a Simple Mailer product specification.

## Capture totals

Across the six pinned reference captures currently registered:

- **65 runtime rules**
- **51 source-derived rules**
- **107 observations**
- **57 evidence records**

Counts are capture records, not a claim that every property of every facet is complete. See the [15-facet coverage matrix](REFERENCE-CAPTURE-COVERAGE.md) for the current evidence boundaries.

## Reference inventory and structured captures

| Reference | Pinned revision | Runtime rules | Source rules | Observations | Evidence records | Current evidence boundary |
|---|---|---:|---:|---:|---:|---|
| [Smart-Mass-Mailer](captures/smart-mass-mailer.capture.json) | `cd4a6e48eb314732bb20254fd77dd6ecc6c5369f` | 11 | 2 | 14 | 14 | Focused bulk-send reference; import, send, partial failure and restart/resume scenarios. |
| [Roundcube Webmail 1.7.7](captures/roundcube.capture.json) | `3b774bc6272db5eeb680a802d83eb75d86a6fbb6` | 35 | 15 | 72 | 18 | Main webmail runtime reference; inbox, compose, send, drafts, sent, SMTP/IMAP failures, auth/session, security, accessibility and cross-cutting probes. |
| [JMAP Webmail 1.7.3](captures/jmap-webmail.capture.json) | `fc7b22a74a50877c984b5e3427fe086a434d0ad0` | 2 | 0 | 4 | 2 | Bounded subject/body template component and browser-local persistence reference; no full JMAP server session claimed. |
| [Cypht](captures/cypht.capture.json) | `3020c01d54dd27d6ed7518d1579dad18ea6294a2` | 6 | 12 | 9 | 10 | Login/logout and responsive Home runtime captured. GreenMail mailbox/SMTP workflow [#48992736621](https://github.com/REMAREMA6/simple-mailer/actions/runs/48992736621) is historical context only; no further capture is planned. |
| [Iris](captures/iris.capture.json) | `fd7ddb3f1ba735887be0a403aaea7df7769ddd58` | 11 | 12 | 8 | 9 | Full 384-test suite passed, including five local SMTP integration tests and GUI smoke/screenshot tests. |
| [SnappyMail](captures/snappymail.capture.json) | `0e1f52677e54c3caed7ca70120a22a8e058808d3` | 0 | 10 | 0 | 4 | Source-derived SMTP/IMAP/account/message-action rules captured; GreenMail runtime workflow [#48992742016](https://github.com/REMAREMA6/simple-mailer/actions/runs/48992742016) is historical context only; no further capture is planned. |

## Runtime evidence

### Smart-Mass-Mailer
- Bulk happy path, CSV/import edge cases, sequential sends, SMTP failures, partial-batch behaviour and restart/resume scenarios.
- See the structured capture for each observation and retained run artifact.

### Roundcube Webmail 1.7.7
- Browser and independent IMAP/SMTP observations cover inbox, message open/read, compose/send, drafts, Sent, saved responses, SMTP response matrix, ambiguous acceptance, IMAP interruption/recovery, authentication/session expiry, two-account mailbox isolation, security metadata and responsive/accessibility checks.
- Latest strict cross-reference validation was successful in workflow [#48987829805](https://github.com/REMAREMA6/simple-mailer/actions/runs/48987829805).
- Expanded runtime regression [#48993595185](https://github.com/REMAREMA6/simple-mailer/actions/runs/48993595185) passed 29 scenarios, including invalid credentials, 180-second session expiry and reauthentication, delayed draft persistence, recipient validation, responsive layout, SMTP/IMAP outage recovery and independent Inbox/Drafts/Sent IMAP verification. Artifact [16624867329](https://github.com/REMAREMA6/simple-mailer/actions/runs/48993595185#artifacts) is registered as `RC-EV-RUN24`.

### JMAP Webmail 1.7.3
- Component/browser harness verifies template creation, reuse, edit isolation and browser-local persistence.
- Relevant workflow evidence includes [#48964530344](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964530344) and [#48986423952](https://github.com/REMAREMA6/simple-mailer/actions/runs/48986423952).

### Iris
- Pinned workflow [#48991344243](https://github.com/REMAREMA6/simple-mailer/actions/runs/48991344243) passed **384 tests, 0 failures, 3 warnings**.
- Five local socket-level SMTP integration tests cover end-to-end send, Bcc envelope handling, attachment transmission, reconnect after dropped connection and unreachable server.
- GUI smoke tests and Processing/Configuration/Log screenshots were retained in artifact [16624042671](https://github.com/REMAREMA6/simple-mailer/actions/runs/48991344243#artifacts).
- A separate [performance profile #48993229443](https://github.com/REMAREMA6/simple-mailer/actions/runs/48993229443) measured 1–5,000 message batches over one local SMTP session; at 5,000 messages it recorded 22.984s, 217.54 messages/s, 110.45 MB traced peak and 150,020 KiB process peak RSS.
- A [DOCX parser probe #48993889002](https://github.com/REMAREMA6/simple-mailer/actions/runs/48993889002) additionally verified table-cell extraction, invalid-address exclusion and duplicate removal.
- No external mail provider or real recipient was used.

### Cypht
- Pinned workflow [#48991613192](https://github.com/REMAREMA6/simple-mailer/actions/runs/48991613192) built and ran the reference application in an isolated Docker network.
- Runtime evidence covers invalid/valid application login, HTTP POST/303 redirect, authenticated Home, logout confirmation/termination and 390/768/1440 viewport geometry.
- Mailbox/SMTP workflow [#48992736621](https://github.com/REMAREMA6/simple-mailer/actions/runs/48992736621) is retained as historical evidence context. No further Cypht capture is planned.

### SnappyMail
- Ten source-derived rules cover SMTP connection/authentication/envelope, IMAP connection/authentication, message-list API, draft APPEND, SMTP send/Sent-copy persistence and account credential handling.
- Pinned GreenMail runtime workflow [#48992742016](https://github.com/REMAREMA6/simple-mailer/actions/runs/48992742016) is historical workflow context only. No further SnappyMail runtime capture is planned; use only evidence already recorded.

## Source-derived evidence

| Reference | Source rules | Main source paths |
|---|---:|---|
| Smart-Mass-Mailer | 2 | Import, recipient processing and batch sender implementation. |
| Roundcube | 15 | Compose/recipient, message read, saved responses, persistence, API, SMTP send, session/authentication, authorization, security, autosave, integrations and configuration paths. |
| JMAP Webmail | 0 formal sourceRules | Source inspection is retained in research notes; formal structured source rules have not yet been registered. |
| Cypht | 9 | SMTP transaction/connection, IMAP search/header retrieval, session/authentication/cookies, scheduled messages, draft attachment restore and user configuration. |
| Iris | 11 | Parsers, mailer, configuration store, GUI worker and local message writer. |
| SnappyMail | 10 | MailSo SMTP/IMAP clients, account model and message actions. |

Full source paths, methods, pinned revisions and limitations are recorded in each capture's evidence array and the reference-specific source inspection reports:
- [Cypht source inspection](../Reverse%20Engineering%20Workspace/research/cypht-source-inspection.md)
- [Iris source inspection](../Reverse%20Engineering%20Workspace/research/iris-source-inspection.md)
- [SnappyMail source inspection](../Reverse%20Engineering%20Workspace/research/snappymail-source-inspection.md)
- [Reference inventory](../Reverse%20Engineering%20Workspace/research/software-inventory.md)

## Declared contracts

Official protocol and platform documents are indexed separately in [DECLARED-CONTRACTS.md](DECLARED-CONTRACTS.md). They are not runtime observations and do not prove that a reference implements a contract.

## Validation boundary

GitHub Actions validates capture schema and cross-record references. A passing validation means the structured records are internally consistent; it does not establish that every reference behaviour has been investigated. The active research coverage is the [15-facet matrix](REFERENCE-CAPTURE-COVERAGE.md).

The earlier inferred-product-rule register and three-stage product-decision checklist are archived under `Reverse Engineering Workspace/research/archive/legacy-product-inference/`. They are excluded from active reference capture and CI validation.
