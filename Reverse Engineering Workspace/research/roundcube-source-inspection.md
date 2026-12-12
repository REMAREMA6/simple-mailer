# Roundcube 1.7.7 — source-derived findings (pre-runtime)

**Target:** roundcube/roundcubemail  
**Release:** 1.7.7  
**Immutable commit:** 3b774bc6272db5eeb680a802d83eb75d86a6fbb6  
**Tag object:** a661375f284e15c8b5d83eabde95ba154502d42a (GitHub reports the annotated tag signature as valid)  
**Evidence class:** Source Code Software Rules / source inspection. These are not runtime observations and remain unverified until the corresponding GitHub Actions scenarios confirm them.

## Installation and system boundary

- `docs/INSTALL.md` states that the application requires HTTP, IMAP and SMTP services, PHP 8.1+, a supported PDO database driver (MySQL/PostgreSQL/SQLite), and Composer.
- The installation guide says SQLite creates its database file and schema automatically when configured, and that the web server must be able to write to the database file and containing directory.
- The official Docker image project documents a prebuilt Apache variant, SQLite as its default metadata database, and environment variables for IMAP host/port and SMTP host/port. The runtime harness will use the exact Roundcube 1.7.7 image tag if available and record the resolved image digest; this is an image build of the same release, not a source-built binary. If that tag is unavailable or cannot be verified, the workflow must fail rather than silently use latest.

## Inbox and reading

- `program/actions/mail/list.php` obtains the current folder from storage, synchronizes folder state, counts messages, retrieves message headers, and sends the message list to the client. When no messages exist, it emits a no-messages notice unless an IMAP error is present.
- `program/actions/mail/show.php` loads a message by UID from the current folder, exposes message metadata to the client, and contains handling for messages not yet marked SEEN. The exact observed server-side flag transition must be confirmed against GreenMail via IMAP.

## Compose, drafts, and send

- `skins/elastic/templates/compose.html` defines the To field (`#_to`), subject field (`#compose-subject`), message body (`#composebody`), a Save Draft toolbar control, and a Send control.
- `program/actions/mail/send.php` handles both sending and draft saving. It distinguishes save-only and draft-submit modes before delegating to `rcmail_sendmail`.
- `program/include/rcmail_sendmail.php` centralizes message generation and saving/sending. It defines compose modes including draft, reply, forward, and edit, and reads a configured sendmail delay before accepting message headers.
- `program/actions/mail/compose.php` maintains compose data in the session and exposes a draft mailbox identifier and draft autosave setting to the client when configured. It restores compose state from a draft UID.
- Runtime must establish whether autosave is active under the default preferences, when the Drafts IMAP folder receives a message, whether reload/reopen restores fields, and how sending affects the draft.

## Saved responses (template gap)

- `program/actions/settings/response_edit.php` exposes a named response form with a name field (`#ffname`), text field (`#fftext`), and HTML toggle. There is no subject field in this form.
- `program/actions/settings/response_save.php` trims and validates name and text, then stores or updates the response through the user object; empty name/text produces an incomplete-form error.
- `program/actions/settings/response_get.php` fetches the saved response and invokes the client-side `insert_response` command. It converts text/HTML to match the current compose mode.
- This establishes source evidence for named reusable body snippets, not a complete reusable email template with a saved subject and body. The full subject+body template requirement remains uncovered by this reference unless runtime reveals an additional built-in workflow not evident in these handlers. Do not count it as covered.

## Source gaps and runtime obligations

- Source reading alone does not establish rendered UI appearance, accessibility semantics, actual IMAP commands, SMTP acceptance, persistence across browser sessions, autosave timing, or failure feedback.
- Runtime scenarios must capture browser state/screenshots, requests, IMAP/SMTP server state, and database state where accessible.
- Every source-derived proposition must cite the exact commit and path, and must remain marked source-inferred until runtime corroborates it.


## Additional source inspection — saved responses and draft configuration

- `program/actions/settings/responses.php` builds the response-management list from the user's saved compose responses.
- `program/lib/Roundcube/rcube_user.php` contains `insert_response` and `update_response`; the response handlers call these methods to persist the record in the per-user data store. Exact database persistence details must be confirmed in the runtime database capture.
- `program/include/rcmail.php` contains `get_compose_response` and `get_compose_responses`, which are used to retrieve an individual saved response and enumerate responses for the UI.
- `program/actions/mail/compose.php` builds the compose response selector and exposes saved responses to the compose UI. The compose toolbar has a Responses menu.
- `config/defaults.inc.php` sets `draft_autosave` to 300 seconds by default (five minutes); user preferences can change the value. This is a declared default in source, not evidence that a five-minute autosave occurred in our runtime session.
- `program/actions/settings/response_save.php` stores the response fields `name`, `data`, and `is_html`; it does not store a subject field. `response_get.php` returns the response body and inserts it into the compose editor. This confirms the full subject+body template gap at the source-code level.

## Exact source locations inspected

All paths below are at commit `3b774bc6272db5eeb680a802d83eb75d86a6fbb6`:
- `docs/INSTALL.md`
- `config/defaults.inc.php`
- `program/actions/mail/list.php`
- `program/actions/mail/show.php`
- `program/actions/mail/compose.php`
- `program/actions/mail/send.php`
- `program/include/rcmail_sendmail.php`
- `program/actions/settings/responses.php`
- `program/actions/settings/response_edit.php`
- `program/actions/settings/response_save.php`
- `program/actions/settings/response_get.php`
- `program/lib/Roundcube/rcube_user.php`
- `program/include/rcmail.php`
- `skins/elastic/templates/mail.html`
- `skins/elastic/templates/compose.html`

These are source-derived findings only. Runtime verification is still pending.


## Cross-cutting source inspection — send, Sent, SMTP and session controls

All findings below are from the pinned Roundcube 1.7.7 source commit. They are source-derived, not runtime-confirmed unless explicitly linked to a later runtime observation.

### Individual sending and recipient validation
- `program/actions/mail/send.php` creates the sendmail operation, reads the submitted compose data, and delegates header parsing to `rcmail_sendmail::headers_input()`.
- `program/include/rcmail_sendmail.php::headers_input()` parses To/Cc/Bcc through `email_input_format()`, records invalid email input, enforces `max_recipients` when configured above zero, and checks the sender identity.
- The default configuration sets `max_recipients = 0` (no application-level recipient-count cap). This is not a provider sending limit.
- `program/lib/Roundcube/rcube.php` invokes the configured SMTP client; on SMTP failure it raises an error and invokes the `message_send_error` plugin hook. On success it invokes `message_sent`.
- `program/lib/Roundcube/rcube_smtp.php` resolves SMTP host/user/password from configuration, supports TLS/SSL schemes and authentication, and sends through the SMTP connection. The default config uses SMTP host `localhost:587`, username `%u`, and password `%p`.
- Default `sendmail_delay` is 0 seconds; it can impose a minimum interval between sends when configured above zero.

### Sent and Drafts persistence
- `rcmail_sendmail::save_message()` stores a draft in the configured Drafts mailbox when in savedraft mode. For a sent message, it uses the submitted `_store_target` or configured `sent_mbox`, unless `no_save_sent_messages` is enabled.
- Before appending a message, the method checks whether the target folder exists and is subscribed; it creates or subscribes the folder if needed.
- Defaults: `drafts_mbox = 'Drafts'`, `sent_mbox = 'Sent'`, and `no_save_sent_messages = false`.
- `program/actions/mail/send.php` removes the previous saved draft after a successful send or save operation when the draft-save identifier is present. Runtime must verify the exact transition and IMAP state.

### Draft autosave
- Default `draft_autosave = 300` seconds (five minutes), and the value can be changed in user preferences.
- `program/actions/mail/compose.php` exposes the effective draft mailbox and autosave value to the client when a Drafts mailbox is configured.
- `program/actions/settings/prefs_save.php` persists the user-level `draft_autosave` preference. Runtime must verify actual effective preference and the autosave request/persistence behaviour.

### Session and security-related defaults
- Default `session_lifetime = 10` minutes; session storage defaults to the database driver unless configured otherwise.
- `program/lib/Roundcube/rcube.php` sets PHP session cookies to use cookies only, sets HttpOnly, sets Secure according to HTTPS detection, and applies the configured session lifetime and SameSite policy.
- `program/lib/Roundcube/rcube_session.php` uses a time-slot based authentication cookie and optionally binds sessions to client IP when `ip_check` is enabled. Default `ip_check = false`.
- Default `force_https = false`; deployment must configure HTTPS at the application or trusted reverse-proxy boundary. The runtime test uses HTTP only inside the isolated local test network and is not a production security posture.
- The sample `des_key` in defaults is a placeholder. The Docker image supplies a generated/runtime key; record the actual key only as present/absent/length metadata, never capture the secret value.
- Default `use_secure_urls = false`; this is a separate URL-token feature, not a replacement for HTTPS or session protections.

### Configuration and integration boundaries
- Default IMAP host is `localhost:143`; default SMTP host is `localhost:587`; SMTP username/password placeholders are `%u` and `%p`.
- The test harness overrides the IMAP/SMTP hosts and ports to GreenMail. This is a test-only configuration.
- Roundcube's application database stores user/configuration/session/response metadata; actual mailbox messages, Drafts and Sent items are stored by the IMAP service. Do not conflate Roundcube SQL metadata with mail-folder storage.
- The source default recipient-count cap is zero (unlimited at the Roundcube application layer), but SMTP provider/server policies and rate limits remain separate contracts.

### Recipient input control and browser interaction
- `skins/elastic/ui.js::recipient_input()` transforms the original To/Cc/Bcc field into a tokenized visible input plus recipient chips; the original field is hidden and used for form serialization.
- The widget parses recipient addresses when separators such as comma, semicolon, or space are entered; Enter commits only when the autocomplete popup is not visible.
- The initial Playwright script interacted with the wrong control/commit sequence and received a recipient-required alert. The visible-input DOM and separator handling have now been inspected at the pinned source revision. The corrected script uses the visible input and an explicit comma separator, then asserts the serialized hidden field value before sending.


## Formal source-rule follow-up — five additional facet records

A follow-up inspection at the same immutable Roundcube revision added five narrowly scoped sourceRules to the structured capture. These are not claims of complete facet coverage:

- `RC-SRC-API-001` — `program/actions/mail/list.php`: the mailbox-list AJAX handler validates selected list inputs, synchronizes the current folder, fetches headers and emits a response. It is not a complete API inventory.
- `RC-SRC-IDENTITY-001` — `program/lib/Roundcube/rcube_session.php`: the session factory selects the configured storage driver (default `db`); session start derives lifetime from `session_lifetime`. This does not establish credential verification, rate limiting or lockout.
- `RC-SRC-AUTHZ-001` — `program/lib/Roundcube/rcube.php::storage_init()`: the storage driver receives mailbox host, username, port, SSL mode and decrypted session password from the authenticated session. This explains the tested mailbox binding but does not prove every action/resource authorization check.
- `RC-SRC-ERRORS-001` — `program/lib/Roundcube/rcube_smtp.php::send_mail()` and `_conn_error()`: SMTP MAIL FROM/RCPT TO failures are recorded with stage-specific error labels and response details, and the send path returns false. The runtime fault matrix corroborates only its tested rejection cases.
- `RC-SRC-INTEGRATIONS-001` — `docs/INSTALL.md`, `program/lib/Roundcube/rcube.php::storage_init()`, `smtp_init()` and `get_dbh()`: Roundcube documents separate HTTP, IMAP, SMTP and PDO database dependencies and initializes distinct storage, SMTP and SQL metadata connections.

All five records reference the existing pinned source artifact `RC-EV-SOURCE`. Runtime-supported labels apply only to the narrow linked behaviours; none closes the broader facet automatically. The root and research-workspace Roundcube capture copies are kept synchronized.
