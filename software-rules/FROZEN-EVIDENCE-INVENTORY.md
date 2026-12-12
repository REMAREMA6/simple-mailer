# Frozen reference evidence inventory

**Purpose:** authoritative inventory of the evidence already captured for Issue #10. This records the frozen evidence pool; it does not add software, authorize new captures, or turn reference behaviour into Simple Mailer requirements.

## Frozen inventory totals

| Record type | Count | Meaning |
|---|---:|---|
| Reference applications | 6 | Fixed set; no additions |
| Runtime rules | 65 | Behaviours recorded from runtime observations/tests |
| Source-derived rules | 51 | Behaviours/implementation details established by inspecting pinned source |
| Inferred rules | 0 | No inferred rules have been authored in the six reference captures |
| Scenarios | 28 | Scenario definitions across captures |
| Executions | 33 | 31 completed; 2 partial; 0 other status |
| Observations | 107 | Recorded observations, not one-to-one with rules |
| Supporting evidence records | 57 | 37 runtime evidence records and 20 source-artifact records |

**Execution status:** 31 executions are completed and 2 are partial. The partial records are `RC-EXEC-RUN10` and `CYPHT-EXEC-48990999355`; neither is counted as completed.

**Evidence class split:** 37 records are classified `runtime`; 20 are classified `source-artifact`. Evidence types include workflow logs/artifacts, Mailpit API output, source file/revision locators, browser/Playwright artifacts, test/GUI output, performance output and parser output.

**Counting rule:** totals are calculated from the six structured capture JSON files, counting their top-level `runtimeRules`, `sourceRules`, `scenarios`, `executions`, `observations`, and `evidence` arrays. A scenario can have multiple executions; an observation can support multiple rules; an evidence record can support multiple observations/rules. Do not add these categories together as if they were unique events.

## Per-application inventory

| Reference | Runtime | Source | Scenarios | Executions (completed/partial) | Observations | Evidence |
|---|---:|---:|---:|---:|---:|---:|
| [Smart-Mass-Mailer](software-rules/captures/smart-mass-mailer.capture.json) | 11 | 2 | 5 | 8/0 | 14 | 14 |
| [Roundcube Webmail 1.7.7](software-rules/captures/roundcube.capture.json) | 35 | 15 | 15 | 16/1 | 72 | 18 |
| [JMAP Webmail 1.7.3](software-rules/captures/jmap-webmail.capture.json) | 2 | 0 | 2 | 2/0 | 4 | 2 |
| [Cypht](software-rules/captures/cypht.capture.json) | 6 | 12 | 2 | 1/1 | 9 | 10 |
| [Iris](software-rules/captures/iris.capture.json) | 11 | 12 | 4 | 4/0 | 8 | 9 |
| [SnappyMail](software-rules/captures/snappymail.capture.json) | 0 | 10 | 0 | 0/0 | 0 | 4 |

## Detailed capture records

### Smart-Mass-Mailer

- Capture ID: `SMM-2026-12-11-RUN7`; schema: `0.2.0`; created: `2026-12-11T13:17:22Z`.
- Pinned revision: `cd4a6e48eb314732bb20254fd77dd6ecc6c5369f`.
- Capture file blob SHA at inventory time: `2f65a208a6555499b8b1c5035f1ab6de031f721b`.
- Rule counts: 11 runtime; 2 source-derived.

**Runtime rule IDs**

`SMM-RULE-001`, `SMM-RULE-002`, `SMM-RULE-003`, `SMM-RULE-004`, `SMM-RULE-005`, `SMM-RULE-006`, `SMM-RULE-IMPORT-FAILFAST-MIXED`, `SMM-RULE-ADDRESS-PARSER`, `SMM-RULE-BULK-RECOVERY-FAILFAST`, `SMM-RULE-BULK-RECOVERY-RESTART-DUPLICATE`, `SMM-RULE-BULK-RECOVERY-MANUAL-RESUME`

**Source-derived rule IDs**

`SMM-SRC-001`, `SMM-SRC-002`

**Scenarios**

- `SMM-SCENARIO-HAPPY-2-RECIPIENTS` — Import two valid contacts and send one message to each
- `SMM-SCENARIO-SMTP-PARTIAL-FAILURE` — Accept first recipient then inject SMTP rejection for second
- `SMM-SCENARIO-IMPORT-EDGE-CASES` — Blank, malformed and duplicate recipient address import cases
- `SMM-SCENARIO-IMPORT-MIXED-NORMALIZATION-RUN1` — Mixed valid/invalid rows and recipient address parsing
- `SMM-SCENARIO-BULK-RECOVERY-RUN1` — Bulk recovery: later-recipient failure, full restart and manual resume

**Executions**

- `SMM-EXEC-RUN7` — `completed`; scenario `SMM-SCENARIO-HAPPY-2-RECIPIENTS`; [Actions run 48790407395](https://github.com/REMAREMA6/simple-mailer/actions/runs/48790407395).
- `SMM-EXEC-SMTP-FAILURE-RUN22` — `completed`; scenario `SMM-SCENARIO-SMTP-PARTIAL-FAILURE`; [Actions run 48806689253](https://github.com/REMAREMA6/simple-mailer/actions/runs/48806689253); [artifact](https://github.com/REMAREMA6/simple-mailer/actions/runs/48806689253/artifacts/16534848687).
- `SMM-EXEC-SMTP-FAILURE-RUN23` — `completed`; scenario `SMM-SCENARIO-SMTP-PARTIAL-FAILURE`; [Actions run 48807093245](https://github.com/REMAREMA6/simple-mailer/actions/runs/48807093245); [artifact](https://github.com/REMAREMA6/simple-mailer/actions/runs/48807093245/artifacts/16534039669).
- `SMM-EXEC-IMPORT-BLANK-R33` — `completed`; scenario `SMM-SCENARIO-IMPORT-EDGE-CASES`; [Actions run 48809486489](https://github.com/REMAREMA6/simple-mailer/actions/runs/48809486489); [artifact](https://github.com/REMAREMA6/simple-mailer/actions/runs/48809486489/artifacts/16536935162).
- `SMM-EXEC-IMPORT-INVALID-R33` — `completed`; scenario `SMM-SCENARIO-IMPORT-EDGE-CASES`; [Actions run 48809486489](https://github.com/REMAREMA6/simple-mailer/actions/runs/48809486489); [artifact](https://github.com/REMAREMA6/simple-mailer/actions/runs/48809486489/artifacts/16536920140).
- `SMM-EXEC-IMPORT-DUPLICATE-R33` — `completed`; scenario `SMM-SCENARIO-IMPORT-EDGE-CASES`; [Actions run 48809486489](https://github.com/REMAREMA6/simple-mailer/actions/runs/48809486489); [artifact](https://github.com/REMAREMA6/simple-mailer/actions/runs/48809486489/artifacts/16536065858).
- `SMM-EXEC-IMPORT-MIXED-NORMALIZATION-RUN1` — `completed`; scenario `SMM-SCENARIO-IMPORT-MIXED-NORMALIZATION-RUN1`; [Actions run 48966278351](https://github.com/REMAREMA6/simple-mailer/actions/runs/48966278351).
- `SMM-EXEC-BULK-RECOVERY-RUN1` — `completed`; scenario `SMM-SCENARIO-BULK-RECOVERY-RUN1`; [Actions run 48968269541](https://github.com/REMAREMA6/simple-mailer/actions/runs/48968269541).

**Observation IDs**

`SMM-OBS-001`, `SMM-OBS-002`, `SMM-OBS-SMTP-PARTIAL-FAILURE`, `SMM-OBS-SMTP-PARTIAL-FAILURE-REPEAT`, `SMM-OBS-IMPORT-BLANK-EMAIL-R33`, `SMM-OBS-IMPORT-INVALID-EMAIL-R33`, `SMM-OBS-IMPORT-DUPLICATE-EMAIL-R33`, `SMM-OBS-IMPORT-MIXED-NORM-MIXED-INVALID-R1`, `SMM-OBS-IMPORT-MIXED-NORM-WHITESPACE-R1`, `SMM-OBS-IMPORT-MIXED-NORM-MIXED-CASE-R1`, `SMM-OBS-IMPORT-MIXED-NORM-DISPLAY-NAME-R1`, `SMM-OBS-RECOVERY-INITIAL-FAILURE`, `SMM-OBS-RECOVERY-FULL-RESTART-DUPLICATE`, `SMM-OBS-RECOVERY-MANUAL-RESUME`

**Supporting evidence IDs**

`SMM-EV-MAILPIT-JSON` (runtime); `SMM-EV-WORKFLOW-LOG` (runtime); `SMM-EV-SOURCE-CODE` (source-artifact); `SMM-EV-SMTP-FAILURE-ARTIFACT` (runtime); `SMM-EV-SMTP-FAILURE-REPEAT-ARTIFACT` (runtime); `SMM-EV-IMPORT-BLANK-EMAIL-R33` (runtime); `SMM-EV-IMPORT-INVALID-EMAIL-R33` (runtime); `SMM-EV-IMPORT-DUPLICATE-EMAIL-R33` (runtime); `SMM-EV-IMPORT-MIXED-NORM-MIXED-INVALID-R1` (runtime); `SMM-EV-IMPORT-MIXED-NORM-WHITESPACE-R1` (runtime); `SMM-EV-IMPORT-MIXED-NORM-MIXED-CASE-R1` (runtime); `SMM-EV-IMPORT-MIXED-NORM-DISPLAY-NAME-R1` (runtime); `SMM-EV-BULK-RECOVERY-RESTART-ARTIFACT` (runtime); `SMM-EV-BULK-RECOVERY-RESUME-ARTIFACT` (runtime)

**Capture limitations recorded in source JSON**

- Reference target framework is netcoreapp2.0, but the runtime capture used a net8.0 compatibility override because legacy .NET Core 2.0 container images were unavailable.
- EPPlus 4.1.0 emitted a package compatibility warning under net8.0.
- Only one happy-path run with two valid synthetic contacts was executed.
- No invalid address, duplicate, SMTP failure, restart, or large-list scenario was executed.
- The reference does not establish provider HTTP batch limits or durable scheduling.
- Item 10 recovery evidence uses a net8.0 compatibility override for the pinned netcoreapp2.0 reference. The manual resume path depends on operator editing startRow and is not an automatic checkpoint/idempotency feature.

### Roundcube Webmail 1.7.7

- Capture ID: `ROUNDCUBE-1.7.7-RUN2`; schema: `0.2.0`; created: `2026-12-11T13:39:35Z`.
- Pinned revision: `3b774bc6272db5eeb680a802d83eb75d86a6fbb6`.
- Capture file blob SHA at inventory time: `ce55434c5eceff62b8427c3de187d3ddcbb10d7a`.
- Rule counts: 35 runtime; 15 source-derived.

**Runtime rule IDs**

`RC-RULE-LOGIN-001`, `RC-RULE-INBOX-001`, `RC-RULE-MESSAGE-OPEN-001`, `RC-RULE-COMPOSE-001`, `RC-RULE-DRAFT-001`, `RC-RULE-DRAFT-REOPEN-001`, `RC-RULE-RESPONSE-INSERT-001`, `RC-RULE-RECIPIENT-CONTROL-001`, `RC-RULE-READ-FLAG-001`, `RC-RULE-INDIVIDUAL-SEND-001`, `RC-RULE-SENT-LIST-001`, `RC-RULE-INVALID-RECIPIENT-001`, `RC-RULE-DISCARD-CONFIRM-001`, `RC-RULE-SESSION-PERSIST-001`, `RC-RULE-SMTP-FAILURE-RECOVERY`, `RC-RULE-AUTOSAVE-001`, `RC-RULE-INVALID-CREDENTIALS-001`, `RC-RULE-SESSION-EXPIRY-001`, `RC-RULE-SESSION-KEEPALIVE-001`, `RC-RULE-INBOX-EMPTY-001`, `RC-RULE-INBOX-REFRESH-001`, `RC-RULE-IMAP-OUTAGE-RECOVERY-001`, `RC-RULE-SMTP-4XX-5XX-001`, `RC-RULE-SMTP-DATA-REJECTION-001`, `RC-RULE-SMTP-TIMEOUT-001`, `RC-RULE-SMTP-AMBIGUOUS-ACCEPTANCE-001`, `RC-RULE-SMTP-COMPOSER-RETENTION-001`, `RC-RULE-MAILBOX-ISOLATION-CROSSCUT-RUN1`, `RC-RULE-UNAUTHENTICATED-MAIL-ROUTE-CROSSCUT-RUN1`, `RC-RULE-SESSION-COOKIE-ATTRIBUTES-CROSSCUT-RUN1`, `RC-RULE-CONFIG-EFFECTIVE-ENV-CROSSCUT-RUN1`, `RC-RULE-PERIODIC-REFRESH-CROSSCUT-RUN1`, `RC-RULE-PERFORMANCE-22-MESSAGE-SAMPLE-CROSSCUT-RUN1`, `RC-RULE-ACCESSIBILITY-KEYBOARD-AXE-CROSSCUT-RUN1`, `RC-RULE-BUSINESS-RECIPIENT-REQUIRED-001`

**Source-derived rule IDs**

`RC-SRC-READ-001`, `RC-SRC-DRAFT-001`, `RC-SRC-RESP-001`, `RC-SRC-SEND-001`, `RC-SRC-SENT-001`, `RC-SRC-SESSION-001`, `RC-SRC-RECIPIENT-001`, `RC-SRC-CONFIG-001`, `RC-SRC-BUSINESS-001`, `RC-SRC-DATA-002`, `RC-SRC-API-001`, `RC-SRC-IDENTITY-001`, `RC-SRC-AUTHZ-001`, `RC-SRC-ERRORS-001`, `RC-SRC-INTEGRATIONS-001`

**Scenarios**

- `RC-SCENARIO-CORE-UI` — Login, read a message, compose/save a draft, and create a saved response
- `RC-SCENARIO-DRAFT-RESPONSE` — Reopen a draft and reuse a saved response
- `RC-SCENARIO-INDIVIDUAL-SEND` — Open a received message, send an individual message, and verify mailbox state
- `RC-SCENARIO-VALIDATION-PERSISTENCE-RESPONSIVE` — Missing-recipient validation, unsaved-compose discard, new-session persistence and responsive layout
- `RC-SCENARIO-SMTP-OUTAGE-RECOVERY` — Disconnect SMTP service during send, then reconnect and retry
- `RC-SCENARIO-AUTOSAVE-300S` — Leave a populated compose form open beyond the source-declared autosave interval
- `RC-SCENARIO-INVALID-CREDENTIALS` — Reject invalid mailbox credentials
- `RC-SCENARIO-SESSION-EXPIRY` — Expire server-side session after client keep-alive is interrupted
- `RC-SCENARIO-INBOX-EMPTY-ARRIVAL-IMAP-RECOVERY` — Observe empty Inbox, incoming arrival, manual refresh, and IMAP interruption/recovery
- `RC-SCENARIO-SMTP-REJECTIONS-TIMEOUT-AMBIGUOUS-ACCEPTANCE` — Observe SMTP temporary/permanent rejection, DATA failure, timeout, and ambiguous acceptance
- `RC-SCENARIO-DRAFT-LIFECYCLE-RUN6` — Verify draft autosave timing, edit/re-save, reload persistence and deletion
- `RC-SCENARIO-UNSAVED-COMPOSE-CANCEL-RUN6` — Cancel the unsaved-compose discard prompt
- `RC-SCENARIO-SENT-OPEN-RUN1` — Open a sent message and verify its complete contents
- `RC-SCENARIO-CROSSCUTTING-ITEM12-14` — API, authorization, mailbox isolation, security controls, effective configuration, integrations, performance and accessibility
- `RC-SCENARIO-EXPANDED-RUN24` — Expanded 29-scenario Roundcube runtime regression

**Executions**

- `RC-EXEC-RUN2` — `completed`; scenario `RC-SCENARIO-CORE-UI`; [Actions run 48793992606](https://github.com/REMAREMA6/simple-mailer/actions/runs/48793992606).
- `RC-EXEC-RUN10` — `partial`; scenario `RC-SCENARIO-DRAFT-RESPONSE`; [Actions run 48795443769](https://github.com/REMAREMA6/simple-mailer/actions/runs/48795443769).
- `RC-EXEC-RUN21` — `completed`; scenario `RC-SCENARIO-INDIVIDUAL-SEND`; [Actions run 48798843190](https://github.com/REMAREMA6/simple-mailer/actions/runs/48798843190); [artifact](https://github.com/REMAREMA6/simple-mailer/actions/runs/48798843190/artifacts/16529970178).
- `RC-EXEC-RUN26` — `completed`; scenario `RC-SCENARIO-VALIDATION-PERSISTENCE-RESPONSIVE`; [Actions run 48804147895](https://github.com/REMAREMA6/simple-mailer/actions/runs/48804147895); [artifact](https://github.com/REMAREMA6/simple-mailer/actions/runs/48804147895/artifacts/16534690468).
- `RC-EXEC-RUN27` — `completed`; scenario `RC-SCENARIO-SMTP-OUTAGE-RECOVERY`; [Actions run 48807954760](https://github.com/REMAREMA6/simple-mailer/actions/runs/48807954760); [artifact](https://github.com/REMAREMA6/simple-mailer/actions/runs/48807954760/artifacts/16534484736).
- `RC-EXEC-AUTOSAVE-RUN28` — `completed`; scenario `RC-SCENARIO-AUTOSAVE-300S`; [Actions run 48810493361](https://github.com/REMAREMA6/simple-mailer/actions/runs/48810493361).
- `RC-EXEC-AUTH-INVALID-RUN38` — `completed`; scenario `RC-SCENARIO-INVALID-CREDENTIALS`; [Actions run 48816525089](https://github.com/REMAREMA6/simple-mailer/actions/runs/48816525089).
- `RC-EXEC-SESSION-EXPIRY-RUN42` — `completed`; scenario `RC-SCENARIO-SESSION-EXPIRY`; [Actions run 48819380755](https://github.com/REMAREMA6/simple-mailer/actions/runs/48819380755).
- `RC-EXEC-INBOX-IMAP-RUN46` — `completed`; scenario `RC-SCENARIO-INBOX-EMPTY-ARRIVAL-IMAP-RECOVERY`; [Actions run 48828579768](https://github.com/REMAREMA6/simple-mailer/actions/runs/48828579768).
- `RC-EXEC-SMTP-FAULT-MATRIX-RUN7` — `completed`; scenario `RC-SCENARIO-SMTP-REJECTIONS-TIMEOUT-AMBIGUOUS-ACCEPTANCE`; [Actions run 48835236582](https://github.com/REMAREMA6/simple-mailer/actions/runs/48835236582); [artifact](https://github.com/REMAREMA6/simple-mailer/actions/runs/48835236582/artifacts/16550562634).
- `RC-EXEC-DRAFT-LIFECYCLE-RUN6` — `completed`; scenario `RC-SCENARIO-DRAFT-LIFECYCLE-RUN6`; [Actions run 48960482481](https://github.com/REMAREMA6/simple-mailer/actions/runs/48960482481).
- `RC-EXEC-UNSAVED-CANCEL-RUN6` — `completed`; scenario `RC-SCENARIO-UNSAVED-COMPOSE-CANCEL-RUN6`; [Actions run 48960482481](https://github.com/REMAREMA6/simple-mailer/actions/runs/48960482481).
- `RC-EXEC-SENT-OPEN-RUN1` — `completed`; scenario `RC-SCENARIO-SENT-OPEN-RUN1`; [Actions run 48964459502](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964459502).
- `RC-EXEC-CROSSCUTTING-RUN1` — `completed`; scenario `RC-SCENARIO-CROSSCUTTING-ITEM12-14`; [Actions run 48969511142](https://github.com/REMAREMA6/simple-mailer/actions/runs/48969511142).
- `RC-EXEC-CROSSCUTTING-RUN3` — `completed`; scenario `RC-SCENARIO-CROSSCUTTING-ITEM12-14`; [Actions run 48977693527](https://github.com/REMAREMA6/simple-mailer/actions/runs/48977693527).
- `RC-EXEC-CROSSCUTTING-RUN4` — `completed`; scenario `RC-SCENARIO-CROSSCUTTING-ITEM12-14`; [Actions run 48978695866](https://github.com/REMAREMA6/simple-mailer/actions/runs/48978695866).
- `RC-EXEC-RUN24` — `completed`; scenario `RC-SCENARIO-EXPANDED-RUN24`; [Actions run 48993595185](https://github.com/REMAREMA6/simple-mailer/actions/runs/48993595185).

**Observation IDs**

`RC-OBS-LOGIN`, `RC-OBS-LOGIN-HTTP`, `RC-OBS-INBOX`, `RC-OBS-MESSAGE-OPEN`, `RC-OBS-COMPOSE`, `RC-OBS-DRAFT-SAVE`, `RC-OBS-RESPONSE-FORM`, `RC-OBS-IMAP-INTEGRATION`, `RC-OBS-CONTAINER-CONFIG`, `RC-OBS-DRAFT-REOPEN`, `RC-OBS-RESPONSE-INSERT`, `RC-OBS-RECIPIENT-CONTROL`, `RC-OBS-EMPTY-RECIPIENT-VALIDATION`, `RC-OBS-MESSAGE-SHOW`, `RC-OBS-INDIVIDUAL-SEND`, `RC-OBS-SENT-FOLDER`, `RC-OBS-IMAP-MAILBOX-VERIFY`, `RC-OBS-INVALID-RECIPIENT-RUN26`, `RC-OBS-DISCARD-PROMPT-RUN26`, `RC-OBS-SESSION-PERSISTENCE-RUN26`, `RC-OBS-RESPONSIVE-PHONE-RUN26`, `RC-OBS-RESPONSIVE-TABLET-RUN26`, `RC-OBS-SMTP-OUTAGE-RECOVERY-RUN27`, `RC-OBS-AUTOSAVE-RUN28`, `RC-OBS-INVALID-CREDENTIALS-RUN38`, `RC-OBS-SESSION-KEEPALIVE-RUN42`, `RC-OBS-SESSION-EXPIRY-RUN42`, `RC-OBS-SESSION-REAUTH-RUN42`, `RC-OBS-INBOX-EMPTY-RUN46`, `RC-OBS-INBOX-ARRIVAL-RUN46`, `RC-OBS-IMAP-OUTAGE-RUN46`, `RC-OBS-INBOX-ARRIVAL-IMAP-RUN46`, `RC-OBS-SMTP-MAIL-451-RUN7`, `RC-OBS-SMTP-MAIL-550-RUN7`, `RC-OBS-SMTP-RCPT-450-RUN7`, `RC-OBS-SMTP-RCPT-550-RUN7`, `RC-OBS-SMTP-DATA-554-RUN7`, `RC-OBS-SMTP-TIMEOUT-RUN7`, `RC-OBS-SMTP-AMBIGUOUS-ACCEPTANCE-RUN7`, `RC-OBS-SMTP-AMBIGUOUS-DUPLICATE-RUN7`, `RC-OBS-SMTP-COMPOSER-RETAINED-RUN7`, `RC-OBS-SMTP-ACCEPTANCE-LEDGER-RUN7`, `RC-OBS-DRAFT-AUTOSAVE-RUN6`, `RC-OBS-DRAFT-EDIT-RELOAD-RUN6`, `RC-OBS-DRAFT-DELETE-RUN6`, `RC-OBS-UNSAVED-CANCEL-RUN6`, `RC-OBS-SENT-OPEN-RUN1`, `RC-OBS-API-MAIL-LIST-CROSSCUT-RUN1`, `RC-OBS-AUTH-MAILBOX-ISOLATION-CROSSCUT-RUN1`, `RC-OBS-SECURITY-SESSION-COOKIE-CSRF-CROSSCUT-RUN1`, `RC-OBS-CONFIG-EFFECTIVE-CROSSCUT-RUN1`, `RC-OBS-BACKGROUND-REFRESH-CROSSCUT-RUN1`, `RC-OBS-INTEGRATION-BOUNDARY-CROSSCUT-RUN1`, `RC-OBS-PERFORMANCE-22-MESSAGE-CROSSCUT-RUN1`, `RC-OBS-ACCESSIBILITY-KEYBOARD-AXE-CROSSCUT-RUN1`, `RC-OBS-RESPONSIVE-CROSSCUT-RUN1`, `RC-OBS-ORCA-SCREENREADER-ANNOUNCEMENT-RUN1`, `RC-OBS-ORCA-SCREENREADER-ANNOUNCEMENT-RUN3`, `RC-OBS-ORCA-FIREFOX-SCREENREADER-RUN4`, `RC-OBS-BUSINESS-RECIPIENT-REQUIRED-RUN10`, `RC-OBS-RUN24-AUTH`, `RC-OBS-RUN24-API`, `RC-OBS-RUN24-WORKFLOWS`, `RC-OBS-RUN24-PERSISTENCE`, `RC-OBS-RUN24-MESSAGING`, `RC-OBS-RUN24-INTERFACE`, `RC-OBS-RUN24-ERRORS`, `RC-OBS-RUN24-BUSINESS`, `RC-OBS-RUN24-BACKGROUND`, `RC-OBS-RUN24-SECURITY`, `RC-OBS-RUN24-CONFIG`, `RC-OBS-RUN24-INTEGRATION`

**Supporting evidence IDs**

`RC-EV-RUN2` (runtime); `RC-EV-SOURCE` (source-artifact); `RC-EV-RUN10` (runtime); `RC-EV-RUN21` (runtime); `RC-EV-RUN26` (runtime); `RC-EV-RUN27` (runtime); `RC-EV-AUTOSAVE-RUN28` (runtime); `RC-EV-AUTH-RUN38` (runtime); `RC-EV-SESSION-RUN42` (runtime); `RC-EV-INBOX-IMAP-RUN46` (runtime); `RC-EV-SMTP-FAULT-MATRIX-RUN7` (runtime); `RC-EV-DRAFT-LIFECYCLE-RUN6` (runtime); `RC-EV-SENT-OPEN-RUN1` (runtime); `RC-EV-CROSSCUTTING-RUN1` (runtime); `RC-EV-ORCA-SCREENREADER-RUN1` (runtime); `RC-EV-ORCA-SCREENREADER-RUN3` (runtime); `RC-EV-ORCA-FIREFOX-SCREENREADER-RUN4` (runtime); `RC-EV-RUN24` (runtime)

**Capture limitations recorded in source JSON**

- Reference capture remains incomplete; successful happy paths do not establish failure/recovery or all 15 facets.
- GreenMail verifies only local SMTP acceptance and mailbox storage; no external recipient delivery was attempted or measured.
- Only one synthetic mailbox, one seeded Inbox message, one draft, one saved response, one sent message and one desktop viewport were exercised.
- Roundcube canned responses store body text and do not provide a complete subject+body template; a separate template-focused reference is required.
- GitHub Actions artifacts have time-limited retention; the readable runtime report and critical structured evidence should be retained in the repository.
- Item 2 observed the empty Inbox, new arrival after manual refresh, and one IMAP host-unreachable refresh failure followed by recovery. Other IMAP/SMTP error classes, automatic arrival polling and recovery without a user reload remain untested.
- SMTP fault matrix run #7 used a custom isolated sink and a five-second smtp_timeout override; its results do not establish real-provider policies or external delivery.
- Cross-cutting run 48969511142 tested two independent GreenMail mailbox identities, local HTTP cookie metadata, one 65-second refresh interval, one 22-message browser/resource sample and axe-core/browser accessibility-tree output. No actual screen-reader session, HTTPS, CSRF rejection, XSS payload, credential-at-rest or security-header test was performed.
- Orca 46.1 screen-reader session in run 48971301718 launched successfully and received 18 OS-level Tab events; no Roundcube control utterances were captured in Speech Dispatcher output. Manual screen-reader verification remains outstanding.
- Orca follow-up run 48977693527 retained 18 physical Tab events and speech output; no Roundcube control utterances were captured.
- Firefox Nightly + Orca 46.1 run 48978695866 captured document focus and 18 application DOM focus targets but no spoken Roundcube control announcements.

### JMAP Webmail 1.7.3

- Capture ID: `JMAP-TEMPLATE-ITEM8`; schema: `0.2.0`; created: `2026-12-12T11:02:54Z`.
- Pinned revision: `fc7b22a74a50877c984b5e3427fe086a434d0ad0`.
- Capture file blob SHA at inventory time: `f0f8041fae3708b7c840ca42f32f7e07bafaebf1`.
- Rule counts: 2 runtime; 0 source-derived.

**Runtime rule IDs**

`JMAP-RULE-ITEM8-REUSE`, `JMAP-RULE-DATA-001`

**Source-derived rule IDs**

None.

**Scenarios**

- `JMAP-SCENARIO-ITEM8-REUSE` — Reuse one saved template in individual and bulk composition
- `JMAP-SCENARIO-DATA-MODEL` — Inspect the actual persisted template record shape

**Executions**

- `JMAP-EXEC-ITEM8-RUN1` — `completed`; scenario `JMAP-SCENARIO-ITEM8-REUSE`; [Actions run 48966278313](https://github.com/REMAREMA6/simple-mailer/actions/runs/48966278313).
- `JMAP-EXEC-DATA-MODEL-RUN3` — `completed`; scenario `JMAP-SCENARIO-DATA-MODEL`; [Actions run 48986423952](https://github.com/REMAREMA6/simple-mailer/actions/runs/48986423952); [artifact](https://github.com/REMAREMA6/simple-mailer/actions/runs/48986423952/artifacts/16621249330).

**Observation IDs**

`JMAP-OBS-ITEM8-INDIVIDUAL`, `JMAP-OBS-ITEM8-BULK`, `JMAP-OBS-ITEM8-PERSISTENCE`, `JMAP-OBS-DATA-MODEL-001`

**Supporting evidence IDs**

`JMAP-EV-ITEM8-BROWSER` (runtime); `JMAP-EV-ITEM8-DATA` (runtime)

**Capture limitations recorded in source JSON**

- This is a bounded item 8 capture, not a complete JMAP Webmail replication inventory.
- The bulk composition consumer is research-owned; no native JMAP bulk feature is claimed.
- No JMAP server, mailbox, SMTP provider or real recipient was used.

### Cypht

- Capture ID: `CYPHT-SOURCE-2026-12`; schema: `0.2.0`; created: `2026-12-12T15:30:00Z`.
- Pinned revision: `3020c01d54dd27d6ed7518d1579dad18ea6294a2`.
- Capture file blob SHA at inventory time: `56439b2ec5f67d1356ecba4083b8c38a035c1d47`.
- Rule counts: 6 runtime; 12 source-derived.

**Runtime rule IDs**

`CYPHT-RT-LOGIN-ERROR-001`, `CYPHT-RT-HOME-001`, `CYPHT-RT-RESPONSIVE-001`, `CYPHT-RT-LOGOUT-PROMPT-001`, `CYPHT-RT-LOGOUT-COMPLETE-001`, `CYPHT-RT-API-LOGIN-001`

**Source-derived rule IDs**

`CYPHT-SRC-SMTP-TRANSACTION-001`, `CYPHT-SRC-SMTP-CONNECT-001`, `CYPHT-SRC-IMAP-SEARCH-001`, `CYPHT-SRC-IMAP-HEADERS-001`, `CYPHT-SRC-SESSION-001`, `CYPHT-SRC-SESSION-COOKIE-001`, `CYPHT-SRC-SCHEDULE-001`, `CYPHT-SRC-DRAFT-RESTORE-001`, `CYPHT-SRC-USER-CONFIG-001`, `CYPHT-SRC-FOLDERS-SPECIAL-USE-001`, `CYPHT-SRC-FOLDERS-MUTATION-001`, `CYPHT-SRC-FOLDERS-SUBSCRIPTION-001`

**Scenarios**

- `CYPHT-SCENARIO-AUTH-UI` — Application login, home and responsive UI
- `CYPHT-SCENARIO-AUTH-UI-R2` — Completed Cypht application login, logout and responsive UI capture

**Executions**

- `CYPHT-EXEC-48990999355` — `partial`; scenario `CYPHT-SCENARIO-AUTH-UI`; [Actions run 48990999355](https://github.com/REMAREMA6/simple-mailer/actions/runs/48990999355).
- `CYPHT-EXEC-48991613192` — `completed`; scenario `CYPHT-SCENARIO-AUTH-UI-R2`; [Actions run 48991613192](https://github.com/REMAREMA6/simple-mailer/actions/runs/48991613192).

**Observation IDs**

`CYPHT-OBS-LOGIN-ERROR`, `CYPHT-OBS-HOME-LOGIN`, `CYPHT-OBS-RESPONSIVE-390`, `CYPHT-OBS-LOGOUT-PROMPT`, `CYPHT-OBS-LOGIN-ERROR-R2`, `CYPHT-OBS-HOME-LOGIN-R2`, `CYPHT-OBS-HTTP-LOGIN-R2`, `CYPHT-OBS-RESPONSIVE-R2`, `CYPHT-OBS-LOGOUT-R2`

**Supporting evidence IDs**

`CYPHT-EV-SRC-SMTP` (source-artifact); `CYPHT-EV-SRC-IMAP` (source-artifact); `CYPHT-EV-SRC-SESSION` (source-artifact); `CYPHT-EV-SRC-SCHEDULE` (source-artifact); `CYPHT-EV-SRC-CONFIG` (source-artifact); `CYPHT-EV-SRC-DRAFT` (source-artifact); `CYPHT-EV-SRC-IMAP-SETUP` (source-artifact); `CYPHT-EV-RUN-48990999355` (runtime); `CYPHT-EV-RUN-48991613192` (runtime); `CYPHT-EV-SRC-FOLDERS` (source-artifact)

**Capture limitations recorded in source JSON**

- No runtime execution is represented in this capture.
- Source line numbers were not persisted; exact source file and method locations are recorded in evidence locators.
- Cypht is modular and its effective behaviour depends on configured modules, authentication, storage and server settings.
- Only the inspected paths are represented; this is not an exhaustive review of every source file.

### Iris

- Capture ID: `IRIS-SOURCE-2026-12`; schema: `0.2.0`; created: `2026-12-12T16:00:00Z`.
- Pinned revision: `fd7ddb3f1ba735887be0a403aaea7df7769ddd58`.
- Capture file blob SHA at inventory time: `be7d26fcf8686177d8d9015359e1c92d6437b6ef`.
- Rule counts: 11 runtime; 12 source-derived.

**Runtime rule IDs**

`IRIS-RT-IMPORT-001`, `IRIS-RT-CONFIG-001`, `IRIS-RT-SMTP-SESSION-001`, `IRIS-RT-SMTP-BCC-001`, `IRIS-RT-SMTP-ATTACHMENT-001`, `IRIS-RT-SMTP-RECONNECT-001`, `IRIS-RT-SMTP-UNREACHABLE-001`, `IRIS-RT-BULK-CONTROL-001`, `IRIS-RT-GUI-STATE-001`, `IRIS-RT-PERFORMANCE-001`, `IRIS-RT-DOCX-001`

**Source-derived rule IDs**

`IRIS-SRC-IMPORT-001`, `IRIS-SRC-IMPORT-VALIDATION-001`, `IRIS-SRC-CONFIG-LOAD-001`, `IRIS-SRC-CONFIG-SECRET-001`, `IRIS-SRC-MESSAGE-BUILD-001`, `IRIS-SRC-SMTP-CONNECTION-001`, `IRIS-SRC-BULK-SESSION-001`, `IRIS-SRC-BULK-OUTCOME-001`, `IRIS-SRC-GUI-WORKER-001`, `IRIS-SRC-TEMPLATE-PROFILE-001`, `IRIS-SRC-OFFLINE-EXPORT-001`, `IRIS-SRC-PERFORMANCE-001`

**Scenarios**

- `IRIS-SCENARIO-TESTS` — Pinned upstream automated test suite
- `IRIS-SCENARIO-GUI` — Real desktop GUI snapshot
- `IRIS-SCENARIO-PERFORMANCE` — Controlled local SMTP batch-size and resource profile
- `IRIS-SCENARIO-DOCX` — DOCX parser runtime probe

**Executions**

- `IRIS-EXEC-48991344243` — `completed`; scenario `IRIS-SCENARIO-TESTS`; [Actions run 48991344243](https://github.com/REMAREMA6/simple-mailer/actions/runs/48991344243).
- `IRIS-EXEC-GUI-48991344243` — `completed`; scenario `IRIS-SCENARIO-GUI`; [Actions run 48991344243](https://github.com/REMAREMA6/simple-mailer/actions/runs/48991344243).
- `IRIS-EXEC-PERF-48993229443` — `completed`; scenario `IRIS-SCENARIO-PERFORMANCE`; [Actions run 48993229443](https://github.com/REMAREMA6/simple-mailer/actions/runs/48993229443).
- `IRIS-EXEC-DOCX-48993889002` — `completed`; scenario `IRIS-SCENARIO-DOCX`; [Actions run 48993889002](https://github.com/REMAREMA6/simple-mailer/actions/runs/48993889002).

**Observation IDs**

`IRIS-OBS-PARSER-TESTS`, `IRIS-OBS-CONFIG-TESTS`, `IRIS-OBS-SMTP-INTEGRATION`, `IRIS-OBS-BULK-TESTS`, `IRIS-OBS-GUI-TESTS`, `IRIS-OBS-GUI-SCREENSHOTS`, `IRIS-OBS-PERFORMANCE-001`, `IRIS-OBS-DOCX-PARSER-001`

**Supporting evidence IDs**

`IRIS-EV-SRC-PARSERS` (source-artifact); `IRIS-EV-SRC-MAILER` (source-artifact); `IRIS-EV-SRC-CONFIG` (source-artifact); `IRIS-EV-SRC-GUI` (source-artifact); `IRIS-EV-SRC-WRITER` (source-artifact); `IRIS-EV-RUN-48991344243` (runtime); `IRIS-EV-PERF-48993229443` (runtime); `IRIS-EV-DOCX-48993889002` (runtime); `IRIS-EV-SOURCE-PERFORMANCE-001` (source-artifact)

**Capture limitations recorded in source JSON**

- No runtime execution is represented in this initial source capture.
- Source file paths and method names are recorded; exact line numbers are not persisted.
- Iris is a focused desktop batch sender, not a general IMAP webmail client.
- The repository declares AGPL-3.0-or-later; no code is copied into this repository.

### SnappyMail

- Capture ID: `SNAPPYMAIL-SOURCE-2026-12`; schema: `0.2.0`; created: `2026-12-12T16:30:00Z`.
- Pinned revision: `0e1f52677e54c3caed7ca70120a22a8e058808d3`.
- Capture file blob SHA at inventory time: `9751e6e8ff2015a435f8af2255383e1ce642ff5bb`.
- Rule counts: 0 runtime; 10 source-derived.

**Runtime rule IDs**

None.

**Source-derived rule IDs**

`SNAPPY-SRC-SMTP-TRANSPORT-001`, `SNAPPY-SRC-SMTP-AUTH-001`, `SNAPPY-SRC-SMTP-ENVELOPE-001`, `SNAPPY-SRC-IMAP-CONNECT-001`, `SNAPPY-SRC-IMAP-AUTH-001`, `SNAPPY-SRC-MESSAGE-LIST-API-001`, `SNAPPY-SRC-DRAFT-APPEND-001`, `SNAPPY-SRC-SEND-SENT-COPY-001`, `SNAPPY-SRC-ACCOUNT-CREDENTIALS-001`, `SNAPPY-SRC-ACCOUNT-INIT-001`

**Scenarios**

- None recorded.

**Executions**

- None recorded.

**Observation IDs**

None recorded.

**Supporting evidence IDs**

`SNAPPY-EV-SRC-SMTP` (source-artifact); `SNAPPY-EV-SRC-IMAP` (source-artifact); `SNAPPY-EV-SRC-ACCOUNT` (source-artifact); `SNAPPY-EV-SRC-MESSAGES` (source-artifact)

**Capture limitations recorded in source JSON**

- No runtime execution is represented in this capture.
- The inspected application tree is versioned under snappymail/v/0.0.0; source is pinned to repository commit 0e1f52677e54c3caed7ca70120a22a8e058808d3.
- Only relevant SMTP/IMAP/account/message-action paths are represented; the full frontend, settings and plugin surface remain to be reviewed.

## Evidence classification rules

1. **Observed/runtime:** only claims represented by runtime rules and linked observation(s) count as runtime evidence. A successful test run by itself is not a runtime rule unless the capture records the relevant observed behaviour.
2. **Source-confirmed:** only claims represented by source-derived rules and linked source evidence count as source evidence. Source inspection is not a runtime observation, even if a test suite passed.
3. **Inferred:** no inferred rules are currently present in these six capture files. Any later inference used to close a Simple Mailer capability/facet gap must be stored separately, explicitly labelled as inferred, and must not be inserted into a reference application's runtime/source rule arrays.
4. **Execution status:** `partial` remains partial; it must not be counted as a completed capture. Roundcube's initial draft/response execution and Cypht's first auth/UI execution remain partial; later completed executions are separately recorded.
5. **Evidence records:** evidence class/type, origin, locator, retention and limitations determine what a record supports. A source-code locator supports source-derived claims; a workflow log/API response/screenshot/test output supports only the runtime or test claim it actually contains.

## Machine-readable index reconciliation

The six capture JSON files are the primary record. The cross-reference index has been regenerated from all six captures and now reconciles at 65 runtime rules, 51 source-derived rules, and 116 total rules across 15 facets and six references.
