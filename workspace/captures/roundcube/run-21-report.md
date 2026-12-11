# Roundcube 1.7.7 — runtime capture report (GitHub Actions run #21)

**Target:** Roundcube Webmail 1.7.7  
**Pinned source revision:** `3b774bc6272db5eeb680a802d83eb75d86a6fbb6`  
**Roundcube image:** `roundcube/roundcubemail:1.7.7-apache`  
**GreenMail:** 2.1.15  
**Runner:** GitHub Actions, Ubuntu 24.04  
**Browser:** Chromium 143 / Playwright 1.57.0  
**Viewport:** 1440 × 1000  
**Workflow:** https://github.com/REMAREMA6/simple-mailer/actions/runs/48798843190  
**Raw evidence artifact:** https://github.com/REMAREMA6/simple-mailer/actions/runs/48798843190/artifacts/16529970178  
**Artifact SHA-256:** `6c21184fa61bf904118fe6478228537e33f20f68acf8f1b536c37dafb24ec81d`

## Environment and safety

The workflow installed the pinned Roundcube image and connected it to a disposable GreenMail server over an isolated Docker network. It used one synthetic mailbox and synthetic message data. No real account, recipient or external mail service was used.

The workflow independently confirmed that the synthetic seed message existed in GreenMail before opening Roundcube.

## Browser observations

| Scenario | Result | Evidence |
|---|---|---|
| Login | Successful; login POST redirected into the mail task | Browser events and login snapshot |
| Inbox | Seeded message appeared with sender, subject and date | Inbox screenshot/HTML |
| Full message | Following the message subject link with `_action=show` rendered the full message body | Full-message screenshot/HTML |
| Compose | Compose form opened; recipient, subject and body controls were used | Compose snapshots |
| Draft save | `RC-DRAFT-001` appeared in Drafts | Drafts folder snapshot |
| Draft reopen | Recipient, subject and body were restored | Reopened-draft snapshot |
| Saved response | Named response `RC reusable greeting` was created | Settings response form snapshots |
| Response insertion | Selecting the saved response in a fresh compose inserted its body; subject remained empty | Response picker and inserted compose snapshots |
| Individual send | Visible recipient token for `test1@example.com` was committed; subject `RC-SENT-001` was submitted through Send | Compose-before-send and after-send snapshots |
| Sent folder | Sent listed `RC-SENT-001` from `test1@example.com` | Sent-folder screenshot/HTML |

## Independent IMAP verification

A separate Python `imaplib` client connected to GreenMail after the browser scenarios. It searched each expected subject in the corresponding mailbox folder and fetched message flags using a separate `FETCH (FLAGS)` request.

| Folder | Expected subject | Found | Flags |
|---|---|---:|---|
| INBOX | `RC-SEED-INBOX-001` | Yes | `\\Seen` |
| Drafts | `RC-DRAFT-001` | Yes | `\\Seen` |
| Sent | `RC-SENT-001` | Yes | `\\Seen` |

All three checks passed. This independently confirms the Inbox message's read flag, draft mailbox persistence, and Sent mailbox copy.

## Confirmed runtime rules

1. Opening the full-message `_action=show` view sets the Inbox message's IMAP `\\Seen` flag in this tested scenario. A row click that only selects the preview pane is not equivalent to opening the full message.
2. Saving a populated compose form creates a Drafts item that can be reopened with recipient, subject and body restored in the same authenticated session.
3. Roundcube's named saved responses can be selected from the compose toolbar and inserted into the message body.
4. The built-in saved response is body-only in the tested editor; the subject remains empty. This does not satisfy the complete subject-and-body template requirement.
5. With a recipient committed through the visible tokenized recipient control, the Send workflow completed and the message was present in the local Sent mailbox.
6. The Sent folder UI listed the same message that the independent IMAP check found in the Sent mailbox.

## Boundaries and remaining work

- GreenMail proves local SMTP acceptance and mailbox storage only. No external delivery was attempted, so no claim about real recipient delivery is made.
- Only one synthetic mailbox, one seed message, one draft, one saved response, one sent message and one desktop viewport were tested.
- This successful-path run does not establish invalid recipient behaviour, SMTP/IMAP outage handling, retry/recovery, autosave interval, cross-session persistence, responsive layout, keyboard/accessibility details, database internals, security behaviour, or performance.
- The complete subject-and-body reusable template remains uncovered by Roundcube; its built-in saved responses are body snippets. A separate approved template-focused reference is required.

## Run outcome

**Run result: Success** Browser scenarios and independent IMAP verification both passed in run #21. The reference capture remains **incomplete** until remaining required properties are observed or explicitly justified as source-derived/unavailable/not applicable.
