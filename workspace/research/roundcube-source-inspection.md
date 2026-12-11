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
