# SnappyMail runtime reference scope

**Pinned source:** `the-djmaze/snappymail@0e1f52677e54c3caed7ca70120a22a8e058808d3`  
**Licence:** AGPL-3.0  
**Workflow:** [SnappyMail reference runtime capture](../../.github/workflows/snappymail-runtime.yml)

## Runtime safety

- Build the exact pinned source into the repository's own Docker image.
- Run SnappyMail and GreenMail on an isolated Docker network.
- Use one synthetic mailbox account at `user@example.test`, synthetic message content and a disposable data volume.
- Seed the mailbox through local SMTP; no external provider or real recipient is involved.
- The container entrypoint creates an admin password file. It is not included in the uploaded artifact; the workflow removes any copy before artifact upload.
- `SECURE_COOKIES=false` is used only because this local test serves HTTP. The effective cookie flags are captured and interpreted in that test context.

## Initial runtime scenarios

- Render the webmail login form.
- Authenticate to the configured synthetic IMAP mailbox.
- Capture Inbox and cookie attributes.
- Open a seeded message and verify its body.
- Preserve browser requests/responses, screenshots, HTML snapshots, container logs and effective application configuration.

## Follow-on scenarios

- Invalid mailbox credentials and session/logout lifecycle.
- Compose, SMTP send, Sent copy and Bcc handling.
- Draft create, reopen, edit and persistence.
- Attachments and MIME handling.
- SMTP/IMAP protocol failures and recovery.
- Search, folders, API actions, security headers, accessibility and performance.

These are observations about the pinned reference build only; they do not define Simple Mailer behaviour.
