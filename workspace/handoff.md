# Simple Mailer — reverse-engineering research handoff

**Issue:** [#10](https://github.com/REMAREMA6/simple-mailer/issues/10)
**Research status:** Complete for the current provider-neutral reference scope. Provider-specific limits remain conditional on the eventual provider choice.

## 1. Product boundary confirmed

Simple Mailer is a personal utility for one person:

- Import contacts (CSV is a simple default candidate; not yet a user-confirmed format).
- Compose one email with a subject and message.
- Send that email to many selected/imported contacts.
- Split recipient lists into provider-compliant batches and send batches sequentially.
- Support simple scheduling or delays between batches.
- Report what the provider accepted and what failed.

No newsletter platform, subscriptions, marketing automation, CRM, segmentation, campaign analytics, multi-user administration, or scale-out architecture.

## 2. Reference examined

**Smart-Mass-Mailer** — https://github.com/nakov/Smart-Mass-Mailer

- Licence: MIT.
- Revision: `cd4a6e48eb314732bb20254fd77dd6ecc6c5369f`.
- Small C# console app.
- Uses an Excel workbook, one HTML template, SMTP, one recipient per message, and a configurable delay.
- First successful runtime capture: [GitHub Actions run #7](https://github.com/REMAREMA6/simple-mailer/actions/runs/48790407395).
- Test used two synthetic `.test` addresses and a local Mailpit SMTP sink. No real provider or recipient was involved.

## 3. Evidence-backed reference behaviour

The successful run established:
- Two valid workbook rows were processed.
- Two separate SMTP messages were accepted by Mailpit.
- Each message had only its corresponding contact in the To field.
- The same sender and subject were used; the body template substituted the contact name.
- Messages were sent sequentially, with a configured 50ms delay.
- Per-recipient and final completion output appeared.
- Mailpit captured exactly two messages.

The source inspection also found:
- Excel import rather than CSV.
- No visible invalid/blank/duplicate row handling in the inspected flow.
- No explicit retry/checkpoint/resume or partial-success recovery logic in the inspected send loop.
- No provider HTTP request batching or durable scheduling.
- An off-by-one remaining-row estimate and misleading “hours” label.

The runtime used a net8.0 compatibility override because the reference targets .NET Core 2.0 and the old images were unavailable. EPPlus 4.1.0 emitted a compatibility warning. This limitation is recorded in the capture; framework-specific behaviour is not claimed as a faithful .NET Core 2.0 reproduction.

## 4. Provider-specific batching and scheduling

SendGrid documentation was reviewed as an example only; it is not the selected provider unless the owner later chooses it.

Its Mail Send API documents:
- Up to 1,000 personalization objects and 1,000 total recipients per request.
- Duplicate recipient addresses in a personalization request are rejected.
- `send_at` scheduling up to 72 hours ahead.
- A `batch_id` for pause/cancel management of scheduled sends.
- HTTP 202 Accepted for a successfully accepted send request.

This demonstrates why the batch size cannot be assumed to be 200 or any other universal value. If the eventual provider limit is 200 and there are 1,000 contacts, Simple Mailer can divide them into five batches. The provider's request-rate limits are separate from its recipient-per-request limit.

Important status distinction: provider acceptance is not proof of delivery. The minimal UI should say “accepted/submitted” unless actual delivery confirmation is integrated.

See `workspace/research/provider-contracts/sendgrid-example.md` for the exact contract notes and official links.

## 5. Minimal implementation guidance

The research supports a small, provider-adaptable workflow:

1. Import and normalize the contact list; validate addresses and remove duplicates before sending.
2. Compose one subject/body.
3. Determine the provider's actual recipient-per-request limit and any request-rate/quota constraints.
4. Split the contact list into batches using that limit.
5. Submit batches sequentially, or schedule each batch where the provider supports it.
6. Keep simple per-batch state (pending, accepted, failed) so a transient failure does not cause already accepted batches to be blindly resent.
7. Show total recipients, batches, accepted count, failed count, and completion status.

Do not introduce distributed queues, complex workflow engines, multi-tenant controls, CRM features, or analytics. For a one-person tool, use the smallest local state mechanism that makes scheduled work and partial failures understandable.

## 6. Remaining decision

The actual email provider has not been confirmed. Therefore the final recipient limit, API rate limit, scheduling horizon, and exact provider response semantics must be checked against that provider before implementation. This is a provider-selection dependency, not a reason to study more full-featured mail platforms now.

CSV versus Excel import is also not explicitly confirmed by the owner. CSV is the simpler default candidate; do not treat it as an approved requirement until chosen.

## 7. Workspace index and validation

- `workspace/research/initial-findings.md` — scope and candidate screening.
- `workspace/research/source-inspection.md` — source-derived candidate findings.
- `workspace/research/runtime-plan.md` — runtime scenario and safety plan.
- `workspace/research/provider-contracts/sendgrid-example.md` — provider contract example.
- `workspace/captures/smart-mass-mailer-mailpit.json` — raw runtime evidence.
- `workspace/captures/smart-mass-mailer-run-7.md` — runtime capture report.
- `workspace/software-rules/capture.json` — structured Software Rules capture.
- `workspace/software-rules/README.md` — capture index.

The capture passed Software Rules schema validation and cross-record integrity validation in [validation workflow run #1](https://github.com/REMAREMA6/simple-mailer/actions/runs/48790887319). Its coverage remains explicitly incomplete for unsupported or untested behaviours; validation confirms structure and reference integrity, not exhaustive behavioural coverage.
