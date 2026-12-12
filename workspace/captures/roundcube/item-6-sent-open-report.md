# Ordered work queue item 6 — open sent messages and verify contents

**Status:** Runtime captured and independently verified.  
**Reference:** Roundcube Webmail 1.7.7, source commit `3b774bc6272db5eeb680a802d83eb75d86a6fbb6`.  
**Workflow:** [GitHub Actions run 48964459502](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964459502).  
**Evidence artifact:** [roundcube-item-6-sent-open, artifact 16612441939](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964459502/artifacts/16612441939).  
**Artifact SHA-256:** `efd05cf52393a971dead7a98688a524f6627d1b28d11e67cf87aec4e105a8eb4`.

## Environment

- GitHub Actions Ubuntu 24.04.
- Roundcube 1.7.7 Elastic skin; image digest `sha256:78658af19b96e0e82071f83e2de2ca5c398bb2157d342a7869fcd64a18c0515a`.
- GreenMail 2.1.15; image digest `sha256:309ba544ea482e5d4265d09921cdab07c8dad2cc4481d715c9b8ff5d3f0a149f`.
- Playwright 1.57.0 / Chromium 143.
- Disposable synthetic mailbox `sentbox@greenmail`; test recipient `recipient@example.test`. No external SMTP relay or real recipient.

## Browser observations

1. Authenticated through the visible Roundcube login UI.
2. Composed and sent a message through Roundcube's visible Send control.
3. Opened the Sent folder and observed the message row for `RC-SENT-OPEN-001`.
4. Opened that Sent item in the message preview and verified the visible subject, recipient, and complete two-line body.
5. Captured the message list, opened-message view, HTML, browser video, HTTP request/response metadata, and service logs.

## Independent mailbox verification

GreenMail IMAP fetched the full RFC822 message from Sent (UID 1). The independent verifier confirmed:

- From: `sentbox <sentbox@greenmail>`
- To: `recipient@example.test`
- Subject: `RC-SENT-OPEN-001`
- Message-ID: `<efffd42e16ace7445b4fc9c483f97631@greenmail>`
- Body exactly matched the two lines rendered in the browser.

This independently confirms the Sent copy's stored headers and body rather than relying only on Roundcube's list preview.

## Outcome and limits

Item 6 is complete. Roundcube's Sent folder can be opened and a sent message's content inspected; the rendered content agrees with the independent IMAP RFC822 copy. This capture covers a plain-text message in one pinned Roundcube release and a local synthetic mailbox. HTML MIME, attachments, multiple identities, and external-provider Sent-copy policies were not tested.

Raw evidence includes `01-compose-before-send.png`, `02-sent-folder-list.png`, `03-sent-message-open.png`, the corresponding HTML snapshots, a browser video, `observations.json`, `imap-verification.json`, and service/image-digest logs.
