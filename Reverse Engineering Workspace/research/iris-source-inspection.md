# Iris — source-derived Reference Software Rules

**Reference:** [MarcoLombardoDev/Iris](https://github.com/MarcoLombardoDev/Iris)  
**Pinned commit:** `fd7ddb3f1ba735887be0a403aaea7df7769ddd58` (2026-09-23)  
**Licence:** AGPL-3.0-or-later (pinned `LICENSE`)  
**Capture:** `software-rules/captures/iris.capture.json`  
**Runtime workflow:** [Iris reference runtime capture](../../.github/workflows/iris-runtime.yml)

## Why this reference was added

Iris is a desktop batch email sender that extracts recipients from document files, personalizes one message per recipient, sends through SMTP, and can generate message files without sending. It is a second focused bulk-sender implementation alongside Smart-Mass-Mailer, with a separate Python/Tkinter architecture, multi-format document parsing, saved sender profiles/templates, SMTP session reuse, and explicit cancellation/recovery paths.

## Source-derived rules recorded

| Rule ID | Facet | Source location | Captured source behaviour |
|---|---|---|---|
| IRIS-SRC-IMPORT-001 | Behaviour | `iris/parsers.py`, `extract_from_file/extract_from_rows/extract_from_xlsx/extract_from_xls` | Dispatches by file extension; scans rows for email content rather than fixed column positions; iterates all workbook sheets. |
| IRIS-SRC-IMPORT-VALIDATION-001 | Business Rules | `iris/parsers.py`, `is_valid_email/normalize_email/_make_recipient/dedupe` | Normalizes address text, full-match validates, cleans/falls back company names, truncates names and deduplicates case-insensitively keeping the first. |
| IRIS-SRC-CONFIG-LOAD-001 | Configuration | `iris/config_store.py`, `candidate_paths/load` | Searches application, working and user-data locations; tries a defined encoding sequence; preserves legacy plain passwords and attachment_path. |
| IRIS-SRC-CONFIG-SECRET-001 | Security Controls | `iris/config_store.py`, `obfuscate/deobfuscate/save` | Base64 obfuscation is explicitly not encryption; POSIX save attempts mode 0600. |
| IRIS-SRC-MESSAGE-BUILD-001 | Messaging | `iris/mailer.py`, `build_message/attach_file` | Builds an EmailMessage per recipient with rendered subject/body, standard headers, optional Cc/Bcc and MIME attachments. |
| IRIS-SRC-SMTP-CONNECTION-001 | Integrations | `iris/mailer.py`, `SmtpSession.connect` | Supports implicit SSL, STARTTLS and no-TLS; EHLO, STARTTLS, second EHLO and optional AUTH capability handling. |
| IRIS-SRC-BULK-SESSION-001 | Background Processing | `iris/mailer.py`, `SmtpSession.ensure_connected/send` | Reuses one SMTP connection, checks with NOOP, reconnects when dead and retries a send once after specified connection-drop exceptions. |
| IRIS-SRC-BULK-OUTCOME-001 | Errors and Recovery | `iris/mailer.py`, `send_bulk/_pause` | Records per-recipient success/failure, aborts on authentication/DNS/refused-connection errors, marks remaining recipients not attempted, and uses interruptible pacing. |
| IRIS-SRC-GUI-WORKER-001 | Interface | `iris/gui.py`, `IrisApp._start_send/_send_completed` | Runs sending in a daemon thread, reports per-recipient progress, removes successful rows and dispatches UI updates through the UI-thread handoff. |
| IRIS-SRC-TEMPLATE-PROFILE-001 | Persistence | `iris/config_store.py`, profile/template sections and mutations | Stores named sender profiles and message templates in separate config sections and loads them as structured records. |
| IRIS-SRC-OFFLINE-EXPORT-001 | Persistence | `iris/msgwriter.py`, `save_eml/save_msg_via_outlook/save_message/clean_output_directory` | Generates .eml files, uses Outlook COM for .msg when available, falls back to .eml, chooses unique paths and only removes generated .msg/.eml files from its output directory. |

All eleven rules are recorded in the structured capture with pinned file provenance. They remain source-derived findings and are not automatically transferable to other software.

## Runtime capture

The dedicated workflow runs the reference's full pytest suite and executes its actual GUI screenshot generator under Xvfb. The upstream tests use synthetic fixtures and fake SMTP objects; the screenshot generator explicitly uses in-memory reserved example data and makes no network calls. The runtime workflow preserves test output, screenshots, dependency metadata and the exact source revision as artifacts.

The capture must be updated with the actual run result after the workflow completes. A successful unit test run is evidence of the tested code paths under the test harness; it is not evidence of live-provider delivery.


## Performance evidence

A separate controlled profile [#48993229443](https://github.com/REMAREMA6/simple-mailer/actions/runs/48993229443) sent 1, 10, 100, 1,000 and 5,000 synthetic recipients through the in-process SMTP server with one session per batch and zero send errors. The 5,000-message run took 22.984 seconds (217.54 messages/second), with 110,453,296 bytes traced peak allocation and 150,020 KiB process peak RSS. The test server retains all messages in memory; these figures are environment-specific and not a production performance target.
