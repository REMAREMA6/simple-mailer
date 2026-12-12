# Roundcube Webmail 1.7.7 — Inbox empty state, new arrival, refresh, and IMAP interruption/recovery

- Workflow: [Roundcube runtime capture run #46](https://github.com/REMAREMA6/simple-mailer/actions/runs/48828579768) — **passed**.
- Artifact: [16545744299](https://github.com/REMAREMA6/simple-mailer/actions/runs/48828579768/artifacts/16545744299)
- Artifact SHA-256: `7c107ee9a76515efd3660af689a46c6e65d3709caaf98151ccea570ceb814df1`
- Artifact size: 5,526,285 bytes; retention through 2027-01-10.
- Source: `roundcube/roundcubemail@3b774bc6272db5eeb680a802d83eb75d86a6fbb6`
- Runtime: Roundcube 1.7.7 Apache image (sha256 `78658af19b96e0e82071f83e2de2ca5c398bb2157d342a7869fcd64a18c0515a`), GreenMail 2.1.15 (sha256 `309ba544ea482e5d4265d09921cdab07c8dad2cc4481d715c9b8ff5d3f0a149f`), Ubuntu 24.04, Chromium 143 / Playwright 1.57.0.
- Safety: synthetic mailbox and messages only; all SMTP/IMAP traffic remained within the isolated Actions environment.

## Scenario A — empty Inbox

1. Authenticated to the synthetic `test1@localhost` mailbox.
2. Used IMAP to delete and expunge the three existing synthetic Inbox messages. Drafts and Sent were not modified.
3. Explicitly navigated to `?_task=mail&_mbox=INBOX`; Roundcube remembers the previously selected folder, so selecting only the Mail task is insufficient.
4. Inspected the rendered Inbox and message rows.

**Observed:** Roundcube rendered “The list is empty.” and “Mailbox is empty”; zero message rows were present. The independent IMAP verifier later confirmed that the original seed subject was absent from INBOX.

## Scenario B — new arrival and manual refresh

1. Left the empty Inbox open in the browser.
2. Submitted one synthetic incoming message through GreenMail SMTP:
   - From: `arrival@example.test`
   - To: `test1@example.com`
   - Subject: `RC-ARRIVAL-REFRESH-001`
   - Body: synthetic test content.
3. Activated Roundcube's visible Refresh control (title: “Check for new messages”).
4. Inspected the refreshed message list.

**Observed:** The new message appeared in the Inbox after manual refresh. The independent IMAP check found it in INBOX with no flags (`FLAGS ()`), confirming it remained unread after list refresh.

## Scenario C — IMAP interruption and recovery

1. Kept the authenticated Inbox open with the new message visible.
2. Disconnected GreenMail from Roundcube's private Docker network while leaving the service running.
3. Activated the visible Refresh control and captured the `check-recent` request and rendered page.
4. Reconnected GreenMail to the same network.
5. Reloaded the Inbox and checked the message list.

**Observed interruption:** Roundcube's `POST /?_task=mail&_action=check-recent` request returned HTTP 200, but the response was an application-level server error rendered in the UI: “Could not connect to greenmail:3143” (temporary DNS resolution failure). Therefore HTTP 200 alone must not be interpreted as successful IMAP refresh.

**Observed recovery:** After GreenMail was reconnected, the authenticated Inbox loaded and `RC-ARRIVAL-REFRESH-001` was visible again. The independent IMAP verifier also found the message in INBOX.

## Independent mailbox verification

The final verifier passed all checks:

| Check | Result |
|---|---|
| Original seed message removed from INBOX | Confirmed absent |
| New arrival found in INBOX | Found |
| New arrival IMAP flags | Empty (`FLAGS ()`), unread |
| Saved draft remains in Drafts | Found |
| Individual sent message remains in Sent | Found |
| SMTP-recovery retry remains in Sent | Found |
| Autosaved draft remains in Drafts | Found |

## Supported Reference Software Rules

- An empty INBOX is represented by an empty message list and explicit “Mailbox is empty” feedback.
- After an incoming message is accepted by the local IMAP service while the Inbox is open, activating Roundcube's Refresh control updates the list to show the new message.
- If the IMAP host is unreachable during refresh, Roundcube can return HTTP 200 for the AJAX request while displaying an application-level server error. Inspect the response body/UI, not only the HTTP status.
- Once IMAP connectivity is restored, reloading the Inbox recovers the message list; the newly arrived message remains stored and unread.

## Limits

- The outage was injected by disconnecting GreenMail from the private Docker network. It demonstrates a host-unreachable/DNS failure, not every IMAP 4xx/5xx response, socket timeout, authentication failure, or partial command failure.
- Recovery was verified by reloading the Inbox after reconnect; automatic background recovery without a user refresh/reload was not established.
- The new message was accepted by the local GreenMail sink only; no external delivery was attempted.
- This capture does not establish real-provider polling cadence, push/IDLE behaviour, or provider-specific delivery guarantees.
- The capture remains incomplete for unrelated properties and other research-queue items.

## Capture integrity

Machine-readable browser observations, screenshots, DOM/control snapshots, request/response event records, video, container logs, and independent IMAP mailbox verification are retained in the Actions artifact. The Software Rules record is `Reverse Engineering Workspace/software-rules/roundcube-capture.json`.
