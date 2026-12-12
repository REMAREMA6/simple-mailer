# Reference Software Rules — 15-facet capture coverage

**Assignment:** capture rules from existing software only. This is a research coverage document, not a Simple Mailer product specification.

The Software Rules model distinguishes runtime rules and source-derived rules. Official protocol/specification/API documentation is recorded separately as declared contracts. A source-derived finding is not a runtime observation. A behaviour absent from one reference is not assumed absent from every reference.

## Reference set currently captured

| Reference | Role in research | Runtime evidence | Source-derived evidence |
|---|---|---|---|
| Smart-Mass-Mailer | Focused spreadsheet-driven sequential bulk sender | Happy path, SMTP partial failure, malformed/blank/duplicate imports, mixed rows, restart/resume scenarios | Two source rules |
| Roundcube 1.7.7 | Full webmail client: inbox, read, compose, send, drafts, sent, saved responses | Extensive browser + IMAP/SMTP evidence, failure/recovery, auth/session, responsive/accessibility and cross-cutting probes | Fifteen source rules |
| JMAP Webmail 1.7.3 | Reusable subject/body template manager and picker | Component/browser harness for template create/use/edit-isolation and local persistence; no full JMAP server session | Source inspection exists in research notes; no formal sourceRules yet |
| Cypht (pinned source snapshot) | Independent modular webmail implementation with IMAP/SMTP/JMAP/EWS support | Not yet executed | Nine formal source rules added in `captures/cypht.capture.json` |

Cypht source: [repository](https://github.com/cypht-org/cypht), commit `3020c01d54dd27d6ed7518d1579dad18ea6294a2`, LGPL-2.1. The source capture records exact file and method provenance. Its findings remain unverified until runtime scenarios are executed.

## Facet-by-facet coverage

| Facet | Existing reference evidence | Remaining reference investigation |
|---|---|---|
| Interface | Roundcube UI, keyboard traversal, responsive geometry, accessibility tree and axe findings; JMAP template picker harness | Execute Cypht and another independent webmail UI; compare focus, controls, empty/loading/error states and responsive behaviour. Complete human assistive-technology checks where feasible. |
| Behaviour | Roundcube inbox/read/compose/send/drafts/sent/response flows; Smart-Mass-Mailer bulk send; JMAP template reuse; Cypht source paths | Runtime exercise Cypht's corresponding mail workflows; inspect further reference behaviours where the existing set does not expose a property. |
| Business Rules | Roundcube recipient-required validation and recipient parsing/cap source; Smart-Mass-Mailer import edge cases and duplicate behaviour | Capture Cypht recipient validation and compare per-reference differences; inspect other bulk sender references for additional import and send rules. |
| Data | JMAP actual browser-local template record; Roundcube message/response source records; Cypht IMAP header/flag source rule | Capture runtime message headers, flags, MIME/attachment structures and actual persisted records in more than one reference. |
| Persistence | Roundcube IMAP Drafts/Sent and saved response persistence; JMAP localStorage; Cypht draft-attachment restore and user-config source rules | Runtime-verify Cypht draft save/reopen, sent copy and storage boundaries; inspect and capture Roundcube application database state where accessible. |
| API | Roundcube login/list/unread HTTP exchanges; Cypht handler registrations in source | Capture additional UI requests and responses for compose, send, draft, folder and settings operations; inspect Cypht request/response paths at runtime. |
| Messaging | Roundcube SMTP/IMAP happy path, rejection, timeout and ambiguous acceptance; Smart-Mass-Mailer SMTP send/failure; Cypht SMTP/IMAP source rules | Runtime-exercise Cypht SMTP transaction and IMAP commands; preserve protocol traces and test refusal/timeout variants. |
| Identity and Authentication | Roundcube valid/invalid login and session expiry; Cypht configured-auth delegation and failed-login logging in source | Runtime-check Cypht login, invalid credentials, session continuation/expiry and logout. |
| Authorization and Permissions | Roundcube two-account Inbox isolation; Cypht not yet tested | Exercise independent accounts and direct resource access in Cypht; broaden Roundcube tests beyond Inbox listing. |
| Security Controls | Roundcube cookie/CSRF metadata and source checks; Cypht session-cookie source findings | Runtime-check effective cookie flags, CSRF rejection, security headers, input handling and TLS verification in the references. |
| Background Processing | Roundcube draft autosave, keep-alive and refresh; Cypht scheduled-message helper in source | Establish Cypht's actual scheduled-send trigger/cadence and draft/background activity at runtime; distinguish worker execution from merely present helper code. |
| Errors and Recovery | Roundcube SMTP/IMAP interruption and SMTP fault matrix; Smart-Mass-Mailer partial failure/restart; Cypht SMTP error branches in source | Runtime-check Cypht connection refusal, recipient rejection, DATA failure, timeout and recovery behaviour. |
| Integrations | Roundcube + GreenMail, Smart-Mass-Mailer + Mailpit, JMAP component harness; Cypht protocol adapters in source | Run Cypht against isolated IMAP/SMTP test services; inspect supported adapter boundaries and dependency/configuration interactions. |
| Configuration | Roundcube effective test config and defaults; Cypht .env/config source and user-config persistence | Capture Cypht effective runtime configuration and compare with source defaults; record config precedence and invalid/missing settings behaviour. |
| Performance and Resource Behaviour | One Roundcube 22-message navigation/resource sample; no comparative profile for other references | Repeat measurements with controlled message counts and multiple runs; capture Cypht and bulk sender resource use. Report distributions and exact environment, not product targets. |

## Work now in progress

1. Complete Cypht source review across the 15 facets and execute its real UI against disposable IMAP/SMTP services.
2. Inspect and select another focused bulk-sending reference so the bulk rules are not derived from a single implementation.
3. Add another independent lightweight webmail reference where it contributes evidence beyond Roundcube and Cypht.
4. Extend runtime/source captures for properties still only partially represented in the current reference set.
5. Keep all rules attributed to the exact reference/version and preserve conflicting implementations as separate evidence.

## Scope correction

An earlier local register introduced a third “inferred product rule” stage and owner-decision gates. That was not part of the requested reference-capture assignment. The governing Software Rules repository defines runtime rules and source-derived rules, with declared contracts recorded separately. The old [three-stage register](FACET-STAGE-COVERAGE.md) and [owner-decision list](OWNER-DECISIONS.md) are historical artifacts and are not active acceptance criteria.

No Simple Mailer product rules, provider choices, workflow policies, architecture decisions or implementation requirements are being produced in this research.
