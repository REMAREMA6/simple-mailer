# Proposed reference scope: Roundcube Webmail

**Status:** Owner approved Roundcube as the first reference on 2026-12-11. Runtime execution and source inspection are now authorized.

## Target identity

- Project: Roundcube Webmail
- Repository: https://github.com/roundcube/roundcubemail
- Approved stable release: 1.7.7; immutable source commit: 3b774bc6272db5eeb680a802d83eb75d86a6fbb6
- Tag: 1.7.7 (annotated tag object a661375f284e15c8b5d83eabde95ba154502d42a; signed tag verification reported valid). The originally screened master revision was a development snapshot, and its README explicitly warned it was not a stable release; the approved project is therefore pinned to the signed stable 1.7.7 release for reproducible installation.
- Licence reported by GitHub repository metadata: GNU General Public License v3.0 (GPL-3.0). Verify the exact licence file at the pinned revision before execution.
- Project activity at screening: repository pushed 2026-12-11; not archived; active public repository.
- Proposed environment: isolated GitHub Actions Ubuntu runner; containerized Roundcube plus disposable GreenMail IMAP/SMTP test server and a database service; Playwright/browser automation for the UI.
- Data: synthetic mailbox account(s), synthetic messages, and .test recipients only. Network egress to external mail servers must not be used for delivery.

## Why this candidate

Roundcube is an established browser-based IMAP webmail application. Its official project feature description includes message management, MIME/HTML mail, external SMTP, and canned response templates. Its user documentation describes composing, saving drafts, reopening drafts, autosaving drafts, and inserting saved responses into the message body.

Important limitation: Roundcube's documented canned responses are text snippets inserted into the body at the cursor; the documentation explicitly says they are not complete message templates containing subject, body, or attachments. Therefore Roundcube can provide runtime evidence for reusable saved response snippets, but it does not by itself establish the owner's full desired template behaviour if that means selecting a saved subject-and-body message. That gap must be addressed by finding and approving a second suitable reference or by marking unsupported properties as gaps; do not silently equate snippets with full templates.

## Included study scope

1. Inbox and receiving: mailbox login/connection, inbox listing, message open/read, unread/read state, incoming message appearance.
2. Individual composition and sending: recipient, subject, body, compose controls, validation, send action, success/failure feedback, sent copy.
3. Drafts: compose, explicit/automatic save, draft-folder persistence, reopen, edit, reload/session persistence, discard/delete where supported.
4. Sent: sent-folder listing and opening a sent copy; compare UI state with the local SMTP/IMAP test server state.
5. Saved responses: create/name/save a response, list/select it, insert it into a compose body, edit the inserted content, and verify saved response persistence.
6. Cross-cutting UI and behaviour: navigation, loading/empty/error states, relevant keyboard/accessibility semantics, responsive presentation at selected viewports, and state transitions.
7. Backend and platform facets: IMAP/SMTP exchanges, synchronous HTTP requests/responses, database persistence, configuration, error handling/recovery, security controls, and performance measurements where applicable and safely observable.

## Explicit exclusions

- Contacts/address-book management, LDAP, multi-user administration, enterprise deployment, plugins unrelated to the included scope, calendar/tasks, encryption/key management, marketing/newsletter functions, and other features not needed for the listed workflows.
- No real user mailbox, real credential, real recipient, or external SMTP delivery.
- No attempt to copy Roundcube source or architecture into Simple Mailer.

## Initial runtime scenarios

Each scenario will be defined with stable IDs, preconditions, expected outcomes, and stopping criteria before execution. Actual results—not expected outcomes—will become observations.

- RC-01: Start the pinned Roundcube build with a disposable mailbox and verify login/session establishment.
- RC-02: Seed a synthetic incoming message through the local test mail service; load Inbox, open the message, and record listing/read-state effects.
- RC-03: Compose and send an individual message to a .test recipient; verify the local SMTP capture and Sent folder copy.
- RC-04: Compose a message, save it as a draft, reload the browser/session, reopen it, edit it, and verify the persisted draft state.
- RC-05: Create a named saved response, select/insert it into a message body, edit the inserted text, reload, and verify the saved response remains available.
- RC-06: Submit missing/invalid recipient data and record actual validation/response.
- RC-07: Cause a controlled SMTP send failure (test server stopped or rejects the message) and record the visible and backend outcome; restore service and test recovery without assuming retry behaviour.
- RC-08: Cause a controlled IMAP interruption during a read/list operation and record error handling and recovery where safe.
- RC-09: Repeat selected flows at defined desktop and mobile viewport sizes to capture responsive interface changes.
- RC-10: Inspect the actual test database before/after relevant operations and record the schema/state changes where accessible.

## Capture and evidence plan

- Pin and record the exact source revision, container image digests, dependency versions, runner OS, PHP/runtime, database, browser, and test mail-server version.
- Run only in GitHub Actions. Use a local disposable IMAP/SMTP service (GreenMail candidate) and synthetic accounts.
- Capture browser screenshots and video, DOM/accessibility snapshots, interaction traces, HTTP traffic, IMAP/SMTP protocol evidence or test-server state, database schema/snapshots, logs, timestamps, and correlation identifiers where available.
- Save raw artifacts and readable observation reports under Reverse Engineering Workspace/captures/roundcube/; upload artifacts with GitHub Actions and link each run.
- Preserve actual raw evidence; redact credentials/session secrets before artifact upload.
- Use one-variable-at-a-time scenario variants and include invalid/failure/recovery paths.
- Review all 15 Software Rules facets and create a required-property inventory for this declared scope. Mark each property captured, partial, not observed, unknown, unavailable, conflicting, source-inferred, not applicable, or excluded. A source-inferred property does not count as runtime captured.

## Planned outputs

- Runtime scenario definitions and property/facet coverage inventory.
- GitHub Actions workflow and pinned environment configuration.
- Raw runtime evidence and observation records.
- Runtime Software Rules supported by those observations.
- Source Code Software Rules only for named gaps that cannot be adequately observed at runtime, separately labelled unverified with exact file/line and revision.
- Declared contracts separately recorded.
- Schema and cross-record integrity validation.
- Per-reference handoff with complete coverage accounting and unresolved gaps.

## Approval requested

Owner approved Roundcube as the first reference. Proceed with the stable 1.7.7 tag/commit above. The separate full-message-template requirement remains a known reference-selection gap and will be proposed separately if Roundcube's saved-response behaviour is insufficient.
