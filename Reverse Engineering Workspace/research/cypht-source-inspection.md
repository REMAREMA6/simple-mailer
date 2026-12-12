# Cypht — source-derived Reference Software Rules

**Reference:** [cypht-org/cypht](https://github.com/cypht-org/cypht)  
**Pinned commit:** `3020c01d54dd27d6ed7518d1579dad18ea6294a2`  
**Commit date:** 2026-12-11  
**Licence:** LGPL-2.1 (verified from the pinned repository's `LICENSE` and `composer.json`)  
**Capture:** `software-rules/captures/cypht.capture.json`  
**Evidence class:** source-derived only. No Cypht runtime execution is claimed yet.

## Why this reference was added

Cypht is an independent, modular webmail application. Its project documentation identifies IMAP and SMTP support and also lists JMAP and Exchange Web Services. It is a useful second implementation for comparing mailbox, compose/send, scheduling, authentication, configuration and integration patterns. Its modular architecture and additional account integrations make it broader than the core email workflows, so this capture limits itself to relevant mail paths.

## Source-derived rules recorded

| Rule ID | Facet | Source location | Captured source behaviour |
|---|---|---|---|
| CYPHT-SRC-SMTP-TRANSACTION-001 | Messaging | `modules/smtp/hm-smtp.php`, `Hm_SMTP::send_message` | MAIL FROM → RCPT TO recipient checks → DATA; checks for 354 before content and final 250 after message terminator; recipient refusal stops the transaction and returns an error. |
| CYPHT-SRC-SMTP-CONNECT-001 | Integrations | `modules/smtp/hm-smtp.php`, `Hm_SMTP::__construct/connect` | Configures host/port/TLS/authentication, opens a socket, issues EHLO and negotiates STARTTLS when configured and advertised. |
| CYPHT-SRC-IMAP-SEARCH-001 | Behaviour | `modules/imap/hm-imap.php`, `Hm_IMAP::search` | Defaults to ALL search while excluding DELETED messages; supports UID lists and optional search terms. |
| CYPHT-SRC-IMAP-HEADERS-001 | Data | `modules/imap/hm-imap.php`, `Hm_IMAP::get_message_headers` | Uses UID FETCH to request FLAGS, INTERNALDATE and BODY[HEADER], then parses header and flag values. |
| CYPHT-SRC-SESSION-001 | Identity and Authentication | `lib/session_php.php`, `Hm_PHP_Session::auth/check` | Delegates credential checking to a configured authentication mechanism; logs a valid remote IP for failed login attempts; restores existing cookie-backed sessions. |
| CYPHT-SRC-SESSION-COOKIE-001 | Security Controls | `lib/session_php.php`, `set_session_params/refresh_session_cookie` | Derives Secure from request TLS; explicit cookie refresh passes HttpOnly=true. Effective ordinary session cookie flags still require runtime inspection. |
| CYPHT-SRC-SCHEDULE-001 | Background Processing | `modules/smtp/functions.php`, `send_scheduled_message/reschedule_message_sending` | Represents scheduled time in an X-Schedule message header; scheduled helper checks due time, sends via SMTP and on success removes the scheduled source and saves a Sent copy. Rescheduling stores in Scheduled before deleting the prior copy. |
| CYPHT-SRC-DRAFT-RESTORE-001 | Persistence | `modules/smtp/modules.php`, `Hm_Handler_load_smtp_is_imap_draft::process` | Reopens an IMAP draft, reconstructs compose fields and rehydrates attachment files into the session upload cache. |
| CYPHT-SRC-USER-CONFIG-001 | Configuration | `lib/config.php`, `Hm_User_Config::save` | Serializes user settings into `hm_user_settings`; optionally encrypts the serialized data; updates an existing row or inserts a new one. |

All nine rules are formally recorded in the structured capture with separate source-artifact evidence references. Their verification state is `unverified`; the capture does not promote source findings to runtime facts.

## Facet assessment

The capture includes a property inventory for all 15 facets. Source rules exist for Messaging, Integrations, Behaviour, Data, Identity and Authentication, Security Controls, Background Processing, Persistence and Configuration. Interface, Business Rules, API, Authorization and Permissions, Errors and Recovery, and Performance and Resource Behaviour remain open in this initial source pass.

## Runtime follow-up

The next Cypht runtime capture should use the pinned source commit, a disposable local IMAP/SMTP server, synthetic account/message data, and browser automation. It should capture login, inbox/folder listing, message open/read, compose, send, drafts, sent copy, scheduled message behaviour, API requests, effective configuration, error/recovery paths, cookie/security metadata, accessibility and repeatable performance samples. No external provider or real recipient should be used.

## Source and declared project context

- [Pinned README](https://github.com/cypht-org/cypht/blob/3020c01d54dd27d6ed7518d1579dad18ea6294a2/README.md) declares IMAP/SMTP, JMAP and EWS support and a module-set architecture.
- [Pinned LICENSE](https://github.com/cypht-org/cypht/blob/3020c01d54dd27d6ed7518d1579dad18ea6294a2/LICENSE) is LGPL-2.1.
- [Pinned composer.json](https://github.com/cypht-org/cypht/blob/3020c01d54dd27d6ed7518d1579dad18ea6294a2/composer.json) declares PHP >=8.1 and dependencies.
- [Pinned .env.example](https://github.com/cypht-org/cypht/blob/3020c01d54dd27d6ed7518d1579dad18ea6294a2/.env.example) documents configuration for database, sessions, authentication, IMAP and SMTP.
- [Official installation guide](https://www.cypht.org/install/) documents manual and Docker deployment.

Declared project documentation is not runtime evidence that every listed integration or feature is enabled in a given deployment.
