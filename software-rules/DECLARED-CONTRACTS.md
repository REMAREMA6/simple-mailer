# Declared protocol and platform contracts

**Purpose:** Preserve authoritative external contracts that are relevant when interpreting the reference applications. This register is separate from runtime observations and source-derived application rules.

A listed RFC, W3C Recommendation or security standard describes the protocol/platform contract. It does **not** prove that a reference application implements it correctly, that every feature is enabled, or that Simple Mailer must adopt a particular feature. Application behaviour must still be captured from the pinned reference at runtime and/or source.

## SMTP and message submission

| Contract | Relevant sections | What the contract defines | Reference relevance |
|---|---|---|---|
| [RFC 5321 — Simple Mail Transfer Protocol](https://www.rfc-editor.org/rfc/rfc5321.html) | §3.3; §4.1.1.4; §4.2.5; §6.1 | SMTP mail transaction, DATA command, reply classes and responsibility after successful acceptance. | Roundcube, Smart-Mass-Mailer, Cypht, Iris and SnappyMail use SMTP or SMTP-related sending. |
| [RFC 6409 — Message Submission for Mail](https://www.rfc-editor.org/rfc/rfc6409.html) | §3–§5 | Message submission service and separation from MTA relay. | Helps distinguish client submission from server-to-server transport. |
| [RFC 4954 — SMTP Service Extension for Authentication](https://www.rfc-editor.org/rfc/rfc4954.html) | §4–§5 | SMTP AUTH command and challenge/response exchange. | Relevant to authenticated SMTP connections and capability negotiation. |
| [RFC 3207 — SMTP Service Extension for Secure SMTP over TLS](https://www.rfc-editor.org/rfc/rfc3207.html) | §4 | STARTTLS command and TLS upgrade sequence. | Relevant to the STARTTLS paths in Cypht, Iris and SnappyMail. |
| [RFC 3461 — SMTP Service Extension for Delivery Status Notifications](https://www.rfc-editor.org/rfc/rfc3461.html) | §4–§6 | DSN parameters such as ENVID, RET and NOTIFY. | SnappyMail source exposes optional DSN parameters when supported by the server. |
| [RFC 6531 — SMTP Extension for Internationalized Email](https://www.rfc-editor.org/rfc/rfc6531.html) | §3–§4 | SMTPUTF8 capability and internationalized mailbox handling. | Relevant when a reference advertises or negotiates SMTPUTF8. |

## Message format and attachments

| Contract | Relevant sections | What the contract defines | Reference relevance |
|---|---|---|---|
| [RFC 5322 — Internet Message Format](https://www.rfc-editor.org/rfc/rfc5322.html) | §2; §3; §3.6 | Message syntax, header fields, addresses, dates and message identifiers. | Message construction and parsing in all mail references. |
| [RFC 2045 — MIME Part One](https://www.rfc-editor.org/rfc/rfc2045.html) | §5–§6 | MIME headers, transfer encodings and multipart structure. | Attachments and message body encoding. |
| [RFC 2046 — MIME Part Two](https://www.rfc-editor.org/rfc/rfc2046.html) | §4–§5 | Media types and multipart message structures. | Multipart/alternative and multipart/mixed message bodies. |
| [RFC 2047 — MIME Header Extensions](https://www.rfc-editor.org/rfc/rfc2047.html) | §2–§5 | Encoded words in message headers. | Non-ASCII subject and display-name handling. |
| [RFC 2231 — MIME Parameter Value and Encoded Word Extensions](https://www.rfc-editor.org/rfc/rfc2231.html) | §4–§7 | Extended and continued MIME parameters. | Non-ASCII attachment filenames and parameter values. |

## IMAP and mailbox operations

| Contract | Relevant sections | What the contract defines | Reference relevance |
|---|---|---|---|
| [RFC 9051 — Internet Message Access Protocol (IMAP) Version 4rev2](https://www.rfc-editor.org/rfc/rfc9051.html) | §6.3.1 SELECT; §6.3.11 APPEND; §6.4.5 FETCH; §6.4.6 STORE; §6.4.8 SEARCH | Mailbox selection, appending messages, fetching message data, changing flags and searching. | Roundcube, Cypht and SnappyMail mailbox access and draft/Sent operations. |
| [RFC 4315 — IMAP UIDPLUS Extension](https://www.rfc-editor.org/rfc/rfc4315.html) | §2–§3 | UID-related APPENDUID, COPYUID and UID EXPUNGE responses. | Relevant where references use stable message identifiers and append/copy operations. |
| [RFC 3501 — IMAP4rev1](https://www.rfc-editor.org/rfc/rfc3501.html) | Historical protocol reference | Earlier IMAP version still used by some deployed servers and clients; superseded by RFC 9051. | Retain only when a pinned reference or test server actually negotiates/implements IMAP4rev1. |

## JMAP

| Contract | Relevant sections | What the contract defines | Reference relevance |
|---|---|---|---|
| [RFC 8620 — JSON Meta Application Protocol (JMAP)](https://www.rfc-editor.org/rfc/rfc8620.html) | Core session, request, response and state model | JMAP session discovery and JSON request/response semantics. | JMAP Webmail and any JMAP-enabled reference. |
| [RFC 8621 — JMAP for Mail](https://www.rfc-editor.org/rfc/rfc8621.html) | Email, Mailbox, Thread, EmailSubmission and related types/methods | Mail data types and mail operations over JMAP. | JMAP Webmail template/mail model and future JMAP reference comparisons. |

## HTTP, TLS, accessibility and security

| Contract | Relevant sections | What the contract defines | Reference relevance |
|---|---|---|---|
| [RFC 9110 — HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110.html) | §9; §15 | HTTP methods and response status semantics. | Login, API actions, redirects and error responses. |
| [RFC 6265 — HTTP State Management Mechanism](https://www.rfc-editor.org/rfc/rfc6265.html) | §4–§5 | Cookie creation, storage and request handling. | Session-cookie inspection in webmail references. |
| [RFC 8446 — TLS 1.3](https://www.rfc-editor.org/rfc/rfc8446.html) | §2; §4; §6 | TLS 1.3 handshake and record protection. | Secure SMTP/IMAP and web transport where negotiated. |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/) | SC 1.1.1; 1.3.1; 2.1.1; 2.4.3; 2.4.7; 2.4.11; 4.1.2 | Accessibility success criteria for non-text content, structure, keyboard operation, focus order/visibility and programmatic name/role/value. | Reference UI runtime and source comparisons. |
| [OWASP Application Security Verification Standard 5.0](https://github.com/OWASP/ASVS/tree/master/5.0) | Applicable V-series requirements by property | Verifiable application security requirements. | Security review of authentication, sessions, access control, validation and transport. Applicability must be stated per property. |

## Evidence handling rules

1. Record the exact document version, section and official URL for every contract used.
2. Do not derive an application rule solely from a protocol standard.
3. When a reference appears to implement a contract, capture the actual runtime exchange and/or source implementation separately.
4. If runtime behaviour differs from the contract, preserve the observed behaviour and record the conformance gap as a reference finding; do not silently rewrite the observation to match the standard.
5. Do not turn any declared contract in this register into a Simple Mailer product requirement during reference capture.
