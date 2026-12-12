# Initial research findings

**Status:** initial desk research plus runtime captures. Smart-Mass-Mailer happy-path and controlled SMTP partial-failure runs, Roundcube browser runs, and JMAP component tests have been executed; see the linked capture reports and feature matrix.

## Product interpretation

Simple Mailer is a single-person utility. The required workflow is contact import, one composed email, bulk delivery, provider-compliant batching/sequencing, optional simple scheduling or delays, and a clear result summary. No newsletter, marketing automation, CRM, multi-user, scale-out, or elaborate platform features are in scope.

## Provider contract example: SendGrid (not selected as the product provider)

Official SendGrid documentation reviewed on 2026-12-11:

- Mail Send accepts a JSON request containing message details and recipient personalizations.
- The documented maximum is 1,000 total recipients per request, counting `to`, `cc`, and `bcc` across personalizations.
- A request can contain at most 1,000 personalization objects.
- SendGrid documents a `send_at` timestamp for scheduling, with a maximum horizon of 72 hours.
- The errors reference explicitly instructs clients to split requests exceeding the personalization/recipient limits.
- This proves that a fixed 200-recipient assumption is not universal. The eventual Simple Mailer batch size must be derived from the configured provider's contract and may need a safety margin.

Sources:
- https://www.twilio.com/docs/sendgrid/api-reference/mail-send
- https://www.twilio.com/docs/sendgrid/for-developers/sending-email/personalizations
- https://www.twilio.com/docs/sendgrid/api-reference/mail-send/errors

These are provider-declared API constraints, not runtime observations and not universal email rules. We still need the actual provider choice before finalizing the product's exact batch size and scheduling behaviour.

## Candidate screening

### Candidate A: nakov/Smart-Mass-Mailer

Repository: https://github.com/nakov/Smart-Mass-Mailer

Observed from public repository metadata and README:
- MIT licensed.
- C# / .NET Core console application; small repository footprint.
- README describes a narrow bulk email sender: one configured subject and HTML body, recipients from an Excel spreadsheet, one recipient per email, configurable delay between sends.
- No GUI and no newsletter/CRM platform.
- README describes intentional delay between individual messages as a way to avoid sending too aggressively.
- Last pushed 2022-02-24; repository metadata updated 2026-12-02. It is not actively pushed recently.

Source inspection (source-derived; selected behaviours now runtime-verified):
- Target framework is `netcoreapp2.0`; this is old and may make a modern hosted runner difficult.
- Uses EPPlus 4.1.0 for Excel input and System.Net.Mail SmtpClient for SMTP delivery.
- Reads `email` and `name` columns from the first worksheet.
- Sends one message per recipient and sleeps for a configured number of milliseconds after each send.
- SMTP host/user/password and sender details are configured in JSON.
- It does not implement provider API request batching, durable scheduling, per-batch retry state, or a robust completion report. A controlled runtime failure now confirms that an SMTP 451 on the second recipient raises an unhandled exception, leaves the first accepted message intact, exits non-zero, and omits final completion output.
- Potentially useful only for the narrow import + one-recipient-per-message + pacing flow.

### Candidate B: itslucifero/smtp-bulk-sender

Repository: https://github.com/itslucifero/smtp-bulk-sender

Observed from public repository metadata and README:
- Small Python SMTP script that claims to send the same letter to a list.
- No GitHub-detected licence.
- Last pushed 2023-07-19.
- README is minimal and labels the script educational.
- It may be easy to execute but is not a strong evidence source without further source review; do not treat it as a reliable design reference.

### Candidate C: umluizlima/email-sender

Repository: https://github.com/umluizlima/email-sender

Observed from public repository metadata and README:
- MIT licensed Python service; supports Mailjet and SendGrid adapters.
- README describes FastAPI, Pydantic, Celery, RabbitMQ, Docker and async task processing.
- Last pushed 2022-01-06.
- More infrastructure than Simple Mailer needs. Excluded as a primary runtime reference unless a specific send/adapter detail cannot be established more simply.

## Provisional direction

Use Smart-Mass-Mailer as the first narrow runtime candidate because it is the closest match to the simple contact-list-to-bulk-send workflow and avoids a large marketing platform. Limit inspection to import, message composition, per-recipient send, pacing, and observable failure/completion behaviour.

Do not copy its architecture or assume its delay-based SMTP approach is appropriate for the eventual provider. Its old .NET 2.0 target is a known execution risk. If it cannot be run reliably in GitHub Actions with a local SMTP sink, stop and document the limitation rather than spending time modernizing the reference.

## Runtime safety

Any run must route SMTP to a local test mail sink such as Mailpit, use synthetic addresses and content, and verify received messages through the sink API. No real provider credentials or real recipients are needed for this first capture.

## Unknowns

- Which delivery provider Simple Mailer will use.
- Its actual per-request recipient limit, rate limits, sender quota, and scheduling horizon.
- Whether Simple Mailer should pace between individual recipients, between batches, or both.
- Whether import should support CSV only or Excel too; CSV is the simplest starting hypothesis, not a confirmed requirement.
- Remaining unknowns include invalid/blank/duplicate import rows, SMTP connection/DATA failures, retry/restart/idempotency, provider-specific HTTP batching/rate limits, and durable scheduling.
