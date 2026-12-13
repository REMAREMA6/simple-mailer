# Reference Software Rules — consolidated by facet

**Purpose:** A practical index of rules captured from the pinned reference applications. Every rule remains attributed to its original implementation and revision. This is reference evidence for later system design; it is not a Simple Mailer product specification.

- Runtime rules describe behaviour observed during controlled execution.
- Source-derived rules describe implementation behaviour established by inspecting the pinned source.
- Protocol and platform contracts are catalogued separately in [DECLARED-CONTRACTS.md](DECLARED-CONTRACTS.md).
- Conflicting or different behaviours are deliberately preserved under their respective references. They are not resolved into a product decision here.

**Current index:** 65 runtime rules + 61 source-derived rules = 126 reference rules across 6 pinned applications.

## 1. Interface

### Runtime-observed rules

#### `RC-RULE-INBOX-001` — Roundcube Webmail

After successful login with one message in the mailbox, the Inbox list displays the seeded message's sender and subject and shows one message in the list.

- Trigger: Load the mail task after login.
- Observations: `RC-OBS-INBOX`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: One synthetic message and one desktop viewport were tested.

#### `RC-RULE-COMPOSE-001` — Roundcube Webmail

The tested new-message compose screen exposes From, To, Subject and message-body controls, plus Save, Attach, Signature, Responses and Spell toolbar actions and a message-options panel.

- Trigger: Open Compose.
- Observations: `RC-OBS-COMPOSE`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Only visible controls at one desktop viewport were captured.

#### `RC-RULE-RECIPIENT-CONTROL-001` — Roundcube Webmail

The rendered compose form uses a visible tokenized input nested under #compose_to and a separate hidden textarea #_to for form serialization; filling the hidden textarea alone does not establish a valid recipient for the send action.

- Trigger: Inspect compose form DOM and attempt send after populating hidden textarea only.
- Observations: `RC-OBS-RECIPIENT-CONTROL`, `RC-OBS-EMPTY-RECIPIENT-VALIDATION`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: DOM-specific to the tested skin/version; corrected visible-input workflow is pending.

#### `RC-RULE-SENT-LIST-001` — Roundcube Webmail

After the tested individual send, the Sent folder displayed the sent message subject RC-SENT-001; independent IMAP search found the same subject in the Sent mailbox.

- Trigger: Open Sent after a successful individual send.
- Observations: `RC-OBS-SENT-FOLDER`, `RC-OBS-IMAP-MAILBOX-VERIFY`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: One sent message in one synthetic mailbox was tested.

#### `RC-RULE-INBOX-EMPTY-001` — Roundcube Webmail

When the INBOX contains no messages, Roundcube displays 'The list is empty.' and 'Mailbox is empty' with zero message rows.

- Trigger: Load the INBOX after all messages have been removed.
- Observations: `RC-OBS-INBOX-EMPTY-RUN46`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Observed for the synthetic INBOX in the tested Roundcube configuration.

#### `RC-RULE-ACCESSIBILITY-KEYBOARD-AXE-CROSSCUT-RUN1` — Roundcube Webmail

Thirty Tab focus steps and the Chromium accessibility tree were captured. Axe-core reported six violation categories in the tested desktop Inbox: aria-command-name, aria-required-parent, color-contrast, link-name, list and meta-viewport.

- Trigger: Traverse the Inbox with keyboard focus and run axe-core WCAG 2.1 A/AA rules.
- Observations: `RC-OBS-ACCESSIBILITY-KEYBOARD-AXE-CROSSCUT-RUN1`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: No actual screen-reader session or auditory output was captured; automated violations need individual review.

#### `CYPHT-RT-RESPONSIVE-001` — Cypht

In the tested Cypht Home state, a 390px viewport renders a 700px document/body scroll width, while 768px and 1440px viewports match their viewport widths without horizontal overflow.

- Trigger: Measure document and body scroll widths at the three captured viewport sizes.
- Observations: `CYPHT-OBS-RESPONSIVE-390`, `CYPHT-OBS-RESPONSIVE-R2`
- Capture: [cypht.capture.json](software-rules/captures/cypht.capture.json)
- Limits: Only the Home view and exact tested widths are covered.

#### `CYPHT-RT-LOGOUT-PROMPT-001` — Cypht

Selecting the Logout control opens a confirmation dialog with explicit 'Yes, log me out' and 'No, go back' actions; the tested dialog also contains a password field.

- Trigger: Select Logout from the authenticated Home view.
- Observations: `CYPHT-OBS-LOGOUT-PROMPT`, `CYPHT-OBS-LOGOUT-R2`
- Capture: [cypht.capture.json](software-rules/captures/cypht.capture.json)
- Limits: The confirm action was not selected in this partial run.

#### `IRIS-RT-GUI-STATE-001` — Iris — Email Sender

The pinned screenshot generator launches the actual Tk application and renders Processing, Configuration and Log tabs at 1280x1024.

- Trigger: Run the screenshot generator under Xvfb.
- Observations: `IRIS-OBS-GUI-TESTS`, `IRIS-OBS-GUI-SCREENSHOTS`
- Capture: [iris.capture.json](software-rules/captures/iris.capture.json)
- Limits: Static screenshots and automated smoke tests do not establish full accessibility.

### Source-derived rules

#### `RC-SRC-RECIPIENT-001` — Roundcube Webmail

The Elastic skin transforms the original recipient field into a visible tokenized input with recipient chips and retains the original field as the serialized form value. Comma, semicolon and space separators commit parsed addresses; Enter commits only when autocomplete is not visible.

- Source finding: Inspected skins/elastic/ui.js recipient_input() and recipient_input_parser() at the pinned commit. Runtime DOM observation independently identified the visible input and hidden textarea, while the corrected comma-commit interaction is still pending.
- Source evidence: `RC-EV-SOURCE`
- Runtime verification state: unverified
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Behaviour is specific to the Elastic skin implementation and must be confirmed with the corrected runtime test.

#### `IRIS-SRC-GUI-WORKER-001` — Iris — Email Sender

The GUI starts batch sending in a daemon thread, passes a per-recipient result callback and cancellation predicate to the mailer, removes successfully sent recipients from the displayed list, and schedules progress/completion updates back onto the UI thread.

- Source finding: IrisApp._start_send snapshots settings/template/recipients, starts a named daemon thread, and uses run_on_ui for row removal, progress and final result updates.
- Source evidence: `IRIS-EV-SRC-GUI`
- Runtime verification state: unverified
- Capture: [iris.capture.json](software-rules/captures/iris.capture.json)
- Limits: Source-derived only; not evidence of a Simple Mailer requirement.

#### `JMAP-SRC-TEMPLATE-MANAGEMENT-001` — JMAP Webmail template components

The template manager exposes create, edit, delete, duplicate, favourite and search operations, with a confirmation step before deletion.

- Source locations: `components/templates/template-manager-modal.tsx::TemplateManagerModal`.
- Source evidence: `JMAP-EV-SOURCE-INSPECTION`, pinned revision `fc7b22a74a50877c984b5e3427fe086a434d0ad0`.
- Verification: source-derived only; the browser runtime capture did not exercise the full manager CRUD surface.

#### `JMAP-SRC-TEMPLATE-PICKER-001` — JMAP Webmail template components

The template picker exposes search, category, favourite and recent filters; selecting a template with placeholders opens a fill-in step before insertion.

- Source locations: `components/templates/template-picker.tsx::TemplatePicker`; `components/templates/placeholder-fill-modal.tsx::PlaceholderFillModal`.
- Source evidence: `JMAP-EV-SOURCE-INSPECTION`.
- Runtime link: `JMAP-RULE-ITEM8-REUSE` verifies picker selection and the placeholder prompt in the bounded component harness.
- Limitation: no complete authenticated JMAP Webmail session was captured.


## 2. Behaviour

### Runtime-observed rules

#### `SMM-RULE-001` — Smart-Mass-Mailer

For the tested workbook scenario, the application emits one separate SMTP message per valid recipient row, with only that row's address in the message To field.

- Trigger: The console application processes a valid recipient row.
- Observations: `SMM-OBS-001`
- Capture: [smart-mass-mailer.capture.json](software-rules/captures/smart-mass-mailer.capture.json)
- Limits: Bounded to the two-row happy-path scenario; does not establish invalid or duplicate address behaviour.

#### `SMM-RULE-002` — Smart-Mass-Mailer

For the tested configuration, recipient messages are sent sequentially; the application reports per-recipient completion and a final completion line, with a configured delay between messages.

- Trigger: The application processes the recipient list.
- Observations: `SMM-OBS-002`
- Capture: [smart-mass-mailer.capture.json](software-rules/captures/smart-mass-mailer.capture.json)
- Limits: The test does not establish persistent scheduling, restart recovery, or provider-side scheduled delivery.

#### `SMM-RULE-003` — Smart-Mass-Mailer

In the tested two-recipient scenario with a 50ms configured delay, the console displayed an estimated duration of 00:00:00.1500000 and appended the label 'hours'.

- Trigger: Application startup before recipient processing.
- Observations: `SMM-OBS-002`
- Capture: [smart-mass-mailer.capture.json](software-rules/captures/smart-mass-mailer.capture.json)
- Limits: This records the displayed value only; the off-by-one calculation is separately source-derived.

#### `SMM-RULE-006` — Smart-Mass-Mailer

When two workbook rows contained the same valid email address, Smart-Mass-Mailer sent two separate messages to that address and completed successfully. No duplicate-address suppression was observed.

- Trigger: The sequential send loop processes multiple rows with the same valid email address.
- Observations: `SMM-OBS-IMPORT-DUPLICATE-EMAIL-R33`
- Capture: [smart-mass-mailer.capture.json](software-rules/captures/smart-mass-mailer.capture.json)
- Limits: Only two identical addresses were tested; normalization/case/whitespace equivalence was not tested.

#### `SMM-RULE-ADDRESS-PARSER` — Smart-Mass-Mailer

In the tested runtime, surrounding whitespace is removed from the emitted recipient address, mixed-case spelling is preserved, and display-name syntax is parsed into a display name and address.

- Trigger: The imported recipient string is passed to MailMessage.To.Add.
- Observations: `SMM-OBS-IMPORT-MIXED-NORM-WHITESPACE-R1`, `SMM-OBS-IMPORT-MIXED-NORM-MIXED-CASE-R1`, `SMM-OBS-IMPORT-MIXED-NORM-DISPLAY-NAME-R1`
- Capture: [smart-mass-mailer.capture.json](software-rules/captures/smart-mass-mailer.capture.json)
- Limits: Observed parser behaviour, not an application-level normalization routine; exact framework behaviour may differ on original .NET Core 2.0.

#### `RC-RULE-MESSAGE-OPEN-001` — Roundcube Webmail

Selecting the tested Inbox row opens a message view showing the message subject, sender, date and body, with message actions including reply, forward, delete and mark.

- Trigger: Select an Inbox message row.
- Observations: `RC-OBS-MESSAGE-OPEN`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Read/unread flag transition was not independently measured in run #2.

#### `RC-RULE-DRAFT-001` — Roundcube Webmail

In the tested flow, entering a recipient, subject and body and activating Save Draft results in an item with the entered subject appearing in the Drafts folder.

- Trigger: Activate Save Draft in a populated compose form.
- Observations: `RC-OBS-DRAFT-SAVE`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Reopen restoration was confirmed in a later partial execution, not this initial execution.

#### `RC-RULE-DRAFT-REOPEN-001` — Roundcube Webmail

Selecting a saved item from the Drafts folder reopens the compose form with the stored recipient, subject and body restored.

- Trigger: Open a draft using the Drafts folder row compose/reopen action.
- Observations: `RC-OBS-DRAFT-REOPEN`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Cross-session persistence was not tested.

#### `RC-RULE-RESPONSE-INSERT-001` — Roundcube Webmail

A previously saved named response remains selectable after navigating away from its settings screen; selecting it in a fresh compose session inserts its saved text into the message body while leaving the subject empty.

- Trigger: Select a named saved response from the compose toolbar Insert a response popup.
- Observations: `RC-OBS-RESPONSE-INSERT`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: The response is body-only and does not prefill a subject.

#### `RC-RULE-DISCARD-CONFIRM-001` — Roundcube Webmail

When the user logs out with unsent compose changes, Roundcube displays a confirmation asking whether to discard; selecting Discard allows logout to continue.

- Trigger: Click Logout with unsaved compose changes.
- Observations: `RC-OBS-DISCARD-PROMPT-RUN26`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Cancel branch was not tested.

#### `RC-RULE-SMTP-COMPOSER-RETENTION-001` — Roundcube Webmail

After the tested MAIL FROM, RCPT TO, DATA, timeout and lost-final-ack failures, the compose form remained open with the original recipient and subject, allowing a deliberate correction or retry.

- Trigger: An SMTP submission attempt fails before Roundcube completes its success path.
- Observations: `RC-OBS-SMTP-COMPOSER-RETAINED-RUN7`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Only the tested desktop composer and injected failures were observed.

#### `JMAP-RULE-ITEM8-REUSE` — JMAP Webmail template components

The pinned template picker/store can populate both an individual composition consumer and a bulk composition consumer from the same saved template; current-message edits do not mutate the saved template, and template selection does not alter the bulk recipient list.

- Trigger: User selects the saved template from either composition context.
- Observations: `JMAP-OBS-ITEM8-INDIVIDUAL`, `JMAP-OBS-ITEM8-BULK`
- Capture: [jmap-webmail.capture.json](software-rules/captures/jmap-webmail.capture.json)
- Limits: Bulk consumer is research-owned; no native JMAP bulk-send feature or real sending was tested.

#### `CYPHT-RT-HOME-001` — Cypht

After successful application login with no mail sources configured, Cypht renders a Home view with protocol-source setup prompts and navigation for mail folders and functions including Compose, Drafts, Sent and Scheduled.

- Trigger: Submit valid synthetic application credentials with zero IMAP/JMAP/EWS/SMTP sources configured.
- Observations: `CYPHT-OBS-HOME-LOGIN`, `CYPHT-OBS-HOME-LOGIN-R2`
- Capture: [cypht.capture.json](software-rules/captures/cypht.capture.json)
- Limits: This captures the no-source setup state, not mailbox behaviour.

#### `IRIS-RT-IMPORT-001` — Iris — Email Sender

In the tested build, recipient extraction accepts TXT, CSV, XLSX, legacy XLS and PDF fixtures; it handles swapped table columns, ignores empty/no-address rows, normalizes addresses and removes duplicates while keeping the first occurrence.

- Trigger: Run parser tests against synthetic fixture files.
- Observations: `IRIS-OBS-PARSER-TESTS`
- Capture: [iris.capture.json](software-rules/captures/iris.capture.json)
- Limits: DOCX parser path is source-visible but not runtime-covered by a fixture in this run.

#### `IRIS-RT-DOCX-001` — Iris — Email Sender

In the tested pinned build, the DOCX parser extracts valid addresses from table cells without relying on a fixed email column, excludes an invalid address, and removes a duplicate while retaining the first occurrence.

- Trigger: Parse a synthetic DOCX table containing a header, valid, invalid, duplicate and second valid row.
- Observations: `IRIS-OBS-DOCX-PARSER-001`
- Capture: [iris.capture.json](software-rules/captures/iris.capture.json)
- Limits: Only the generated table structure and address cases are covered.

### Source-derived rules

#### `SMM-SRC-001` — Smart-Mass-Mailer

The source calculates the remaining row count as endRow minus startRow even though the processing loop includes both endpoints; for a two-row test this undercounts the remaining rows by one. The printed estimate is also followed by the literal label 'hours' although the value is formatted as a TimeSpan.

- Source finding: SmartMassMailer.cs sets mailsLeft to workSheet.Dimension.End.Row - startRow, multiplies that count by delay + 100ms, then prints the TimeSpan followed by the word hours. The run processed two rows but printed 00:00:00.1500000 hours with a 50ms delay.
- Source evidence: `SMM-EV-SOURCE-CODE`
- Runtime verification state: runtime-supported
- Capture: [smart-mass-mailer.capture.json](software-rules/captures/smart-mass-mailer.capture.json)
- Limits: This is a defect in the reference's displayed estimate, not a requirement for Simple Mailer.

#### `SMM-SRC-002` — Smart-Mass-Mailer

The inspected send loop contains no explicit catch/retry/checkpoint logic around SmtpClient.Send; the source therefore does not define a recovery path in the inspected flow.

- Source finding: The inspected Main loop calls SendEmail synchronously and does not wrap the call in a visible try/catch or persist recipient progress. This is a source-level observation only; exception propagation and process termination were not tested.
- Source evidence: `SMM-EV-SOURCE-CODE`
- Runtime verification state: runtime-supported
- Capture: [smart-mass-mailer.capture.json](software-rules/captures/smart-mass-mailer.capture.json)
- Limits: Invalid-address and SMTP-failure scenarios were not executed. Runtime confirmed termination on a controlled second-recipient SMTP 451 rejection; restart/idempotency remains untested.

#### `RC-SRC-READ-001` — Roundcube Webmail

The inspected message-show action contains handling for messages not yet marked SEEN and updates the message read state in the show flow.

- Source finding: Source inspection of program/actions/mail/show.php identifies the branch that marks a message SEEN. Runtime IMAP flags were not checked in run #2.
- Source evidence: `RC-EV-SOURCE`
- Runtime verification state: unverified
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Requires an IMAP before/after flag check in a later runtime run.

#### `IRIS-SRC-IMPORT-001` — Iris — Email Sender

The parser dispatches by file extension to PDF, XLSX/XLSM, XLS, DOCX, CSV or TXT handlers. Tabular extraction searches each row for a valid address rather than assuming a fixed email column, derives the company from another non-empty cell, and scans every worksheet in workbook handlers.

- Source finding: The parser defines SUPPORTED_EXTENSIONS and dispatches in extract_from_file. extract_from_rows searches cells for an email and then selects a non-empty non-email cell as company. XLSX/XLS handlers iterate every sheet and deduplicate the combined results.
- Source evidence: `IRIS-EV-SRC-PARSERS`
- Runtime verification state: unverified
- Capture: [iris.capture.json](software-rules/captures/iris.capture.json)
- Limits: Source-derived only; not evidence of a Simple Mailer requirement.

#### `CYPHT-SRC-FOLDERS-MUTATION-001` — Cypht

Folder create, rename and delete handlers require an existing authenticated mailbox. Successful mutations invalidate the relevant folder-list cache; failures produce a user-visible failure message.

- Source finding: The pinned folder handlers check mailbox existence and authentication before mutation, clear folder-list cache keys after success, and emit failure messages otherwise.
- Source evidence: `CYPHT-EV-SRC-FOLDERS`
- Runtime verification state: unverified
- Capture: [cypht.capture.json](software-rules/captures/cypht.capture.json)
- Limits: Source-derived only; runtime mutation outcomes have not yet been exercised.


#### `JMAP-SRC-TEMPLATE-APPLY-001` — JMAP Webmail template components

In new-compose mode, selecting a template substitutes values into subject and body and applies stored default To/Cc/Bcc values when present. In reply/forward modes, the filled template body is prepended to the existing body while subject and recipients are left unchanged; a template sender identity is selected when specified.

- Source location: `components/email/email-composer.tsx::handleTemplateSelect`.
- Source evidence: `JMAP-EV-SOURCE-INSPECTION`.
- Runtime link: `JMAP-RULE-ITEM8-REUSE` verifies subject/body insertion and edit isolation for the tested individual and bulk consumers.
- Limitation: reply/forward mode and optional default recipients/sender identity remain source-only.

#### `JMAP-SRC-TEMPLATE-PLACEHOLDERS-001` — JMAP Webmail template components

Template utilities extract `{{name}}` variables, preserve unresolved variables when no value is supplied, strip HTML from replacement values using DOMPurify, and supply date/day-of-week and sender-name autofill values where available; recipient name/company placeholders require supplied context values.

- Source locations: `lib/template-utils.ts::extractTemplateVariables` and substitution helpers; `components/templates/placeholder-fill-modal.tsx`.
- Source evidence: `JMAP-EV-SOURCE-INSPECTION`.
- Runtime link: `JMAP-RULE-ITEM8-REUSE` covers skip, blank, partial and full placeholder inputs.
- Limitation: date/day-of-week and sender autofill details remain source-derived only.

#### `JMAP-SRC-TEMPLATE-IMPORT-EXPORT-001` — JMAP Webmail template components

The settings UI exports templates as JSON and imports JSON files up to 1 MiB; the import utility validates JSON/type/version/array shape and sanitizes textual fields while reporting invalid entries.

- Source locations: `components/settings/template-settings.tsx`; `lib/template-utils.ts`.
- Source evidence: `JMAP-EV-SOURCE-INSPECTION`.
- Limitation: import/export and invalid-file UI outcomes were not covered by the browser runtime capture.

#### `JMAP-SRC-TEMPLATE-SEARCH-001` — JMAP Webmail template components

Template-manager search filters by template name, subject and category; it does not search the body field.

- Source locations: `components/templates/template-manager-modal.tsx::filterTemplates`; `lib/template-utils.ts::filterTemplates`.
- Source evidence: `JMAP-EV-SOURCE-INSPECTION`.
- Limitation: no runtime search matrix was captured.


## 3. Business Rules

### Runtime-observed rules

#### `RC-RULE-BUSINESS-RECIPIENT-REQUIRED-001` — Roundcube Webmail

The compose send action is rejected before SMTP submission when no recipient is serialized; Roundcube displays 'Please enter at least one recipient' and leaves the compose form open.

- Trigger: User activates Send while the serialized recipient field is empty.
- Observations: `RC-OBS-BUSINESS-RECIPIENT-REQUIRED-RUN10`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: This is one required-recipient rule only; it does not establish the complete recipient-validation policy or the configurable recipient cap.

### Source-derived rules

#### `RC-SRC-BUSINESS-001` — Roundcube Webmail

Roundcube parses To/Cc/Bcc using its email input parser, rejects invalid parsed addresses for non-draft submissions, and enforces max_recipients only when the configured value is greater than zero; when To is empty it promotes Cc to To, otherwise uses an undisclosed-recipients group.

- Source finding: Source inspection of program/include/rcmail_sendmail.php at the pinned revision shows recipient parsing, invalid-address handling, conditional max_recipients enforcement and To/Cc fallback. Runtime missing-recipient validation and SMTP sending are separately captured; the configurable recipient-cap boundary and malformed-address UI response have not been exhaustively exercised.
- Source evidence: `RC-EV-SOURCE`
- Runtime verification state: unverified
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: The max_recipients default is zero; provider SMTP/API limits remain separate and are not inferred from this setting. Source-derived branch behaviour is not runtime confirmation.

#### `IRIS-SRC-IMPORT-VALIDATION-001` — Iris — Email Sender

Email addresses are normalized by trimming whitespace and angle brackets and removing a leading mailto: prefix; validity uses a full-string regular-expression match. Recipient construction rejects invalid addresses, cleans company text, falls back to a company label derived from the address domain when no company is found, truncates company names to 120 characters, and removes duplicates case-insensitively while preserving the first occurrence.

- Source finding: normalize_email, is_valid_email, _make_recipient and dedupe implement the described transformation sequence. The exact expression and first-occurrence behavior are visible in the pinned source.
- Source evidence: `IRIS-EV-SRC-PARSERS`
- Runtime verification state: unverified
- Capture: [iris.capture.json](software-rules/captures/iris.capture.json)
- Limits: Source-derived only; not evidence of a Simple Mailer requirement.



#### `JMAP-SRC-TEMPLATE-VALIDATION-001` — JMAP Webmail template components

The template form requires a non-empty name with a maximum length of 200 characters, splits optional recipient lists on commas, and passes the resulting values to the save callback.

- Source location: `components/templates/template-form.tsx::TemplateForm`.
- Source evidence: `JMAP-EV-SOURCE-INSPECTION`.
- Limitation: source-derived only; runtime form validation and recipient parsing were not independently captured.


## 4. Data

### Runtime-observed rules

#### `JMAP-RULE-DATA-001` — JMAP Webmail template components

For the tested template-store flow, the pinned JMAP Webmail template store persists each template as a structured object containing id, name, subject, body, category, isFavorite, createdAt and updatedAt fields under the browser-local template-storage key.

- Trigger: A template is created and persisted by the template store.
- Observations: `JMAP-OBS-DATA-MODEL-001`
- Capture: [jmap-webmail.capture.json](software-rules/captures/jmap-webmail.capture.json)
- Limits: The test is limited to the synthetic browser-local store record; it does not establish server-side persistence, cross-device sync, or a universal schema for all template consumers.

### Source-derived rules

#### `RC-SRC-RESP-001` — Roundcube Webmail

Roundcube's saved response edit/save handlers persist a name, response data and HTML-mode flag; the response editor does not include a subject field, so the built-in saved response is not a complete subject-and-body email template.

- Source finding: program/actions/settings/response_edit.php renders name and text controls; response_save.php stores name/data/is_html; response_get.php inserts the saved response into the compose body. The runtime form screenshot also shows only Name and body editor.
- Source evidence: `RC-EV-SOURCE`
- Runtime verification state: unverified
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Source confirms the inspected built-in response feature; does not establish that no separate extension/plugin can add full templates.

#### `RC-SRC-DATA-002` — Roundcube Webmail

A saved response record contains id, name, data and is_html; the save handler requires non-empty name and text, washes HTML content before persistence, and updates or inserts the per-user response record.

- Source finding: Source inspection of program/actions/settings/response_save.php and program/actions/settings/response_edit.php at the pinned revision shows the fields, required checks, HTML wash call and insert/update branches. The runtime response editor showed name and body fields; no subject field is provided by the built-in feature.
- Source evidence: `RC-EV-SOURCE`
- Runtime verification state: unverified
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Source-derived structure is not a full subject-and-body email template; do not infer a subject field or plugin behaviour.

#### `CYPHT-SRC-IMAP-HEADERS-001` — Cypht

The IMAP header retrieval method requests FLAGS, INTERNALDATE and BODY[HEADER] using UID FETCH, then parses returned headers and flags into structured values.

- Source finding: Hm_IMAP::get_message_headers validates the UID, builds a UID FETCH request, checks the response and parses header lines, flags and internal date. This is a source-level data and protocol rule.
- Source evidence: `CYPHT-EV-SRC-IMAP`
- Runtime verification state: unverified
- Capture: [cypht.capture.json](software-rules/captures/cypht.capture.json)
- Limits: Source-derived only. Runtime behaviour has not yet been verified.

#### `JMAP-SRC-TEMPLATE-MODEL-001` — JMAP Webmail template components

The template type defines an id, name, subject, body, category, optional default To/Cc/Bcc recipients, optional sender identity, favourite flag and created/updated timestamps.

- Source location: `lib/template-types.ts::EmailTemplate`.
- Source evidence: `JMAP-EV-SOURCE-INSPECTION`.
- Runtime link: `JMAP-RULE-DATA-001` verifies a synthetic browser-local record with id, name, subject, body, category, favourite and timestamp fields.
- Limitation: the runtime record does not establish server-side persistence or cross-device synchronization.

#### `JMAP-SRC-TEMPLATE-USAGE-001` — JMAP Webmail template components

The template store retains up to five recently used template IDs; favourite state is maintained separately.

- Source location: `stores/template-store.ts::useTemplateStore`.
- Source evidence: `JMAP-EV-SOURCE-INSPECTION`.
- Limitation: recent-list ordering and favourite persistence were not independently captured in runtime.


## 5. Persistence

### Runtime-observed rules

#### `RC-RULE-SESSION-PERSIST-001` — Roundcube Webmail

In the tested GreenMail-backed Roundcube session, the saved draft and named response remained available after logout and a subsequent login.

- Trigger: Save draft and named response, logout, then login again.
- Observations: `RC-OBS-SESSION-PERSISTENCE-RUN26`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: This does not establish database durability beyond the tested session; browser reload was not separately tested.

### Source-derived rules

#### `RC-SRC-SENT-001` — Roundcube Webmail

By default, Roundcube uses the configured Sent mailbox (default Sent) for sent-message copies unless no_save_sent_messages is enabled. The save routine checks/creates/subscribes the target folder and appends the message.

- Source finding: Inspected config/defaults.inc.php and rcmail_sendmail::save_message() in program/include/rcmail_sendmail.php at the pinned commit. Runtime must verify the effective target and actual IMAP folder contents after a successful SMTP send.
- Source evidence: `RC-EV-SOURCE`
- Runtime verification state: unverified
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: A Sent-folder copy is not proof that the recipient received the message.

#### `CYPHT-SRC-DRAFT-RESTORE-001` — Cypht

When an IMAP draft is reopened, the draft loader reads its structured message and headers, reconstructs the compose fields, and rehydrates draft attachments into the session upload cache so they are not lost during editing.

- Source finding: Hm_Handler_load_smtp_is_imap_draft::process reads the message structure, headers and body, resets the session upload list, downloads attachment parts to the configured attachment directory and stores their metadata in the session before returning the draft fields.
- Source evidence: `CYPHT-EV-SRC-DRAFT`
- Runtime verification state: unverified
- Capture: [cypht.capture.json](software-rules/captures/cypht.capture.json)
- Limits: Source-derived only. Runtime behaviour has not yet been verified.

#### `IRIS-SRC-TEMPLATE-PROFILE-001` — Iris — Email Sender

Named sender profiles and message templates are stored in separate config.ini sections. Profile and template names are cleaned before becoming section names; saved collections are written in case-insensitive sorted order and loaded back as structured objects. Saving an individual profile or template is implemented through dedicated update/delete functions.

- Source finding: config_store defines PROFILE:/TEMPLATE: section prefixes, clean_name, _read_profiles, _read_templates, save and dedicated profile/template mutation functions.
- Source evidence: `IRIS-EV-SRC-CONFIG`
- Runtime verification state: unverified
- Capture: [iris.capture.json](software-rules/captures/iris.capture.json)
- Limits: Source-derived only; not evidence of a Simple Mailer requirement.

#### `IRIS-SRC-OFFLINE-EXPORT-001` — Iris — Email Sender

The message writer can generate per-recipient .eml files and a Windows-specific .msg representation without using the SMTP sending path. It uses Outlook COM when available, otherwise falls back to .eml, generates unique filenames when a path already exists, and limits cleanup to .msg/.eml files in the output directory.

- Source finding: save_message selects Outlook COM only when prefer_msg is true and outlook_available returns true, catches Outlook failures and falls back to save_eml. save_eml and save_msg_via_outlook call unique_path. clean_output_directory removes only files with .msg or .eml extensions.
- Source evidence: `IRIS-EV-SRC-WRITER`
- Runtime verification state: unverified
- Capture: [iris.capture.json](software-rules/captures/iris.capture.json)
- Limits: Source-derived only; runtime tests and OS-specific Outlook behaviour are separate.

#### `SNAPPY-SRC-DRAFT-APPEND-001` — SnappyMail

DoSaveMessage requires a non-empty saveFolder, builds and filters the message, serializes it to a memory stream, and appends it to the draft folder with the SEEN flag. Only after the append operation does it delete the prior draft when a source folder and UID were supplied. When the new UID is available, the response includes folder and UID.

- Source finding: DoSaveMessage performs MessageAppendStream before MessageDelete and builds a folder/uid response when the append returns a usable UID.
- Source evidence: `SNAPPY-EV-SRC-MESSAGES`
- Runtime verification state: unverified
- Capture: [snappymail.capture.json](software-rules/captures/snappymail.capture.json)
- Limits: Source-derived only; runtime verification is pending.

#### `SNAPPY-SRC-SEND-SENT-COPY-001` — SnappyMail

DoSendMessage builds and filters the message, serializes it, submits it through SMTP, and after successful SMTP submission appends a copy to the requested save folder. If the message has Bcc recipients, the saved copy is rebuilt without Bcc. If appending to the requested folder fails, it may retry the configured Sent folder. A source draft is deleted after the successful send path.

- Source finding: DoSendMessage calls smtpSendMessage before Sent APPEND. It creates a separate stream without Bcc for storage, falls back to the configured SentFolder on an append failure, and deletes the original draft after send processing succeeds.
- Source evidence: `SNAPPY-EV-SRC-MESSAGES`
- Runtime verification state: unverified
- Capture: [snappymail.capture.json](software-rules/captures/snappymail.capture.json)
- Limits: Source-derived only; runtime verification is pending.

#### `JMAP-SRC-TEMPLATE-PERSISTENCE-001` — JMAP Webmail template components

The template store uses Zustand persist middleware with storage key `template-storage` and version 1; the default browser storage is localStorage.

- Source location: `stores/template-store.ts::useTemplateStore`.
- Source evidence: `JMAP-EV-SOURCE-INSPECTION`.
- Runtime link: `JMAP-RULE-DATA-001` confirms persistence across reload in the browser harness.
- Limitation: runtime reload confirms browser-local persistence only; no server-side or cross-device synchronization is established.


## 6. API

### Source-derived rules

#### `RC-SRC-API-001` — Roundcube Webmail

The pinned Roundcube mail/list action is an AJAX-mode handler that reads validated list/layout inputs, synchronizes the selected mailbox, retrieves message headers and unread counts, then emits a client response. This describes the inspected mailbox-list action only; it does not establish a complete public API contract or the authorization policy of every route.

- Source finding: At commit 3b774bc6272db5eeb680a802d83eb75d86a6fbb6, program/actions/mail/list.php declares MODE_AJAX. Its run() method reads _sort, _cols and _layout through rcube_utils::get_input_string, applies format checks, syncs the current folder, calls count()/list_messages(), builds client commands and calls output->send(). The cross-cutting runtime run separately captured login and authenticated list/getunread request metadata.
- Source evidence: `RC-EV-SOURCE`
- Runtime verification state: runtime-supported
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Only the mailbox-list action was source-traced; this is not an exhaustive route inventory or REST/OpenAPI contract. Runtime request metadata is bounded to login, list and getunread; request bodies and credentials were redacted.

#### `SNAPPY-SRC-MESSAGE-LIST-API-001` — SnappyMail

The message-list action accepts its query either as a decoded RawKey GET payload or as POST parameters. It maps folder, limit, offset, search, sort, UID-next and optional thread fields into a message-list parameter object, rejects an empty folder, initializes the mail connection, applies the per-account HideDeleted setting, and may validate/cache using a folder ETag.

- Source finding: DoMessageList implements the GET/POST branches, validates folder, loads local settings, obtains folder status when a cache hash is present and returns the MailClient message-list response.
- Source evidence: `SNAPPY-EV-SRC-MESSAGES`
- Runtime verification state: unverified
- Capture: [snappymail.capture.json](software-rules/captures/snappymail.capture.json)
- Limits: Source-derived only; runtime verification is pending.

## 7. Messaging

### Runtime-observed rules

#### `RC-RULE-READ-FLAG-001` — Roundcube Webmail

In the tested Roundcube 1.7.7 flow, opening a seeded Inbox message through the full-message _action=show view resulted in the corresponding IMAP message carrying the \\Seen flag when independently fetched after the browser scenario.

- Trigger: Open the message through its Inbox subject link using _action=show.
- Observations: `RC-OBS-MESSAGE-SHOW`, `RC-OBS-IMAP-MAILBOX-VERIFY`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Only the tested full-message show action was measured; preview-only selection is not equivalent and was not found to set Seen in the earlier run.

#### `RC-RULE-INDIVIDUAL-SEND-001` — Roundcube Webmail

With a valid recipient committed through the visible tokenized recipient control, Roundcube's Send action submitted the message to the configured local SMTP service and the sent message was subsequently found in GreenMail's Sent mailbox.

- Trigger: Submit a compose form with a committed recipient, subject and body using Send.
- Observations: `RC-OBS-INDIVIDUAL-SEND`, `RC-OBS-IMAP-MAILBOX-VERIFY`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Local SMTP acceptance and Sent storage only; no external delivery or provider-specific deliverability is established.

#### `RC-RULE-INBOX-REFRESH-001` — Roundcube Webmail

After a new message was accepted by GreenMail while the Inbox was open, activating Roundcube's visible Refresh control caused the message to appear in the Inbox list.

- Trigger: Activate the visible Inbox Refresh control after a message arrives.
- Observations: `RC-OBS-INBOX-ARRIVAL-RUN46`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Automatic polling/push arrival timing was not tested.

#### `RC-RULE-SMTP-AMBIGUOUS-ACCEPTANCE-001` — Roundcube Webmail

When the sink stored a message but dropped the connection before final 250, Roundcube displayed 'SMTP Error: [-1]' and retained the compose form. Manually sending the same form again resulted in a second accepted copy with the same Message-ID. This observed retry sequence is not exactly-once and demonstrates duplicate risk after ambiguous acceptance.

- Trigger: The server stores DATA but the final 250 reply is lost; the user manually retries the retained compose form.
- Observations: `RC-OBS-SMTP-AMBIGUOUS-ACCEPTANCE-RUN7`, `RC-OBS-SMTP-AMBIGUOUS-DUPLICATE-RUN7`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: This demonstrates a possible ambiguous outcome, not a universal provider behaviour or an SMTP-provided idempotency guarantee.

#### `IRIS-RT-SMTP-SESSION-001` — Iris — Email Sender

The tested batch sender reuses one SMTP session for multiple recipients when the connection remains healthy.

- Trigger: Run multi-recipient batch tests.
- Observations: `IRIS-OBS-BULK-TESTS`
- Capture: [iris.capture.json](software-rules/captures/iris.capture.json)

#### `IRIS-RT-SMTP-BCC-001` — Iris — Email Sender

The local SMTP integration test observes the Bcc recipient in the SMTP envelope and confirms the transmitted message data does not expose a Bcc header.

- Trigger: Send a message with To and Bcc recipients to TinySMTPServer.
- Observations: `IRIS-OBS-SMTP-INTEGRATION`
- Capture: [iris.capture.json](software-rules/captures/iris.capture.json)

#### `IRIS-RT-SMTP-ATTACHMENT-001` — Iris — Email Sender

The local SMTP integration test receives a message containing the configured attachment.

- Trigger: Send a synthetic message with an attachment to TinySMTPServer.
- Observations: `IRIS-OBS-SMTP-INTEGRATION`
- Capture: [iris.capture.json](software-rules/captures/iris.capture.json)

### Source-derived rules

#### `RC-SRC-SEND-001` — Roundcube Webmail

The send handler parses To/Cc/Bcc values, reports invalid email input, enforces max_recipients only when configured above zero (default zero means no Roundcube application-level count cap), then sends through the configured SMTP client. SMTP failure raises an error and invokes message_send_error; SMTP success invokes message_sent.

- Source finding: Inspected program/actions/mail/send.php, program/include/rcmail_sendmail.php, program/lib/Roundcube/rcube.php and program/lib/Roundcube/rcube_smtp.php at the pinned commit. The actual SMTP exchange and visible UI result remain to be runtime-tested.
- Source evidence: `RC-EV-SOURCE`
- Runtime verification state: unverified
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Do not infer delivery to the final mailbox from SMTP acceptance alone.

#### `CYPHT-SRC-SMTP-TRANSACTION-001` — Cypht

The SMTP sender issues MAIL FROM, then RCPT TO for each recipient, and proceeds to DATA only if recipient commands have not failed. It expects 354 before transmitting message content and treats a final 250 response as successful completion; otherwise it returns an error result.

- Source finding: Direct source inspection of Hm_SMTP::send_message shows the command sequence, response comparisons, early stop on a non-250 RCPT response, DATA 354 gate and final 250 check. This is a source-derived description, not a runtime observation.
- Source evidence: `CYPHT-EV-SRC-SMTP`
- Runtime verification state: unverified
- Capture: [cypht.capture.json](software-rules/captures/cypht.capture.json)
- Limits: Source-derived only. Runtime behaviour has not yet been verified.

#### `IRIS-SRC-MESSAGE-BUILD-001` — Iris — Email Sender

The message builder creates one EmailMessage per recipient, sets From, To, Subject, Date and Message-ID, renders company placeholders in subject and plain-text body, adds Cc and Bcc when configured, and attaches existing files using guessed MIME types. Bcc is supplied to smtplib's send_message envelope handling rather than manually retained as a visible transmitted header.

- Source finding: build_message creates EmailMessage and populates headers/content. It stores Bcc for smtplib.SMTP.send_message to calculate envelope recipients and strip the Bcc header from the transmitted copy. attach_file guesses content type and adds a MIME attachment.
- Source evidence: `IRIS-EV-SRC-MAILER`
- Runtime verification state: unverified
- Capture: [iris.capture.json](software-rules/captures/iris.capture.json)
- Limits: Source-derived only; not evidence of a Simple Mailer requirement.

#### `SNAPPY-SRC-SMTP-TRANSPORT-001` — SnappyMail

The SMTP client connects and validates the 220 greeting, performs EHLO/HELO, and starts TLS when STARTTLS is explicitly configured or auto-detection is selected and the server advertises STARTTLS. After TLS is enabled, it repeats EHLO/HELO.

- Source finding: SmtpClient::Connect validates the greeting, calls ehloOrHelo and applies the configured/auto-detect STARTTLS condition. StartTLS checks the advertised capability, requires a 220 response, enables crypto and repeats EHLO/HELO.
- Source evidence: `SNAPPY-EV-SRC-SMTP`
- Runtime verification state: unverified
- Capture: [snappymail.capture.json](software-rules/captures/snappymail.capture.json)
- Limits: Source-derived only; runtime verification is pending.

#### `SNAPPY-SRC-SMTP-ENVELOPE-001` — SnappyMail

MAIL FROM validates the reverse path and sends MAIL with optional SIZE, DSN ENVID/RET and REQUIRETLS parameters only when the relevant capabilities and request flags permit them. RCPT requires a prior MAIL FROM, validates the recipient path, and accepts 250 or 251 as successful recipient responses. DATA requires at least one accepted recipient, expects 354 before streaming content, dot-stuffs lines beginning with a period, and expects 250 after the terminator.

- Source finding: SmtpClient::MailFrom, Rcpt and DataWithStream validate paths and transaction state, gate optional parameters on server capabilities, enforce expected response codes and implement dot-stuffing before transmission.
- Source evidence: `SNAPPY-EV-SRC-SMTP`
- Runtime verification state: unverified
- Capture: [snappymail.capture.json](software-rules/captures/snappymail.capture.json)
- Limits: Source-derived only; runtime verification is pending.

## 8. Identity and Authentication

### Runtime-observed rules

#### `RC-RULE-LOGIN-001` — Roundcube Webmail

With the tested synthetic mailbox credentials and configured GreenMail IMAP service, submitting Roundcube's login form establishes a session and redirects the browser into the mail task.

- Trigger: Submit valid synthetic mailbox credentials.
- Observations: `RC-OBS-LOGIN`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Only the successful login path was tested.

#### `RC-RULE-INVALID-CREDENTIALS-001` — Roundcube Webmail

When one deliberately incorrect password was submitted for the synthetic mailbox, Roundcube retained the login form, displayed failure feedback and did not load the Inbox. A subsequent valid credential successfully authenticated.

- Trigger: Submit the mailbox login form with an incorrect password.
- Observations: `RC-OBS-INVALID-CREDENTIALS-RUN38`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Only one invalid-password attempt was tested; rate limiting and lockout behavior remain untested.

#### `RC-RULE-SESSION-EXPIRY-001` — Roundcube Webmail

With session_lifetime configured to one minute (Roundcube source clamps the effective minimum to 120 seconds), the session was rejected after 180002ms without successful keep-alive or refresh requests. The mailbox request returned to login with an invalid/expired-session message; valid credentials established a fresh session.

- Trigger: The authenticated browser stops successfully refreshing the server-side session for longer than the effective lifetime.
- Observations: `RC-OBS-SESSION-EXPIRY-RUN42`, `RC-OBS-SESSION-REAUTH-RUN42`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: The production default 10-minute timeout was not waited out; test used a shortened setting. Session expiry was tested with background keep-alive/refresh requests blocked, not with an open connected tab continuing to send them.

#### `CYPHT-RT-LOGIN-ERROR-001` — Cypht

When invalid application credentials are submitted, Cypht returns to the login route and displays the message 'Invalid username or password'; the login form remains available for another attempt.

- Trigger: Submit invalid credentials in the login form.
- Observations: `CYPHT-OBS-LOGIN-ERROR`, `CYPHT-OBS-LOGIN-ERROR-R2`
- Capture: [cypht.capture.json](software-rules/captures/cypht.capture.json)
- Limits: Only the application DB authentication path and tested credentials are covered.

#### `CYPHT-RT-LOGOUT-COMPLETE-001` — Cypht

After selecting Logout, Cypht presents an explicit confirmation with 'No, go back' and 'Yes, log me out'. Selecting the confirmation action returns the browser to the unauthenticated login form.

- Trigger: Select Logout and then confirm the action.
- Observations: `CYPHT-OBS-LOGOUT-R2`
- Capture: [cypht.capture.json](software-rules/captures/cypht.capture.json)
- Limits: Only the synthetic application account session was tested.

### Source-derived rules

#### `RC-SRC-IDENTITY-001` — Roundcube Webmail

Roundcube's session factory selects the configured session_storage driver (defaulting to db), and the session start path derives its lifetime in seconds from the configured session_lifetime value in minutes before starting the PHP session.

- Source finding: At the pinned revision, program/lib/Roundcube/rcube_session.php::factory() reads session_storage with default db; rcube_session::start() reads session_lifetime, multiplies it by 60, calls set_lifetime(), and starts the session. Runtime run 42 observed expiry and reauthentication under a shortened test configuration, but does not validate every production configuration or credential lifecycle.
- Source evidence: `RC-EV-SOURCE`
- Runtime verification state: runtime-supported
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Does not establish password verification, MFA, rate limiting, lockout, credential rotation or provider secret lifecycle. The runtime test used a shortened lifetime and blocked background refresh; production default duration remains untested.

#### `CYPHT-SRC-SESSION-001` — Cypht

Session authentication delegates credential verification to the configured authentication mechanism. On a failed login, the session code logs the remote IP when it is a valid IP address; existing sessions are restored from the session cookie and checked for activity.

- Source finding: Hm_PHP_Session::auth loads the configured auth mechanism and delegates check_credentials. Hm_PHP_Session::check logs failed authentication with the request remote address and restores an existing cookie-backed session.
- Source evidence: `CYPHT-EV-SRC-SESSION`
- Runtime verification state: unverified
- Capture: [cypht.capture.json](software-rules/captures/cypht.capture.json)
- Limits: Source-derived only. Runtime behaviour has not yet been verified.

#### `SNAPPY-SRC-SMTP-AUTH-001` — SnappyMail

SMTP Login selects the first configured SASL mechanism that is both advertised by the server and supported by the client. If none is available on an unencrypted connection while STARTTLS is advertised, it starts TLS and retries login; otherwise it raises a login-method error. Negative authentication responses are translated to a bad-credentials exception.

- Source finding: SmtpClient::Login iterates configured SASL mechanisms against server capability and client support, conditionally starts TLS and recurses, and wraps negative server responses as login method or bad-credential exceptions.
- Source evidence: `SNAPPY-EV-SRC-SMTP`
- Runtime verification state: unverified
- Capture: [snappymail.capture.json](software-rules/captures/snappymail.capture.json)
- Limits: Source-derived only; runtime verification is pending.

#### `SNAPPY-SRC-IMAP-AUTH-001` — SnappyMail

IMAP Login selects the first configured SASL mechanism supported by the server. If no SASL mechanism is selected, it may use the LOGIN command only when LOGIN is configured and the server does not advertise LOGINDISABLED. If the connection is unencrypted and STARTTLS is available, it upgrades and retries before failing for lack of a supported mechanism. Temporary login failures are distinguished from bad credentials.

- Source finding: ImapClient::Login checks configured SASL capabilities, applies the LOGINDISABLED guard to LOGIN, retries after STARTTLS when available, and identifies temporary login failure response codes separately from credential errors.
- Source evidence: `SNAPPY-EV-SRC-IMAP`
- Runtime verification state: unverified
- Capture: [snappymail.capture.json](software-rules/captures/snappymail.capture.json)
- Limits: Source-derived only; runtime verification is pending.

## 9. Authorization and Permissions

### Runtime-observed rules

#### `RC-RULE-MAILBOX-ISOLATION-CROSSCUT-RUN1` — Roundcube Webmail

Two separate authenticated GreenMail principals each saw their own synthetic Inbox marker and did not see the other principal's marker in the Roundcube Inbox listing.

- Trigger: Authenticate separate mailbox users in independent browser contexts and load their Inbox lists.
- Observations: `RC-OBS-AUTH-MAILBOX-ISOLATION-CROSSCUT-RUN1`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Bounded to two synthetic accounts and Inbox listing; not a complete authorization policy matrix.

### Source-derived rules

#### `RC-SRC-AUTHZ-001` — Roundcube Webmail

Roundcube's storage initialization obtains the mailbox host, username, port, SSL mode and decrypted session password from the authenticated session when constructing the configured storage driver; this binds the storage connection to the session mailbox identity in the inspected flow.

- Source finding: At the pinned revision, program/lib/Roundcube/rcube.php::storage_init() selects the configured storage driver, then reads storage_host, username, storage_port, storage_ssl and the decrypted session password into the driver's options. rcube::get_user_id() also exposes the current session/user ID for user-scoped operations. The two-account runtime test observed Inbox marker isolation, but this source path does not prove every action/resource check.
- Source evidence: `RC-EV-SOURCE`
- Runtime verification state: runtime-supported
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: This is a narrow mailbox-identity binding finding, not proof of a complete authorization matrix or direct-object access protection. Plugins and deployment configuration may alter storage initialization.

#### `SNAPPY-SRC-ACCOUNT-INIT-001` — SnappyMail

NewInstanceFromTokenArray converts the supplied account structure, requires non-empty email, login and password, resolves a domain from the email address, constructs the account, wraps the IMAP password in SensitiveString, applies the account filter hook, and returns null on any exception unless configured to rethrow.

- Source finding: The factory validates token fields, resolves the domain, creates an account object, applies the plugin filter and catches Throwable to prevent a rejected account from being returned.
- Source evidence: `SNAPPY-EV-SRC-ACCOUNT`
- Runtime verification state: unverified
- Capture: [snappymail.capture.json](software-rules/captures/snappymail.capture.json)
- Limits: Source-derived only; runtime verification is pending.

## 10. Security Controls

### Runtime-observed rules

#### `RC-RULE-UNAUTHENTICATED-MAIL-ROUTE-CROSSCUT-RUN1` — Roundcube Webmail

A browser without an authenticated session requesting the Roundcube mail task received the login form and no mailbox content.

- Trigger: Request /?_task=mail without session cookies.
- Observations: `RC-OBS-API-MAIL-LIST-CROSSCUT-RUN1`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Only the unauthenticated route was tested; direct-object authorization, CSRF rejection and other security controls were not tested.

#### `RC-RULE-SESSION-COOKIE-ATTRIBUTES-CROSSCUT-RUN1` — Roundcube Webmail

The two observed Roundcube session cookies were HttpOnly, SameSite=Lax and session-only. Secure was false because the test used HTTP on an isolated local network.

- Trigger: Authenticate a synthetic mailbox over the test HTTP endpoint.
- Observations: `RC-OBS-SECURITY-SESSION-COOKIE-CSRF-CROSSCUT-RUN1`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Production HTTPS Secure-cookie behaviour was not exercised.

### Source-derived rules

#### `RC-SRC-SESSION-001` — Roundcube Webmail

Roundcube configures session cookies as HttpOnly and cookie-only; Secure follows HTTPS detection. The default session lifetime is 10 minutes, ip_check is disabled by default, and force_https is false by default.

- Source finding: Inspected program/lib/Roundcube/rcube.php, program/lib/Roundcube/rcube_session.php and config/defaults.inc.php at the pinned commit. These are source defaults and code paths, not an assessment of the live container's effective security posture.
- Source evidence: `RC-EV-SOURCE`
- Runtime verification state: unverified
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Production security requires deployment-specific HTTPS and secret configuration; local HTTP test setup is not production guidance.

#### `CYPHT-SRC-SESSION-COOKIE-001` — Cypht

Session cookie Secure is set according to whether the request is TLS, and the explicit session-cookie refresh path sets HttpOnly.

- Source finding: Hm_PHP_Session::set_session_params derives Secure from request TLS. Hm_PHP_Session::refresh_session_cookie calls the cookie helper with the HttpOnly argument enabled. The ordinary session_start path uses PHP session cookie parameters and must be runtime-checked for the effective flags.
- Source evidence: `CYPHT-EV-SRC-SESSION`
- Runtime verification state: unverified
- Capture: [cypht.capture.json](software-rules/captures/cypht.capture.json)
- Limits: Source-derived only. Runtime behaviour has not yet been verified.

#### `IRIS-SRC-CONFIG-SECRET-001` — Iris — Email Sender

Saved SMTP passwords are base64-encoded with a b64: prefix, but this is explicitly obfuscation rather than encryption. On POSIX systems, the configuration file write path attempts to set file permissions to 0600. The application documentation warns that the config file remains sensitive.

- Source finding: obfuscate is reversible base64 encoding. save writes the file and attempts chmod 0600 on POSIX. The source comments explicitly state this is not encryption.
- Source evidence: `IRIS-EV-SRC-CONFIG`
- Runtime verification state: unverified
- Capture: [iris.capture.json](software-rules/captures/iris.capture.json)
- Limits: Source-derived only; not evidence of a Simple Mailer requirement.

#### `SNAPPY-SRC-ACCOUNT-CREDENTIALS-001` — SnappyMail

The account model stores IMAP and optional SMTP passwords as SensitiveString objects rather than ordinary string properties; it exposes the password value through accessor methods when a protocol client needs it. A separately configured SMTP username/password may override the SMTP username derived from the account/domain.

- Source finding: Account::setImapPass and setSmtpPass accept SensitiveString values; ImapPass and SmtpPass accessors retrieve their values; SmtpUser uses the explicit SMTP username or falls back to the domain's configured username transformation.
- Source evidence: `SNAPPY-EV-SRC-ACCOUNT`
- Runtime verification state: unverified
- Capture: [snappymail.capture.json](software-rules/captures/snappymail.capture.json)
- Limits: Source-derived only; runtime verification is pending.

## 11. Background Processing

### Runtime-observed rules

#### `RC-RULE-AUTOSAVE-001` — Roundcube Webmail

In the tested Roundcube 1.7.7 session, a populated compose form left open for 315079ms without explicitly activating Save Draft was subsequently present in Drafts. Reopening restored recipient, subject and body, and independent IMAP lookup found the Drafts item. This demonstrates delayed draft persistence in the tested session; it does not prove the effective autosave interval is exactly 300 seconds or identify the scheduler/request trigger.

- Trigger: A populated compose form remains open beyond the source-declared default autosave interval.
- Observations: `RC-OBS-AUTOSAVE-RUN28`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Effective user preference not read. No autosave request matched the request recorder filter. No reload/logout-login boundary tested for this item.

#### `RC-RULE-SESSION-KEEPALIVE-001` — Roundcube Webmail

During a 180002ms idle interval, the authenticated Roundcube tab generated 12 keep-alive and 3 refresh requests. The capture intercepted these requests before they reached the server to isolate session expiry.

- Trigger: An authenticated mailbox page remains open during an idle interval.
- Observations: `RC-OBS-SESSION-KEEPALIVE-RUN42`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: The test did not run a parallel control allowing these requests to reach the server; their session-refresh semantics are supported by pinned source inspection, not this intercepted-request run alone.

#### `RC-RULE-PERIODIC-REFRESH-CROSSCUT-RUN1` — Roundcube Webmail

One POST request with _task=mail and _action=refresh was observed during a 65-second idle interval on the authenticated Inbox.

- Trigger: Leave the Inbox open without user interaction.
- Observations: `RC-OBS-BACKGROUND-REFRESH-CROSSCUT-RUN1`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: One observation does not establish exact steady-state refresh cadence.

#### `IRIS-RT-BULK-CONTROL-001` — Iris — Email Sender

The tested sender emits per-recipient progress, records failures, aborts after a blocking error, stops when the stop callback requests cancellation, and tests interruptible pacing.

- Trigger: Run batch tests with fake SMTP outcomes and controlled stop callbacks.
- Observations: `IRIS-OBS-BULK-TESTS`
- Capture: [iris.capture.json](software-rules/captures/iris.capture.json)

### Source-derived rules

#### `RC-SRC-DRAFT-001` — Roundcube Webmail

The source default configuration sets draft_autosave to 300 seconds (five minutes), unless overridden by user preferences or configuration.

- Source finding: config/defaults.inc.php declares draft_autosave = 300; program/actions/mail/compose.php exposes the effective value to the client. Actual autosave timing was not observed in run #2.
- Source evidence: `RC-EV-SOURCE`
- Runtime verification state: unverified
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Must inspect effective runtime preference and verify actual autosave with a timed browser scenario.

#### `CYPHT-SRC-SCHEDULE-001` — Cypht

The scheduled-send helper reads an X-Schedule message header, waits until the scheduled date unless an explicit send-now operation is requested, and on successful SMTP submission removes the scheduled source message and saves a Sent copy. Rescheduling stores the updated message in a Scheduled folder before deleting the prior copy.

- Source finding: send_scheduled_message checks the X-Schedule header and date, resolves an SMTP profile, submits the message, then deletes the source and saves a Sent copy only when send_message returns no error. reschedule_message_sending writes the new schedule header, stores the message in the Scheduled folder, then deletes the old message.
- Source evidence: `CYPHT-EV-SRC-SCHEDULE`
- Runtime verification state: unverified
- Capture: [cypht.capture.json](software-rules/captures/cypht.capture.json)
- Limits: Source-derived only. Runtime behaviour has not yet been verified.

#### `IRIS-SRC-BULK-SESSION-001` — Iris — Email Sender

A bulk batch reuses one SMTP session for successive recipients. Before reuse, the session sends NOOP and accepts the connection as live only for status 250; otherwise it closes and reconnects. A single send retries once after SMTPServerDisconnected, ConnectionResetError or BrokenPipeError.

- Source finding: SmtpSession.ensure_connected performs NOOP and reconnects if it fails or returns a non-250 status. SmtpSession.send retries once for the three specified disconnect exceptions.
- Source evidence: `IRIS-EV-SRC-MAILER`
- Runtime verification state: unverified
- Capture: [iris.capture.json](software-rules/captures/iris.capture.json)
- Limits: Source-derived only; not evidence of a Simple Mailer requirement.

## 12. Errors and Recovery

### Runtime-observed rules

#### `SMM-RULE-004` — Smart-Mass-Mailer

In the controlled two-recipient run, the first SMTP message was accepted; when the second MAIL FROM received a 451 rejection, the unhandled SmtpException terminated the process with a non-zero exit and no final completion line. No automatic retry or continuation occurred.

- Trigger: The synchronous SMTP send for a later recipient receives a 451 rejection.
- Observations: `SMM-OBS-SMTP-PARTIAL-FAILURE`, `SMM-OBS-SMTP-PARTIAL-FAILURE-REPEAT`
- Capture: [smart-mass-mailer.capture.json](software-rules/captures/smart-mass-mailer.capture.json)
- Limits: Bounded to the injected second MAIL FROM rejection; does not establish DATA-stage failure, connection-loss, manual restart, duplicate-send, or durable resume behaviour.

#### `SMM-RULE-005` — Smart-Mass-Mailer

In separate controlled runs, a blank email cell raised an unhandled ArgumentNullException and a malformed address raised an unhandled FormatException. Both processes exited with code 134 before any SMTP message was accepted; the application did not skip the row or report a recoverable row-level validation error.

- Trigger: The sequential send loop attempts to create a message for a row whose email cell is blank or malformed.
- Observations: `SMM-OBS-IMPORT-BLANK-EMAIL-R33`, `SMM-OBS-IMPORT-INVALID-EMAIL-R33`
- Capture: [smart-mass-mailer.capture.json](software-rules/captures/smart-mass-mailer.capture.json)
- Limits: Only isolated single-row cases were tested; mixed valid-invalid ordering and subsequent restart/resume were not tested.

#### `SMM-RULE-IMPORT-FAILFAST-MIXED` — Smart-Mass-Mailer

In the tested mixed valid/malformed/valid workbook, the first valid recipient is accepted, the malformed second row throws System.FormatException, and the third row is not attempted.

- Trigger: The application reaches a malformed recipient row after processing an earlier valid row.
- Observations: `SMM-OBS-IMPORT-MIXED-NORM-MIXED-INVALID-R1`
- Capture: [smart-mass-mailer.capture.json](software-rules/captures/smart-mass-mailer.capture.json)
- Limits: One middle-row failure position tested; the reference runs with a net8.0 compatibility override.

#### `SMM-RULE-BULK-RECOVERY-FAILFAST` — Smart-Mass-Mailer

When the second recipient's MAIL FROM receives an injected 451 response, the pinned reference terminates the process after the first recipient was accepted; the third recipient is not attempted.

- Trigger: A synchronous SMTP send receives a temporary rejection during a later recipient row.
- Observations: `SMM-OBS-RECOVERY-INITIAL-FAILURE`
- Capture: [smart-mass-mailer.capture.json](software-rules/captures/smart-mass-mailer.capture.json)
- Limits: Bounded to an explicit MAIL FROM 451 response; does not establish behaviour for all SMTP failure stages.

#### `SMM-RULE-BULK-RECOVERY-RESTART-DUPLICATE` — Smart-Mass-Mailer

After a partial run accepted the first recipient and failed on the second, restarting with the original startRow re-sent the first recipient; the sink recorded two accepted messages for first@example.test.

- Trigger: The operator restarts the process from the original configured startRow after partial success.
- Observations: `SMM-OBS-RECOVERY-FULL-RESTART-DUPLICATE`
- Capture: [smart-mass-mailer.capture.json](software-rules/captures/smart-mass-mailer.capture.json)
- Limits: No provider idempotency feature was available in this SMTP reference; local sink acceptance is not final delivery.

#### `SMM-RULE-BULK-RECOVERY-MANUAL-RESUME` — Smart-Mass-Mailer

Changing startRow to the failed recipient's worksheet row before restarting allowed the reference to process the failed and later recipients without resending the earlier accepted recipient. The reference did not persist this cursor automatically.

- Trigger: The operator changes startRow to the row of the failed recipient and restarts the process.
- Observations: `SMM-OBS-RECOVERY-MANUAL-RESUME`
- Capture: [smart-mass-mailer.capture.json](software-rules/captures/smart-mass-mailer.capture.json)
- Limits: Manual configuration edit only; no durable checkpoint, automatic resume, or idempotency key was observed.

#### `RC-RULE-INVALID-RECIPIENT-001` — Roundcube Webmail

When the compose form has no recipient, activating Send displays a recipient-required validation dialog and keeps the compose form open; the message is not submitted.

- Trigger: Activate Send with an empty To field.
- Observations: `RC-OBS-INVALID-RECIPIENT-RUN26`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Only the empty-recipient case was tested.

#### `RC-RULE-SMTP-FAILURE-RECOVERY` — Roundcube Webmail

When the SMTP service was unreachable at send time, Roundcube displayed an SMTP connection error and retained the recipient, subject and body in the open compose form. After the SMTP service was reconnected, a manual retry succeeded and produced a Sent copy confirmed over IMAP.

- Trigger: Submit an individual message while the configured SMTP host cannot be reached.
- Observations: `RC-OBS-SMTP-OUTAGE-RECOVERY-RUN27`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Bounded to a connection-unreachable condition and manual retry; automatic retry, SMTP rejection responses and ambiguous acceptance were not tested.

#### `RC-RULE-IMAP-OUTAGE-RECOVERY-001` — Roundcube Webmail

When GreenMail was disconnected from Roundcube's private network, a manual refresh produced visible application-level server error feedback even though the AJAX response status was HTTP 200. After GreenMail was reconnected and the Inbox reloaded, the previously received message appeared again and remained stored unread.

- Trigger: Refresh the Inbox while its IMAP host is unreachable; restore connectivity and reload.
- Observations: `RC-OBS-IMAP-OUTAGE-RUN46`, `RC-OBS-INBOX-ARRIVAL-IMAP-RUN46`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Only network/DNS unreachability was tested; timeouts, IMAP protocol rejection, authentication failure, and recovery without page reload remain untested.

#### `RC-RULE-SMTP-4XX-5XX-001` — Roundcube Webmail

For the tested MAIL FROM 451/550 and RCPT TO 450/550 responses, Roundcube displayed the exact SMTP reply code and stage-specific failure message. The compose form remained open with the original recipient and subject. RFC 5321 classifies 4yz as transient negative completion and 5yz as permanent negative completion; the UI exposes the code but does not itself establish a provider retry policy.

- Trigger: Submit a message while the SMTP server returns a 4yz or 5yz reply to MAIL FROM or RCPT TO.
- Observations: `RC-OBS-SMTP-MAIL-451-RUN7`, `RC-OBS-SMTP-MAIL-550-RUN7`, `RC-OBS-SMTP-RCPT-450-RUN7`, `RC-OBS-SMTP-RCPT-550-RUN7`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Only MAIL FROM 451/550 and RCPT TO 450/550 were tested; other response codes and provider retry behaviour remain untested.

#### `RC-RULE-SMTP-DATA-REJECTION-001` — Roundcube Webmail

When the sink rejected the completed DATA body with 554 5.6.0, Roundcube displayed the DATA-stage SMTP error and retained the compose fields; the sink did not record acceptance.

- Trigger: Complete SMTP DATA and receive a 554 negative completion reply.
- Observations: `RC-OBS-SMTP-DATA-554-RUN7`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Only one DATA-stage 5xx code was tested.

#### `RC-RULE-SMTP-TIMEOUT-001` — Roundcube Webmail

With smtp_timeout configured to five seconds, a 15-second delay before the final SMTP response produced 'SMTP Error: [-1]'; Roundcube retained the composer. The test sink did not store this timeout case. The generic UI error alone does not identify the remote server's acceptance state for other timeout positions.

- Trigger: The SMTP final response is delayed beyond the configured client timeout.
- Observations: `RC-OBS-SMTP-TIMEOUT-RUN7`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Only a delay after full DATA transfer with no server-side persistence was tested; other timeout positions remain unknown.

#### `IRIS-RT-SMTP-RECONNECT-001` — Iris — Email Sender

The local SMTP integration test drops a connection during a multi-message send and observes the sender reconnect and complete the tested send sequence.

- Trigger: Run the controlled dropped-connection integration test.
- Observations: `IRIS-OBS-SMTP-INTEGRATION`
- Capture: [iris.capture.json](software-rules/captures/iris.capture.json)
- Limits: Only the tested disconnect timing is covered.

#### `IRIS-RT-SMTP-UNREACHABLE-001` — Iris — Email Sender

The local integration test points the sender at an unreachable local SMTP endpoint and observes a failed send result rather than a successful send.

- Trigger: Run the unreachable-server integration test.
- Observations: `IRIS-OBS-SMTP-INTEGRATION`
- Capture: [iris.capture.json](software-rules/captures/iris.capture.json)

### Source-derived rules

#### `RC-SRC-ERRORS-001` — Roundcube Webmail

The inspected SMTP adapter records a stage-specific error label and response details, and returns failure when MAIL FROM or RCPT TO commands are rejected; callers must interpret the false result and retained error rather than treating the send as successful.

- Source finding: At the pinned revision, program/lib/Roundcube/rcube_smtp.php::send_mail() checks the MAIL FROM and each RCPT TO result; on PEAR_Error it calls _conn_error(), resets the SMTP transaction and returns false. _conn_error() stores a label and response code/message. The runtime SMTP fault matrix observed stage-specific visible errors and retained composer state for the tested rejection classes.
- Source evidence: `RC-EV-SOURCE`
- Runtime verification state: runtime-supported
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: The source proposition is limited to inspected command-stage handling; it does not establish every timeout, TLS/authentication or provider-specific failure. The runtime fault matrix used a synthetic local SMTP sink.

#### `IRIS-SRC-BULK-OUTCOME-001` — Iris — Email Sender

send_bulk records each recipient in either sent or failed results and invokes the optional result callback. SMTP authentication errors, DNS resolution errors and connection refusal are treated as unrecoverable: the current recipient is recorded as failed, all remaining recipients are recorded as not attempted, and the batch stops. Other per-recipient exceptions are recorded and processing continues. Configured delay is applied between recipients in short steps that check the stop callback.

- Source finding: send_bulk catches exceptions per recipient, calls describe_smtp_error and on_result, aborts for the explicit unrecoverable exception tuple, and uses _pause for cancellable waits.
- Source evidence: `IRIS-EV-SRC-MAILER`
- Runtime verification state: unverified
- Capture: [iris.capture.json](software-rules/captures/iris.capture.json)
- Limits: Source-derived only; not evidence of a Simple Mailer requirement.

## 13. Integrations

### Source-derived rules

#### `RC-SRC-INTEGRATIONS-001` — Roundcube Webmail

Roundcube's documented deployment boundary requires an HTTP server, an IMAP server, an SMTP server and a supported PDO database; its framework initializes a configured mailbox-storage driver separately from its SMTP adapter and SQL metadata connection.

- Source finding: At the pinned revision, docs/INSTALL.md lists HTTP, IMAP, SMTP and PDO database requirements. program/lib/Roundcube/rcube.php::storage_init() constructs the configured storage driver, smtp_init() constructs rcube_smtp, and get_dbh() initializes the SQL database connection. Runtime captures exercised GreenMail IMAP/SMTP and SQLite locally, not a production provider.
- Source evidence: `RC-EV-SOURCE`
- Runtime verification state: runtime-supported
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: This describes the documented and inspected Roundcube integration boundary, not a Simple Mailer implementation requirement. The local runtime used GreenMail/SQLite and did not exercise a real mail provider or production TLS/authentication configuration.

#### `CYPHT-SRC-SMTP-CONNECT-001` — Cypht

SMTP connection setup resolves the configured host, port, TLS mode and TLS-verification setting, opens a socket connection, performs EHLO and negotiates STARTTLS when configured and advertised.

- Source finding: Hm_SMTP::connect constructs the connection target and stream context, opens the socket, reads the greeting, issues EHLO, inspects capabilities and performs STARTTLS when the configured mode and server capability permit it.
- Source evidence: `CYPHT-EV-SRC-SMTP`
- Runtime verification state: unverified
- Capture: [cypht.capture.json](software-rules/captures/cypht.capture.json)
- Limits: Source-derived only. Runtime behaviour has not yet been verified.

#### `IRIS-SRC-SMTP-CONNECTION-001` — Iris — Email Sender

The SMTP session supports implicit SSL, STARTTLS and no-TLS modes. For non-SSL connections it connects and issues EHLO; it starts TLS when STARTTLS is selected or the server advertises STARTTLS, then issues EHLO again. Authentication is attempted only when both username and password are non-empty and the server advertises AUTH.

- Source finding: SmtpSession.connect implements connection-mode selection, EHLO, STARTTLS negotiation, second EHLO and optional AUTH capability checks.
- Source evidence: `IRIS-EV-SRC-MAILER`
- Runtime verification state: unverified
- Capture: [iris.capture.json](software-rules/captures/iris.capture.json)
- Limits: Source-derived only; not evidence of a Simple Mailer requirement.

#### `SNAPPY-SRC-IMAP-CONNECT-001` — SnappyMail

The IMAP client reads the server's initial capability response after connecting. It starts TLS when explicitly configured or when auto-detection is selected and STARTTLS is advertised; after enabling TLS it clears cached capability data so it can be refreshed.

- Source finding: ImapClient::Connect initializes tag timing, opens the network connection, parses the greeting/capability response, and applies STARTTLS. StartTLS clears cached capabilities after crypto is enabled.
- Source evidence: `SNAPPY-EV-SRC-IMAP`
- Runtime verification state: unverified
- Capture: [snappymail.capture.json](software-rules/captures/snappymail.capture.json)
- Limits: Source-derived only; runtime verification is pending.


#### `CYPHT-SRC-FOLDERS-SUBSCRIPTION-001` — Cypht

For IMAP mailboxes, folder subscription is delegated to the IMAP connection. For non-IMAP mailbox implementations, Cypht emulates subscription state in a per-server `unsubscribed_folders` user setting and filters folder listings using that state.

- Source finding: Hm_Mailbox::folder_subscription delegates to the IMAP connection for IMAP, while the non-IMAP path updates user configuration and records an unsaved session change.
- Source evidence: `CYPHT-EV-SRC-FOLDERS`
- Runtime verification state: unverified
- Capture: [cypht.capture.json](software-rules/captures/cypht.capture.json)
- Limits: The fallback is specific to Cypht's non-IMAP adapter and does not establish universal provider semantics.


## 14. Configuration

### Runtime-observed rules

#### `RC-RULE-CONFIG-EFFECTIVE-ENV-CROSSCUT-RUN1` — Roundcube Webmail

The running container environment pointed IMAP and SMTP to GreenMail on the recorded local ports and configured SQLite for Roundcube application metadata.

- Trigger: Start and inspect the running Roundcube container.
- Observations: `RC-OBS-CONFIG-EFFECTIVE-CROSSCUT-RUN1`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Only the selected environment values were inspected; not every resolved config key or user preference was captured.

#### `IRIS-RT-CONFIG-001` — Iris — Email Sender

The tested build saves and reloads configuration, sender profiles and templates; profile passwords are not stored as cleartext, legacy formats remain readable, and POSIX restricted file permissions are tested.

- Trigger: Run configuration-store and GUI persistence tests.
- Observations: `IRIS-OBS-CONFIG-TESTS`
- Capture: [iris.capture.json](software-rules/captures/iris.capture.json)
- Limits: Password storage is reversible base64 obfuscation, not encryption.

### Source-derived rules

#### `RC-SRC-CONFIG-001` — Roundcube Webmail

Roundcube source defaults use IMAP localhost:143 and SMTP localhost:587, SMTP username %u and password %p, Drafts and Sent folders, no_save_sent_messages=false, sendmail_delay=0 and max_recipients=0.

- Source finding: Inspected config/defaults.inc.php at the pinned commit. The runtime harness overrides the mail hosts/ports to GreenMail; the source defaults are not the effective values used in the test.
- Source evidence: `RC-EV-SOURCE`
- Runtime verification state: unverified
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: Provider/server limits are not represented by max_recipients; default zero means no application-level recipient cap.

#### `CYPHT-SRC-USER-CONFIG-001` — Cypht

User configuration is serialized and saved in the hm_user_settings database table; when configuration encryption is enabled, the serialized configuration is encrypted before storage. Existing rows are updated and new rows are inserted.

- Source finding: Hm_User_Config::save serializes the configuration, conditionally applies Hm_Crypt::ciphertext, connects to the configured database, then updates or inserts the user's settings row.
- Source evidence: `CYPHT-EV-SRC-CONFIG`
- Runtime verification state: unverified
- Capture: [cypht.capture.json](software-rules/captures/cypht.capture.json)
- Limits: Source-derived only. Runtime behaviour has not yet been verified.

#### `IRIS-SRC-CONFIG-LOAD-001` — Iris — Email Sender

Configuration loading searches the application directory, current working directory and user-data directory in that order, skipping duplicate candidate paths. It tries a fixed sequence of text encodings, returns a structured result with the path and encoding, and retains compatibility with older plain-text passwords and legacy attachment_path fields.

- Source finding: candidate_paths, load, deobfuscate and _read_attachments show the lookup order, encoding fallback and legacy compatibility paths.
- Source evidence: `IRIS-EV-SRC-CONFIG`
- Runtime verification state: unverified
- Capture: [iris.capture.json](software-rules/captures/iris.capture.json)
- Limits: Source-derived only; not evidence of a Simple Mailer requirement.


#### `CYPHT-SRC-FOLDERS-SPECIAL-USE-001` — Cypht

Cypht maintains special-folder roles such as Sent, Drafts, Trash, Archive and Junk in per-account configuration. For IMAP, it can discover server-designated folders through the IMAP LIST (SPECIAL-USE) extension and expose the resulting mappings to compose and folder-management interfaces.

- Source finding: The pinned source reads and writes `special_imap_folders` keyed by IMAP server ID and calls the IMAP SPECIAL-USE discovery method.
- Source evidence: `CYPHT-EV-SRC-FOLDERS`
- Runtime verification state: unverified
- Capture: [cypht.capture.json](software-rules/captures/cypht.capture.json)
- Limits: This establishes Cypht's mapping and discovery mechanism, not a default-folder choice for another product.


## 15. Performance and Resource Behaviour

### Runtime-observed rules

#### `RC-RULE-PERFORMANCE-22-MESSAGE-SAMPLE-CROSSCUT-RUN1` — Roundcube Webmail

The tested hosted runner recorded one 178.2ms DOMContentLoaded sample and 197.9ms load event end for the 22-message Inbox, with the recorded browser heap and container snapshots.

- Trigger: Load the 22-message Inbox and sample browser/container metrics.
- Observations: `RC-OBS-PERFORMANCE-22-MESSAGE-CROSSCUT-RUN1`
- Capture: [roundcube.capture.json](software-rules/captures/roundcube.capture.json)
- Limits: One sample only; not a throughput, latency distribution, concurrency or capacity claim.

#### `IRIS-RT-PERFORMANCE-001` — Iris — Email Sender

In the pinned Iris build under Ubuntu 24.04/Python 3.12.16, batches of 10–5,000 synthetic messages sent through one reused local SMTP session achieved approximately 216–218 messages/second with zero send errors and no configured delay. The 5,000-message run took 22.984 seconds, reached 110,453,296 bytes of traced peak allocation and 150,020 KiB process peak RSS. These values describe this controlled local harness, not a provider or production performance target.

- Trigger: Run the controlled batch-size profile at 1, 10, 100, 1,000 and 5,000 recipients.
- Observations: `IRIS-OBS-PERFORMANCE-001`
- Capture: [iris.capture.json](software-rules/captures/iris.capture.json)
- Limits: One SMTP session is reused; no concurrent send profile. Test server retains message data in memory and influences memory results. No network/provider latency, TLS, attachments, throttling or delivery confirmation.

## Use and interpretation

1. Read the reference name and pinned revision before applying a rule.
2. Treat runtime observations as evidence of what the reference did in the recorded environment and scenario.
3. Treat source-derived rules as evidence of what the inspected code path implements; check reachability, build inclusion and runtime verification state in the underlying capture.
4. Do not generalize a reference-specific behaviour to all mail software.
5. Where references differ, retain both alternatives for later system design to evaluate.
6. Use the structured JSON captures for complete observation, execution, evidence, source-location and limitation details.
