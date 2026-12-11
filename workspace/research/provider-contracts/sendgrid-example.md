# Provider contract example: SendGrid

**Purpose:** illustrate how provider-specific batch and scheduling constraints should be handled. SendGrid is not confirmed as Simple Mailer's provider.

## Verified API contract

Official documentation reviewed 2026-12-11:

- Endpoint: `POST /v3/mail/send`.
- The request body has a `personalizations` array. Each personalization is an individual message envelope with its own recipient(s) and optional recipient-specific data.
- Maximum: 1,000 personalization objects per request.
- Maximum: 1,000 total recipients per request across all `to`, `cc`, and `bcc` values in all personalizations.
- Duplicate email addresses in the personalizations array are rejected.
- The full message payload, including attachments, must be under 30 MB.
- Successful request response: HTTP 202 Accepted. This means the API accepted the request; it is not proof that recipients' mail servers delivered the messages.
- `send_at` is a UNIX timestamp. SendGrid allows scheduled sends up to 72 hours in advance.
- A `batch_id` can be attached to a scheduled send to support pause/cancel operations. Batch IDs are valid for 10 days after generation; pause/cancel is not available within 10 minutes of the scheduled send time.

## Simple Mailer implications (provider-neutral)

1. Keep the recipient list and message content separate from provider-specific request construction.
2. Read the selected provider's maximum recipient count per request and applicable rate/quota limits from its actual contract.
3. Split recipients into chunks no larger than the provider's per-request limit. Example only: if the limit is 200 and there are 1,000 contacts, create five 200-recipient batches.
4. For privacy, use the provider's per-recipient personalization/envelope mechanism when available instead of placing the entire contact list into a shared visible To field.
5. Send or schedule each batch in a simple, predictable sequence. A provider's per-request recipient cap and its requests-per-minute rate limit are separate constraints.
6. Record each batch's outcome. Treat a provider's accepted response as “accepted/submitted”, not “delivered”. Report delivery only if the provider actually supplies delivery confirmation and the application chooses to use it.
7. Use provider-native scheduling when it directly meets the user's need. If the provider's schedule horizon is insufficient, use a minimal local schedule/delay mechanism; do not introduce a distributed queue for a one-person tool.
8. Do not hard-code SendGrid's limits or scheduling horizon into Simple Mailer. Confirm the selected provider before setting defaults.

## Scope boundary

This document is a declared provider contract example, not a runtime observation and not a decision to use SendGrid. No API key was used and no email was sent through SendGrid.

## Official sources

- Mail Send overview and limits: https://www.twilio.com/docs/sendgrid/api-reference/mail-send
- Mail Send request schema and HTTP response codes: https://www.twilio.com/docs/sendgrid/api-reference/mail-send/mail-send
- Personalization errors and duplicate-recipient constraints: https://www.twilio.com/docs/sendgrid/api-reference/mail-send/errors
- Scheduling parameters and 72-hour horizon: https://www.twilio.com/docs/sendgrid/for-developers/sending-email/scheduling-parameters
- Scheduled send management: https://www.twilio.com/docs/sendgrid/api-reference/cancel-scheduled-sends/retrieve-scheduled-send
