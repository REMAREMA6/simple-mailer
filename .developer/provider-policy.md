# Brevo account and sending-policy verification

## Latest read-only account verification

Latest verification: [O-006 workflow run 49190833608](https://github.com/REMAREMA6/simple-mailer/actions/runs/49190833608), checked at **2026-12-14 01:18:55 UTC**. Sanitized evidence: [artifact 16707344090](https://github.com/REMAREMA6/simple-mailer/actions/runs/49190833608/artifacts/16707344090).

- API authentication: successful.
- Account plan: **Free**; the account API reports 300 `sendLimit` credits.
- Transactional relay: enabled.
- Sender inventory: one active sender record.
- Sending domains: zero registered domains returned; no domain was reported fully verified and authenticated.
- Account eligibility: API access is confirmed, but provider eligibility requires manual review.
- Policy review: pending owner review.

An earlier snapshot at 01:06:59 UTC reported 294 credits; the later 01:18:55 UTC snapshot reported 300. This is consistent with a daily reset between checks, but the account API does not expose the reset time or timezone. Do not claim an exact reset hour. Sender addresses, account email, organization identifiers and domain names are intentionally excluded from retained evidence.

## Quota reporting and send enforcement

- `BrevoAccountService` reads `GET /v3/account` server-side. Successful snapshots are cached for 90 seconds to respect Brevo API rate limits; failed refreshes use a short stale-cache backoff.
- The verified Free-plan allowance is 300 sends/day. The dashboard reads account-wide remaining credits and reports the daily cadence without inventing a reset time.
- The durable send guard combines the latest provider credits with the locally reserved recipient count, bounded by the configured `BREVO_DAILY_SEND_LIMIT=300`. This avoids treating the provider's retry queue as extra guaranteed capacity.
- If the provider quota snapshot is stale or unavailable, new submissions pause. If no credits remain, queued recipients are marked not sent without calling the provider.
- Daily quota updates preserve existing reservations when a provider/configured cap changes.
- Queue health is read from persisted Neon recipient attempts: processing, waiting, failed/not-sent over 30 days, and unknown outcomes requiring review.

## Release rules

- There is no recipient allowlist in the application. Recipients are user-supplied; no real recipient addresses are embedded as workflow defaults.
- The GitHub Actions manual bulk-send helper reads dispatch inputs from the runner event file rather than step environment variables, so message and recipient values are not echoed into public workflow logs.
- The application test-send route remains controlled by `BREVO_TEST_SENDS_ENABLED`; the separate `ProductionSendGate` must continue to enforce sender/domain readiness, provider policy review, O-006 through O-010 evidence, webhook/unsubscribe verification and explicit owner enablement.
- A paid always-on host is not an MVP prerequisite. Do not create paid resources without owner approval.
- The account report is read-only. No sender, domain, DNS, plan, payment or live webhook configuration was changed. No email was sent by CI or the assistant during this verification.

## Provider content classification

Brevo distinguishes marketing from transactional messages by purpose and content, not merely by which API endpoint is used. Transactional email is informational and triggered by a recipient action; promotional content makes a message marketing. Brevo requires active, explicit, specific consent for marketing contacts and prohibits unsolicited or purchased lists. The owner must confirm the intended message category and recipient-permission basis before live sending is considered.

## References

- Brevo account details API: https://developers.brevo.com/reference/get-account
- Brevo Free plan daily sending limit: https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan
- Brevo anti-spam policy: https://help.brevo.com/hc/en-us/articles/209405205-What-is-the-anti-spam-policy-of-Brevo
- Marketing vs transactional classification: https://help.brevo.com/hc/en-us/articles/360021196220-What-are-the-differences-between-marketing-transactional-and-automation-emails
- API rate limits: https://developers.brevo.com/docs/api-limits
- Sender and domain setup: https://developers.brevo.com/docs/getting-started-with-senders-and-domains