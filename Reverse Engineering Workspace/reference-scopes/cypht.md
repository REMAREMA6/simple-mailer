# Cypht runtime reference scope

**Pinned source:** `cypht-org/cypht@3020c01d54dd27d6ed7518d1579dad18ea6294a2`  
**Licence:** LGPL-2.1  
**Workflow:** [Cypht reference runtime capture](../../.github/workflows/cypht-runtime.yml)  
**Collector:** [cypht-runtime.mjs](../scripts/cypht-runtime.mjs)

## Runtime safety boundary

- Run the exact pinned source in an isolated GitHub Actions Docker network.
- Use only a disposable MariaDB instance and a synthetic Cypht application account.
- No real mailbox credentials, external mail server, real recipient or external delivery is involved in the initial run.
- The initial run focuses on the application login/session and UI. It does not claim that mailbox operations have been runtime-tested.

## Initial scenarios

- Unauthenticated route and visible login form.
- Invalid application credentials and resulting message.
- Valid synthetic application credentials and authenticated home view.
- Responsive rendering at 390, 768 and 1440 CSS-pixel widths.
- Logout and return to the login form.
- Capture screenshots, DOM snapshots, controls, request/response metadata, console messages, container logs and exact source revision.

## Follow-on runtime scenarios

After the initial application-session capture, extend the isolated setup with GreenMail and test:
- IMAP account connection and folder/message listing.
- Opening a message and read-state changes.
- SMTP submission and Sent-copy behaviour.
- Draft save/reopen/edit and attachment restoration.
- SMTP recipient/DATA failures and connection interruption.
- Scheduled-message storage and actual execution trigger.
- Effective cookie attributes, CSRF handling, API request/response paths and repeated performance samples.

These are reference research scenarios only. Do not interpret the results as Simple Mailer product decisions.
