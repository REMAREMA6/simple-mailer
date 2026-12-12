# SnappyMail — source-derived Reference Software Rules

**Reference:** [the-djmaze/snappymail](https://github.com/the-djmaze/snappymail)  
**Pinned commit:** `0e1f52677e54c3caed7ca70120a22a8e058808d3` (2026-12-11)  
**Licence:** AGPL-3.0 (verified from pinned README and LICENSE)  
**Capture:** `software-rules/captures/snappymail.capture.json`  
**Evidence class:** source-derived only; no SnappyMail runtime execution is claimed yet.

## Why this reference was added

SnappyMail is an actively maintained webmail client and a secured fork of RainLoop. It provides an independent webmail implementation beyond Roundcube and Cypht, with separate IMAP/SMTP protocol clients and a PHP message-action layer. The pinned README documents no database requirement and PHP 8.2+ as a system requirement. The source review is restricted to mail transport, account handling, message listing, draft save and send/Sent persistence.

## Source-derived rules recorded

| Rule ID | Facet | Source location | Captured source behaviour |
|---|---|---|---|
| SNAPPY-SRC-SMTP-TRANSPORT-001 | Messaging | `MailSo/Smtp/SmtpClient.php`, `Connect/StartTLS` | Validates 220 greeting, performs EHLO/HELO, upgrades with STARTTLS when configured or auto-detected and advertised, then repeats EHLO/HELO. |
| SNAPPY-SRC-SMTP-AUTH-001 | Identity and Authentication | `MailSo/Smtp/SmtpClient.php`, `Login` | Selects configured supported SASL mechanism; if none is available on an unencrypted connection and STARTTLS is advertised, upgrades and retries; distinguishes method and credential failures. |
| SNAPPY-SRC-SMTP-ENVELOPE-001 | Messaging | `MailSo/Smtp/SmtpClient.php`, `MailFrom/Rcpt/DataWithStream` | Validates envelope paths and transaction state, accepts RCPT 250/251, gates SIZE/DSN/REQUIRETLS parameters on capabilities, expects DATA 354, dot-stuffs and checks final 250. |
| SNAPPY-SRC-IMAP-CONNECT-001 | Integrations | `MailSo/Imap/ImapClient.php`, `Connect/StartTLS` | Reads capabilities after connect, performs configured/auto-detected STARTTLS and clears cached capability state after crypto is enabled. |
| SNAPPY-SRC-IMAP-AUTH-001 | Identity and Authentication | `MailSo/Imap/ImapClient.php`, `Login` | Selects supported SASL; only falls back to LOGIN when configured and not disabled by the server; upgrades to TLS and retries when possible; distinguishes temporary failures from bad credentials. |
| SNAPPY-SRC-MESSAGE-LIST-API-001 | API | `RainLoop/Actions/Messages.php`, `DoMessageList` | Accepts GET RawKey or POST parameters, builds list criteria, requires a folder, applies HideDeleted preference and may use folder ETag/cache validation. |
| SNAPPY-SRC-DRAFT-APPEND-001 | Persistence | `RainLoop/Actions/Messages.php`, `DoSaveMessage` | Appends the new draft to the IMAP save folder with SEEN before deleting the prior draft; returns folder/UID when available. |
| SNAPPY-SRC-SEND-SENT-COPY-001 | Persistence | `RainLoop/Actions/Messages.php`, `DoSendMessage` | Submits via SMTP, then appends a Sent copy; creates a Bcc-free saved copy, retries a configured Sent folder if the requested folder append fails, and removes the original draft after the successful send path. |
| SNAPPY-SRC-ACCOUNT-CREDENTIALS-001 | Security Controls | `RainLoop/Model/Account.php`, credential accessors | Wraps IMAP and optional SMTP passwords in SensitiveString objects; uses a separate SMTP username when configured, otherwise derives it from domain settings. |
| SNAPPY-SRC-ACCOUNT-INIT-001 | Authorization and Permissions | `RainLoop/Model/Account.php`, `NewInstanceFromTokenArray` | Requires email/login/password, resolves the account domain, wraps the password, runs the account filter hook and returns null on a rejected/failed construction unless rethrow is requested. |

All ten rules are recorded in the structured capture with exact pinned file/method provenance. They remain source-derived, unverified findings.

## Runtime follow-up

The next runtime pass should build the pinned release/container in an isolated network, configure a synthetic domain and GreenMail mailbox, and exercise:
- login and session creation/logout;
- Inbox/folder list, message open/read and search;
- draft create/reopen/edit and attachment persistence;
- SMTP send, Sent copy and Bcc handling;
- SMTP/IMAP auth failures, TLS capability handling, refused recipient, DATA rejection and connection loss;
- HTTP action request/response metadata, CSRF/cookie headers, accessibility and responsive states.

Use synthetic credentials and reserved `.test` recipients only. No external mailbox or real delivery.

## Declared project context

- [Pinned README](https://github.com/the-djmaze/snappymail/blob/0e1f52677e54c3caed7ca70120a22a8e058808d3/README.md) describes SnappyMail as a lightweight webmail client, a secured RainLoop fork, no database requirement, and PHP 8.2+.
- [Pinned LICENSE](https://github.com/the-djmaze/snappymail/blob/0e1f52677e54c3caed7ca70120a22a8e058808d3/LICENSE) contains AGPL version 3.
- [Pinned SMTP client](https://github.com/the-djmaze/snappymail/blob/0e1f52677e54c3caed7ca70120a22a8e058808d3/snappymail/v/0.0.0/app/libraries/MailSo/Smtp/SmtpClient.php) and [IMAP client](https://github.com/the-djmaze/snappymail/blob/0e1f52677e54c3caed7ca70120a22a8e058808d3/snappymail/v/0.0.0/app/libraries/MailSo/Imap/ImapClient.php) document protocol implementation paths.
- [Pinned message actions](https://github.com/the-djmaze/snappymail/blob/0e1f52677e54c3caed7ca70120a22a8e058808d3/snappymail/v/0.0.0/app/libraries/RainLoop/Actions/Messages.php) contain list, draft-save and send action paths.

Declared project documentation is not runtime evidence that a feature is enabled in a specific deployment.
