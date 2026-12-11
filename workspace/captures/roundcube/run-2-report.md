# Roundcube 1.7.7 — runtime capture report, Actions run #2

**Target:** Roundcube Webmail 1.7.7  
**Source commit:** `3b774bc6272db5eeb680a802d83eb75d86a6fbb6`  
**Runner:** GitHub Actions, Ubuntu 24.04  
**Browser:** Playwright 1.57.0 / headless Chromium  
**Mail service:** GreenMail 2.1.15, local-only IMAP/SMTP  
**Roundcube image:** `roundcube/roundcubemail:1.7.7-apache`  
**Roundcube image digest:** `sha256:78658af19b96e0e82071f83e2de2ca5c398bb2157d342a7869fcd64a18c0515a`  
**GreenMail image digest:** `sha256:309ba544ea482e5d4265d09921cdab07c8dad2cc4481d715c9b8ff5d3f0a149f`  
**Workflow:** [GitHub Actions run #2](https://github.com/REMAREMA6/simple-mailer/actions/runs/48793992606)  
**Artifact:** `roundcube-1.7.7-runtime-capture` (artifact ID 16526293031; SHA-256 `7fc3bf00d43c49e7f4a87cd3c5bbe4f3d1870d12b1a79f880d36fe635790c33f`; retained until 2027-01-10).

## Environment and safety

Roundcube ran in its official Apache container on a private Docker network with GreenMail. The test account was `test1` with synthetic credentials. A synthetic incoming message was delivered to `test1@localhost`. No real mailbox, provider, or recipient was used. All SMTP traffic was confined to GreenMail.

GreenMail independently confirmed that the seed message existed in INBOX over IMAP before browser interaction. The Playwright harness recorded 258 browser request/response events, screenshots, HTML snapshots, visible control inventories, a browser video, container logs, container inspection data, and image digests.

## Runtime observations

### RC-01 / RC-02 — login and Inbox listing

- The login form was displayed.
- Submitting the synthetic username/password produced a POST to `/?_task=login` with HTTP 302, followed by a GET to `/?_task=mail` with HTTP 200.
- The Inbox displayed one message from `sender@example.test`, subject `RC-SEED-INBOX-001`, with the list count showing one message.
- The rendered Inbox was a three-column webmail layout: left application navigation, folder/message-list columns, and a message preview/content pane.

**Evidence:** `01-login.png/html/controls.json`, `02-inbox.png/html/controls.json`, `observations.json`, browser request/response trace.

### RC-03 — open and read a message

- Selecting the Inbox row opened the seeded message in the right-hand message pane.
- The subject, sender, date, message body, and message actions (Reply, Reply all, Forward, Delete, Mark, More) were rendered.
- This run did not independently inspect the IMAP `\Seen` flag before and after opening. That state transition remains pending independent protocol verification.

**Evidence:** `03-message-open.png/html/controls.json`.

### RC-04 / RC-05 — compose and save a draft

- Compose opened a form containing From, To, Subject, and body controls.
- The visible toolbar contained Save, Attach, Signature, Responses, and Spell controls.
- The right-hand options/attachments panel exposed Return receipt, Delivery status notification, Keep formatting, Priority, and “Save sent message in” (Sent selected).
- The harness entered a synthetic recipient, subject `RC-DRAFT-001`, and body, then activated Save.
- The Drafts folder subsequently listed `RC-DRAFT-001` addressed to the synthetic recipient.
- The Drafts list exposed a direct compose/reopen link containing `_draft_uid` and `_action=compose`. This run did not yet click that link to verify restoration of all fields.

**Evidence:** `04-compose-before-draft.png/html/controls.json`, `05-after-draft-save.png/html/controls.json`, `06-drafts-folder.png/html/controls.json`.

### RC-06 — create a saved response

- The response edit screen exposed a Name field, a text editor, and a Save button.
- The harness created a response named `RC reusable greeting` with synthetic body text.
- After submission, the edit screen showed the saved name and body.
- No subject field was present in the form. This agrees with the source-derived finding that Roundcube saved responses contain name, data, and HTML mode, not a subject.

**Evidence:** `07-response-form-route.png/html/controls.json`, `08-response-saved.png/html/controls.json`.

## What this run does not establish

- IMAP read flag transition (open message → `\Seen`).
- Draft field restoration after reopening or persistence across a new session.
- Individual SMTP send and Sent-folder copy.
- Saved response persistence after leaving settings and selecting it from a new compose session.
- Actual response insertion into the body.
- Invalid-recipient validation, controlled IMAP/SMTP failures, and recovery.
- Responsive viewport variants and accessibility tree details.
- The full subject+body template workflow. The form has no subject field.

These are scheduled in the next runtime iteration. Do not mark these properties captured based on this run.

## Raw artifact contents

- Login, Inbox, opened-message, compose, draft-save, Drafts-folder, response-form, and response-saved screenshots/HTML/control inventories.
- Browser video.
- `observations.json` with 258 HTTP request/response metadata events and six scenario records.
- GreenMail and Roundcube container logs and inspection JSON.
- Docker version and image digest/inspection metadata.

No authentication values or session query tokens are intentionally retained in the browser request metadata. Apache container logs may contain request paths with transient Roundcube CSRF tokens; treat raw artifacts as test evidence and do not publish them outside the research workspace without checking/redacting those tokens.
