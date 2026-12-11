# Roundcube 1.7.7 — reference property and facet coverage inventory

**Target:** Roundcube Webmail 1.7.7  
**Pinned source:** `roundcube/roundcubemail@3b774bc6272db5eeb680a802d83eb75d86a6fbb6`  
**Runtime:** GitHub Actions + Roundcube Apache container + GreenMail IMAP/SMTP test service + Playwright  
**Safety boundary:** Synthetic test account and messages only; all SMTP delivery remains inside the isolated GreenMail service.

This is the property inventory for the approved reference scope. A status is not a claim of coverage unless supported by retained evidence and an observation record. Source-derived findings are tracked separately and do not count as runtime-captured.

## Status vocabulary

- **Captured:** directly observed at runtime with evidence.
- **Partial:** only part of the property/scenario has been exercised.
- **Not observed:** a planned observation was not obtained.
- **Unknown:** not yet established.
- **Unavailable:** the reference/environment does not expose the property.
- **Conflicting:** independent evidence sources disagree.
- **Source-inferred:** found in source but not confirmed at runtime.
- **Not applicable:** the property does not apply to this reference boundary.
- **Excluded:** deliberately outside the approved scope.

## Feature property inventory

| ID | Required property | Status | Runtime evidence / source note |
|---|---|---|---|
| F-IN-01 | Authenticate a mailbox user and establish a session | Captured | Runs #2 and #19: successful synthetic login and redirect into mail task |
| F-IN-02 | Display the Inbox folder and message list | Captured | Runs #2 and #19: seeded message visible in Inbox |
| F-IN-03 | Receive a message delivered to the IMAP mailbox | Captured | Synthetic message delivered into GreenMail by SMTP, independently confirmed over IMAP, and displayed by Roundcube |
| F-IN-04 | Display sender, subject, date, and message preview | Captured | Run #19: sender, subject and date shown in Inbox row |
| F-IN-05 | Open and render a message | Captured | Run #19: full `_action=show` view rendered subject, sender, date and body |
| F-IN-06 | Mark a message read / set IMAP SEEN state | Captured | Run #21 full `_action=show`; independent IMAP FETCH confirmed `\\Seen`. Row preview selection is distinct from full-message show |
| F-IN-07 | Preserve unread state until opened | Unknown | Needs before/after IMAP flag check |
| F-CM-01 | Open a new compose form | Captured | Runs #2 and #19: compose screen opened |
| F-CM-02 | Enter To recipient, subject, and body | Captured | Run #19: visible tokenized recipient input committed; subject/body entered for synthetic individual send |
| F-CM-03 | Send an individual email | Captured | Run #21: valid visible recipient chip committed, Send completed, and GreenMail independently confirmed RC-SENT-001 in Sent. External delivery not tested |
| F-CM-04 | Reject or report invalid/missing recipient input | Captured | Run #26 RC-11: Roundcube displayed the visible recipient-required dialog and kept compose open |
| F-CM-05 | Show success/failure feedback after send | Captured | Run #27 displayed `SMTP Error (): Connection to server failed.` during a controlled network disconnect; compose remained open. Manual retry after reconnect succeeded and was independently confirmed in Sent over IMAP. |
| F-DR-01 | Save a message as a draft | Captured | Runs #2 and #19: Save Draft produced RC-DRAFT-001 in Drafts |
| F-DR-02 | Autosave draft at configured interval | Source-inferred | Source default is 300 seconds; runtime must confirm actual preference and persistence |
| F-DR-03 | List saved drafts in Drafts folder | Captured | Runs #2 and #19: RC-DRAFT-001 appeared in Drafts |
| F-DR-04 | Reopen a saved draft | Captured | Run #10 restored recipient, subject and body from Drafts |
| F-DR-05 | Edit and re-save a draft | Unknown | Runtime pending |
| F-DR-06 | Preserve draft across browser reload/session | Captured for logout/login | Run #26 RC-13: RC-DRAFT-001 remained in Drafts after logout and new login; browser reload separately not tested |
| F-DR-07 | Delete/discard a draft | Partial | Run #26 RC-12 captured discard confirmation for unsaved compose changes; deletion of a saved Drafts-folder item still untested |
| F-ST-01 | Store sent copy in configured Sent folder | Captured | Run #21: Sent folder UI displayed RC-SENT-001 and independent IMAP search found it in Sent |
| F-ST-02 | Display Sent folder and sent-message list | Captured | Run #19: Sent folder listed RC-SENT-001 and its sender |
| F-ST-03 | Open sent copy and inspect message content | Unknown | Run #26 confirms Sent listing and independent IMAP presence; opening the sent copy still untested |
| F-ST-04 | Distinguish SMTP acceptance from recipient delivery | Unknown | GreenMail only proves local SMTP acceptance |
| F-RS-01 | Open response/template settings | Unknown | Runtime route/UI discovery pending |
| F-RS-02 | Create and name a saved response | Captured | Runs #2, #19 and #21: named saved response created through settings form |
| F-RS-03 | Persist response for the user | Partial | Run #21: response remained selectable after navigating away from settings; underlying database persistence and cross-session retention not inspected |
| F-RS-04 | List and select saved response in composer | Captured | Runs #10 and #19: named response selected from toolbar menu in fresh compose session |
| F-RS-05 | Insert saved response into message body | Captured | Runs #10 and #19: response text inserted into message body; subject remained empty |
| F-RS-06 | Edit inserted content without changing saved response | Unknown | Runtime pending |
| F-RS-07 | Save subject and body together as one complete template | Unavailable / gap | Source form stores name, text, HTML flag; no subject field |
| F-RS-08 | Reuse the same response for individual and bulk composition | Unknown | Roundcube has no bulk-send workflow in approved scope |
| F-BL-01 | Import recipient list | Excluded | Roundcube reference scope is webmail; bulk-send reference is Smart-Mass-Mailer |
| F-BL-02 | Batch and schedule bulk sends | Excluded | Roundcube reference scope is webmail; separate bulk reference |
| F-X-01 | Navigate between Inbox, Drafts, Sent, Compose, Settings | Captured | Runs #19 and #21 navigated through Inbox, Drafts, Sent, Compose and response Settings |
| F-X-02 | Empty/loading/error states | Unknown | Runtime pending |
| F-X-03 | Browser reload and session continuity | Captured for logout/login; reload partial | Run #26 RC-12/13/14: logout/login succeeded; draft and saved response remained available; browser reload not separately tested |
| F-X-04 | Responsive UI at desktop/tablet/mobile viewports | Captured for viewport overflow check | Run #26 RC-15/16: 390px and 768px widths had no horizontal document/body overflow; full visual usability review remains |
| F-X-05 | Keyboard and accessibility semantics of main workflows | Partial | Run #26 RC-15 captured an accessibility snapshot; full keyboard-only and screen-reader conformance remains untested |
| F-X-06 | Attachments and rich-text body handling | Unknown | Secondary to core scope; include if readily observable |
| F-X-07 | Folder creation/special-folder mapping | Unknown | Runtime pending where relevant |

## Expanded runtime evidence — run #27 SMTP outage and recovery

[Run #27](https://github.com/REMAREMA6/simple-mailer/actions/runs/48807954760) disconnected GreenMail from Roundcube's private Docker network during a synthetic send. Roundcube displayed `SMTP Error (): Connection to server failed.`, retained the compose form, then successfully sent after GreenMail was reconnected and Send was manually retried. The Sent-folder UI and independent IMAP verification both confirmed `RC-SMTP-RECOVERED-001`. Readable report: [run-27-smtp-recovery-report.md](../captures/roundcube/run-27-smtp-recovery-report.md); artifact: [16534484736](https://github.com/REMAREMA6/simple-mailer/actions/runs/48807954760/artifacts/16534484736). This proves local GreenMail acceptance only, not external delivery.

## Expanded runtime evidence — run #26

All RC-01 through RC-16 browser scenarios passed in [Actions run #26](https://github.com/REMAREMA6/simple-mailer/actions/runs/48804147895). Readable report: [run-26-report.md](../captures/roundcube/run-26-report.md). Artifact: [16534690468](https://github.com/REMAREMA6/simple-mailer/actions/runs/48804147895/artifacts/16534690468). Independent IMAP verification confirmed the seeded Inbox item as Seen and the draft and sent message in their respective folders. Run #26 also captured missing-recipient validation, unsaved-compose discard confirmation, draft and saved-response persistence after logout/login, and mobile/tablet no-horizontal-overflow metrics.

## Software Rules facet inventory

Review all 15 facets required by the Software Rules methodology. Mark not applicable/excluded only with an explicit boundary explanation.

| Facet | Required property coverage | Status |
|---|---|---|
| Interface | Login, inbox, message view, compose, draft, sent, settings/response screens; responsive/accessibility details | Partial — desktop UI and 390px/768px no-overflow metrics observed; full visual, keyboard and screen-reader review pending |
| Behaviour | Mailbox listing/open/read, compose/send, draft save/reopen, saved responses | Partial — inbox/open/read, compose/send, draft save/reopen and response insertion observed; edit/re-save and failure/recovery paths remain |
| Business Rules | Recipient validation, draft/sent semantics, response required fields, send constraints | Source-inferred + runtime pending |
| Data | Message headers/body/flags, compose fields, response record fields, user records | Source-inferred + runtime pending |
| Persistence | IMAP mailbox storage, sent/draft folders, response storage, session/SQLite state | Partial — IMAP folder state and draft/response persistence across logout/login observed; DB internals and browser reload pending |
| API | HTTP endpoints/actions, request methods and responses for UI operations | Unknown |
| Messaging | IMAP/SMTP protocol exchanges and message acceptance/storage | Unknown |
| Identity and Authentication | Mailbox login, session creation, authentication failure and logout | Partial — successful login and logout/relogin observed; invalid credentials/session expiry pending |
| Authorization and Permissions | Per-mailbox isolation and access to user-specific responses | Unknown |
| Security Controls | Session/cookie handling, CSRF/request protections, credential handling, HTML sanitization | Source-inferred + runtime pending |
| Background Processing | Draft autosave timer and any asynchronous mail/UI work | Source-inferred + runtime pending |
| Errors and Recovery | IMAP/SMTP outage, invalid input, interrupted requests, recovery | Partial — missing-recipient validation, unsaved-compose discard, SMTP connection failure, compose retention and manual retry after reconnect observed; IMAP outage/recovery, SMTP rejection responses and ambiguous-acceptance handling remain pending |
| Integrations | IMAP server, SMTP server, database, browser/runtime dependencies | Source-inferred + runtime pending |
| Configuration | IMAP/SMTP hosts/ports, database, default folders, autosave, editor settings | Source-inferred + runtime pending |
| Performance and Resource Behaviour | Startup, mailbox list/message view latency, autosave/send duration, resource use under the tested fixture | Unknown |

## Runtime scenario ledger

| Scenario ID | Scenario | Status |
|---|---|---|
| RC-01 | Login and establish session | Captured |
| RC-02 | Seeded message appears in Inbox | Captured |
| RC-03 | Open seeded message and inspect read flag | Captured — full-message show plus independent IMAP `\\Seen` verification passed |
| RC-04 | Compose message and save draft | Captured |
| RC-05 | Draft appears in Drafts and can be reopened | Captured |
| RC-06 | Create named saved response and insert into compose body | Captured |
| RC-07 | Reopen saved draft and verify fields restored | Captured |
| RC-08 | Select saved response and insert into fresh compose body | Captured |
| RC-09 | Send individual message and verify local SMTP/IMAP Sent copy | Captured — browser send and independent GreenMail IMAP Sent-copy verification passed; external delivery not tested |
| RC-10 | Invalid/missing recipient validation | Captured — run #26 |
| RC-11 | Controlled SMTP failure and visible result | Captured — run #27 showed connection error and retained compose form |
| RC-12 | Controlled IMAP interruption and recovery | Planned |
| RC-14 | Desktop/tablet/mobile responsive comparison | Captured for 390px/768px overflow metrics; full usability review pending |
| RC-15 | Database before/after snapshots for drafts/responses | Planned |

### Latest run update (2026-12-11)

- Run #19 browser scenarios passed, including full-message show, individual send UI flow and Sent-folder listing: https://github.com/REMAREMA6/simple-mailer/actions/runs/48798447152
- The earlier verifier failed due to an undefined local variable in the harness; the corrected verifier passed in run #21 and confirmed INBOX `\\Seen`, Drafts and Sent copies independently.
- Run #19 artifact: https://github.com/REMAREMA6/simple-mailer/actions/runs/48798447152/artifacts/16529148250

## Completeness rule

This reference capture is **not complete** until every required in-scope property has either runtime evidence or a justified status with a source-derived rule where runtime observation is genuinely unavailable. Source-inferred items do not count as runtime-captured. Excluded properties are not completeness gaps, but must remain explicitly outside the boundary. The full subject-and-body template requirement is currently a known reference gap and must not be presented as covered by Roundcube canned responses.
