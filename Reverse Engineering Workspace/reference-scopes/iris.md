# Iris runtime reference scope

**Pinned source:** `MarcoLombardoDev/Iris@fd7ddb3f1ba735887be0a403aaea7df7769ddd58`  
**Licence:** AGPL-3.0-or-later  
**Workflow:** [Iris reference runtime capture](../../.github/workflows/iris-runtime.yml)

## Runtime safety

- The workflow checks out the immutable source revision.
- The upstream test suite uses synthetic recipient data and fake SMTP objects; it does not send to external recipients.
- The upstream GUI screenshot generator uses in-memory reserved `.example` recipients and explicitly makes no network calls or configuration writes.
- No provider account or live mail server is configured.

## Scenarios exercised by the pinned test suite

- Recipient address validation, normalization and duplicate removal.
- Parsing of plain text, CSV, XLSX/XLS, DOCX and PDF fixtures; invalid/unsupported/missing file cases.
- Company placeholder rendering and legacy placeholder compatibility.
- Message headers, UTF-8 serialization, Bcc and attachment handling.
- SMTP configuration validation, TLS/authentication branches, connection reuse, per-recipient failures, unrecoverable abort, progress callback, cancellation and error translation.
- Configuration save/reload, profile/template persistence, password obfuscation compatibility, file permissions, encoding fallback and language persistence.
- Message-file generation and packaging checks where supported by the test suite.

## GUI evidence

The upstream screenshot generator boots the actual Tk application and captures Processing, Configuration and Log tabs with controlled in-memory sample data. The screenshots are not evidence of successful SMTP delivery; they are UI-state evidence only.

## Boundaries

This workflow executes the reference's own unit and GUI tests. It does not independently establish live SMTP server interoperability, TLS certificate validation against a real server, OS-level access-control behaviour on every platform, or delivery to recipient mailboxes. Those properties remain separate runtime probes if relevant.
