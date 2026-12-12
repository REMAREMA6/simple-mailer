# Item 11 — provider-neutral batch limits and scheduling rules

**Status:** Research complete at the provider-neutral level; provider-specific values remain intentionally unresolved.
**Scope:** Simple Mailer is a single-owner utility. This document records constraints that apply regardless of provider and a checklist for completing the selected provider contract. It does not select SendGrid or another provider.

## 1. Keep provider limits as runtime configuration

There is no universal email-provider recipient-per-request limit, request-rate limit, quota, payload-size limit, or scheduling horizon. Do not encode a guessed number as a product default.

When a provider is selected, record and verify these independent limits from its current official contract:

| Limit | Meaning | Required handling |
|---|---|---|
| Recipients per request | Maximum recipient envelopes accepted by one request | Split a recipient list so no request exceeds the provider's actual cap. |
| Personalizations/messages per request | Maximum individual message envelopes in one request | Apply independently from total recipient count. |
| Request rate | Requests allowed per time interval | Pace requests separately from recipient batch size. |
| Account quota | Daily/monthly or plan-specific sending allowance | Check before starting and show when a job cannot proceed. |
| Payload size | Total message/request size, often including attachments | Validate before submission; do not assume recipient count is the only constraint. |
| Scheduling horizon | Furthest future time the provider accepts | Use provider scheduling only within its documented horizon. |
| Scheduled-job control | Whether a queued send can be paused/cancelled and until when | Expose only operations actually supported by the chosen provider. |

The effective batch must satisfy every applicable request constraint at once. If the provider limits both recipient count and message-envelope count, split using the stricter constraint. Request-rate throttling is a separate pacing layer; reducing recipients per request does not by itself satisfy a requests-per-minute limit.

## 2. Provider-neutral batch algorithm

1. Validate and normalize the imported addresses before a job starts; preserve the original input for diagnostics.
2. Remove exact duplicate recipients according to a documented comparison policy before submission. Do not silently assume that every provider treats case or internationalized addresses identically.
3. Freeze the job's message content and recipient snapshot when the owner confirms the send. A later edit must not silently mutate a running job.
4. Read the selected provider's current limits and account eligibility. If limits are unavailable or stale, stop before sending rather than guess.
5. Partition recipients into deterministic, ordered batches that fit the provider's per-request constraints.
6. Apply a separate request-rate gate. Respect provider retry instructions such as a Retry-After response when present; use bounded backoff for transient throttling and service failures.
7. Submit batches sequentially for the personal-tool baseline. Parallelism is unnecessary until measured evidence demonstrates a need.
8. Persist each batch's state before and after submission. Distinguish pending, submitting/unknown, accepted, rejected, and failed states.
9. Report accepted/submitted separately from delivered. A successful API response or SMTP acceptance is not proof that the recipient mailbox received the message.
10. Never blindly replay a batch whose outcome is unknown. Reconcile with a provider idempotency key or status lookup if the selected provider supports it; otherwise surface an ambiguous state for deliberate operator resolution.

## 3. Failure and retry boundaries

- A clear permanent validation/authentication/policy rejection should not be retried unchanged.
- A clear transient rejection may be retried only under the provider's documented policy and bounded retry budget.
- A timeout or connection loss after request transmission can leave acceptance ambiguous. A retry can duplicate mail unless the provider offers a reliable idempotency/reconciliation mechanism.
- Keep already accepted batches out of the retry set.
- Retain the recipient-to-batch mapping so the owner can understand partial completion.
- Do not claim exactly-once delivery. The application can prevent known duplicate submissions within its own job state, but cannot promise exactly-once mailbox delivery across an external provider boundary without an appropriate provider contract.

SMTP-specific boundary: RFC 5321 defines the positive completion response after DATA as the server accepting responsibility for delivery/relay. It does not establish final mailbox delivery. SMTP retry guidance is not a universal substitute for a provider's API rate/quota policy.

## 4. Scheduling rules independent of provider

- Treat an owner-entered local date/time as a local-time input with an explicit timezone. Convert and persist the resolved instant in UTC; also retain the timezone identifier and original local input for display/audit.
- Reject invalid or ambiguous local times unless the owner explicitly resolves the daylight-saving transition.
- Display the next scheduled run in the owner's local timezone and identify the timezone in the UI.
- If the provider supports native scheduling and the requested time is within its current horizon, prefer that capability when its cancellation and status semantics are sufficient.
- If native scheduling is unavailable or the requested time is outside its horizon, a small persisted local scheduler is the fallback. It must survive application/browser restarts; a browser tab timer alone is not durable scheduling.
- A local scheduled job should have a stable job ID, scheduled UTC instant, frozen recipient/message snapshot, provider reference when available, and explicit state. On restart, reconcile in-flight/unknown submissions before sending anything again.
- Keep scheduling and inter-batch pacing distinct: scheduling determines when a job starts (or when a batch is released); pacing controls spacing between requests once the job is running.
- For a single-owner application, one durable local job record and a simple background runner are proportionate. No distributed queue or multi-tenant scheduler is justified by current scope.

## 5. What is deliberately not decided

The actual provider is not selected. Therefore these remain **provider-selection dependencies**, not defaults:
- recipient and personalization caps;
- requests-per-second/minute limits and burst behaviour;
- account quota and plan restrictions;
- maximum payload size and attachment rules;
- scheduled-send horizon and precision;
- pause/cancel cutoff and cancellation guarantees;
- idempotency support, status lookup and ambiguous-timeout reconciliation;
- exact acceptance response and delivery-event semantics.

Once the owner selects a provider, add a dated contract record with the provider name, API/SMTP transport, account/plan context, official documentation URLs, verified values, effective date, and a small contract test. Keep the provider-neutral rules above unchanged unless the product scope changes.

## 6. Existing provider example — not a selection

The existing SendGrid example remains illustrative only. Its currently reviewed docs describe a 1,000-personalization maximum, 1,000 total recipients per request, a payload-size restriction, a 72-hour Mail Send scheduling horizon, and HTTP 202 acceptance. Those values must not become Simple Mailer constants unless SendGrid is selected and the owner's account/plan is checked.

- Existing research: `Reverse Engineering Workspace/research/provider-contracts/sendgrid-example.md`.
- Official Mail Send limits and request schema: https://www.twilio.com/docs/sendgrid/api-reference/mail-send and https://www.twilio.com/docs/sendgrid/api-reference/mail-send/mail-send
- Official SendGrid scheduling horizon: https://www.twilio.com/docs/sendgrid/for-developers/sending-email/scheduling-parameters
- Official SendGrid error/limit responses: https://www.twilio.com/docs/sendgrid/api-reference/mail-send/errors

## 7. Standards boundary

- RFC 5321 §4.2.5 and §6.1: SMTP positive completion after DATA establishes server acceptance/responsibility; it is not a guarantee of final delivery.
- RFC 5321 §4.5.4: SMTP retry/queue behaviour is described for SMTP transport. Provider HTTP API throttling, account quotas and scheduled-send APIs remain provider-specific.

Reference: https://www.rfc-editor.org/rfc/rfc5321/
