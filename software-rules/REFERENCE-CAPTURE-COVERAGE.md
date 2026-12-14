# Reference Software Rules — 15-facet capture coverage

**Assignment:** capture rules from existing software only. This is a research coverage document, not a Simple Mailer product specification.

The Software Rules model distinguishes runtime rules and source-derived rules. Official protocol/specification/API documentation is recorded separately as declared contracts. A source-derived finding is not a runtime observation. A behaviour absent from one reference is not assumed absent from every reference.

## Research boundary: freeze the six captured reference applications

**Owner decision:** do not add, substitute, or begin capturing any additional reference software. The reference set is frozen at these six applications: Smart-Mass-Mailer, Roundcube 1.7.7, JMAP Webmail 1.7.3, Cypht, Iris, and SnappyMail.

From this decision onward, do not start new runtime sessions, source-code investigations, installations, or test workflows for these or other applications merely to close a gap. Use only evidence already captured in the repository from the six-reference set.

For any behaviour not established by the existing captured runtime or source evidence, use a clearly labelled **inferred rule** as the final fallback. Each inference must:
- identify the capability/facet and the exact gap it addresses;
- state that it is inferred, not observed or source-confirmed;
- explain the reasoning from the existing captured evidence and cite authoritative protocol, standards, or platform documentation where relevant;
- state assumptions, confidence, and limitations;
- avoid claiming that any reference application implements the inferred behaviour.

Do not invent provider selection, product policy, or other owner decisions. If a matter cannot responsibly be inferred, record it as an unresolved owner decision rather than adding software or pretending it is known.

This freeze supersedes every earlier work-queue item or “remaining investigation” note that proposes additional reference runtime/source capture. The six existing references and their already captured evidence remain the complete evidence pool.

## Decision: aggregate research coverage must account for all 14 Simple Mailer capabilities

The combined rules from the selected reference applications are expected to cover the agreed Simple Mailer scope in aggregate. The 14 capabilities are: Inbox; individual compose/send; bulk recipient management/import; bulk composition; named subject/body templates; template reuse in individual and bulk composition; drafts; Sent items; provider submission; invalid/duplicate recipient handling; bulk progress and partial-failure reporting; duplicate-send prevention and retry/recovery; suppression/unsubscribe compliance; and minimal send history/status.

Evidence follows this fallback order: **runtime rules first; source-code rules when runtime cannot establish a behaviour; justified inferred rules only when neither runtime nor source can establish it.** This is not a requirement to capture all three evidence types for every capability or facet. A single adequate runtime rule can cover a behaviour. Complementary references are combined; no single reference is expected to implement all Simple Mailer capabilities.

The research is complete only when a 14-row capability-to-evidence map links each capability to the relevant rule IDs, observations and evidence across the reference set, and identifies any genuinely uncovered behaviour. Distinguish missing reference evidence from product decisions that cannot be inferred (for example, provider selection or the exact production suppression/retry policy). Do not call a capability uncovered simply because one reference does not implement it.

## Reference set currently captured

| Reference | Role in research | Runtime evidence | Source-derived evidence |
|---|---|---|---|
| Smart-Mass-Mailer | Focused spreadsheet-driven sequential bulk sender | Happy path, SMTP partial failure, malformed/blank/duplicate imports, mixed rows, restart/resume scenarios | Two source rules |
| Roundcube 1.7.7 | Full webmail client: inbox, read, compose, send, drafts, sent, saved responses | Extensive browser + IMAP/SMTP evidence, failure/recovery, auth/session, responsive/accessibility and cross-cutting probes | Fifteen source rules |
| JMAP Webmail 1.7.3 | Reusable subject/body template manager and picker | Component/browser harness for template create/use/edit-isolation and local persistence; no full JMAP server session | Source inspection exists in research notes; no formal sourceRules yet |
| Cypht (pinned source snapshot) | Independent modular webmail implementation with IMAP/SMTP/JMAP/EWS support | Login, invalid credentials, Home, logout confirmation/termination and responsive UI captured | Six runtime rules and twelve source rules in `captures/cypht.capture.json`; mailbox workflows remain open |
| Iris (pinned source snapshot) | Focused desktop batch sender with document import, templates, SMTP and offline message export | 384 upstream tests passed; local SMTP integration + GUI smoke/screenshot captured | Eleven runtime rules and twelve source rules in `captures/iris.capture.json` |
| SnappyMail (pinned source snapshot) | Independent webmail client and secured RainLoop fork | Not yet executed | Ten formal source rules in `captures/snappymail.capture.json` |

Cypht source: [repository](https://github.com/cypht-org/cypht), commit `3020c01d54dd27d6ed7518d1579dad18ea6294a2`, LGPL-2.1. Iris source: [repository](https://github.com/MarcoLombardoDev/Iris), commit `fd7ddb3f1ba735887be0a403aaea7df7769ddd58`, AGPL-3.0-or-later. SnappyMail source: [repository](https://github.com/the-djmaze/snappymail), commit `0e1f52677e54c3caed7ca70120a22a8e058808d3`, AGPL-3.0. Source captures record exact file/method provenance. Iris's pinned test and GUI workflow has passed; Cypht login/logout/UI runtime workflow passed; mailbox workflows remain unobserved in the frozen evidence. SnappyMail has source-derived evidence only in the frozen capture.

## Facet-by-facet coverage

| Facet | Existing reference evidence | Known evidence limitations (no further capture planned) |
|---|---|---|
| Interface | Roundcube UI, keyboard traversal, responsive geometry, accessibility tree and axe findings; JMAP template picker harness; Cypht login/home/logout states and 390/768/1440 viewport metrics; Iris GUI smoke and screenshots | Compare Cypht and SnappyMail focus, controls, empty/loading/error states and responsive behaviour. Complete human assistive-technology checks where feasible. |
| Behaviour | Roundcube inbox/read/compose/send/drafts/sent/response flows; Smart-Mass-Mailer bulk send; JMAP template reuse; Cypht source paths including special-folder mapping and folder management; Iris import/template/send test cases; SnappyMail message-list/draft/send source | Complete Cypht runtime mail workflows; run SnappyMail against a disposable mailbox and compare message list, draft and send behaviour. |
| Business Rules | Roundcube recipient-required validation and recipient parsing/cap source; Smart-Mass-Mailer import edge cases; Iris parser validation and dedupe source/tests | Capture Cypht recipient validation and compare per-reference differences; exercise Iris parser edge cases from its test suite. |
| Data | JMAP actual browser-local template record; Roundcube message/response source records; Cypht IMAP header/flag source rule; Iris EmailMessage/MIME source/tests | Capture runtime message headers, flags, MIME/attachment structures and actual persisted records in more than one reference. |
| Persistence | Roundcube IMAP Drafts/Sent and saved response persistence; JMAP localStorage; Cypht draft-attachment restore; Iris config/profile/template and local .eml/.msg tests; SnappyMail IMAP APPEND/delete sequencing | Runtime-verify Cypht draft save/reopen and sent copy; exercise SnappyMail draft and Sent persistence; retain Iris config/profile/template and offline-file test evidence. |
| API | Roundcube login/list/unread HTTP exchanges; Cypht form login POST/303 redirect and source handler registrations | Capture additional UI requests and responses for compose, send, draft, folder and settings operations in Cypht and SnappyMail. |
| Messaging | Roundcube SMTP/IMAP happy path, rejection, timeout and ambiguous acceptance; Smart-Mass-Mailer SMTP send/failure; Cypht SMTP/IMAP source; Iris MIME and live local SMTP integration tests; SnappyMail SMTP/IMAP source | Runtime-exercise Cypht and SnappyMail against disposable IMAP/SMTP services; Iris already has local socket-level SMTP integration tests, not external delivery. |
| Identity and Authentication | Roundcube valid/invalid login and session expiry; Cypht valid/invalid app login, logout confirmation and confirmed logout; SnappyMail SASL/IMAP auth source | Capture Cypht session expiry and cookie lifecycle; run SnappyMail mailbox login, invalid credentials and logout. |
| Authorization and Permissions | Roundcube two-account Inbox isolation; Cypht not yet tested | Exercise independent accounts and direct resource access in Cypht; broaden Roundcube tests beyond Inbox listing. |
| Security Controls | Roundcube cookie/CSRF metadata and source checks; Cypht session-cookie source findings | Runtime-check effective cookie flags, CSRF rejection, security headers, input handling and TLS verification in the references. |
| Background Processing | Roundcube draft autosave, keep-alive and refresh; Cypht scheduled-message helper; Iris daemon worker, single SMTP session, delay and cancellation source/tests | Establish Cypht's actual scheduled-send trigger/cadence; inspect Iris's GUI thread/progress behaviour in the live screenshot/test run. |
| Errors and Recovery | Roundcube SMTP/IMAP interruption and SMTP fault matrix; Smart-Mass-Mailer partial failure/restart; Cypht SMTP branches; Iris per-recipient errors, fatal abort and reconnect source/tests | Runtime-check Cypht connection refusal, recipient rejection, DATA failure, timeout and recovery behaviour; Iris test harness currently uses controlled fake SMTP failures. |
| Integrations | Roundcube + GreenMail, Smart-Mass-Mailer + Mailpit, JMAP component harness; Cypht protocol adapters; Iris SMTP transport and optional Outlook COM writer | Run Cypht against isolated IMAP/SMTP test services; Iris's local SMTP tests do not prove external-provider interoperability; Outlook COM remains platform-specific and not exercised on the Linux runner. |
| Configuration | Roundcube effective test config and defaults; Cypht .env/config source and user-config persistence | Capture Cypht effective runtime configuration and compare with source defaults; record config precedence and invalid/missing settings behaviour. |
| Performance and Resource Behaviour | One Roundcube 22-message navigation/resource sample; no comparative profile for other references | Repeat measurements with controlled message counts and multiple runs; capture Cypht and bulk sender resource use. Report distributions and exact environment, not product targets. |

## Declared protocol/platform contracts

The external RFC, W3C and security specifications relevant to these references are indexed separately in [DECLARED-CONTRACTS.md](DECLARED-CONTRACTS.md). They are not evidence that an application implements the contract.

## Governing decision: existing evidence only; inference is the final fallback

The six-reference set is frozen. No further runtime sessions, source inspections, installations, test workflows, or reference applications may be started for this assignment. Earlier work-queue suggestions in this document are historical and are superseded.

For each capability or facet, use this order:

1. **Existing runtime evidence** — use an observation already captured in the repository.
2. **Existing source-derived evidence** — use a source rule already captured when runtime evidence does not establish the behaviour.
3. **Justified inference** — only when neither existing runtime nor existing source evidence establishes the behaviour. Label it as inferred, identify the precise gap, cite the captured evidence and authoritative contracts used in the reasoning, and record assumptions, confidence, and limitations.

A protocol or standards contract can support an inference but must not be presented as proof that a reference application implements it. Do not create an inferred rule to decide an owner-controlled product policy. Record such matters as unresolved owner decisions.

The facet table above is an inventory of existing evidence and limitations, not a queue for further reference investigation. The 14-capability matrix is the place to determine whether the combined evidence and justified inferences adequately account for Simple Mailer's agreed scope.
