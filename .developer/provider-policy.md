# Brevo account and sending-policy verification

## Read-only account verification

Verified from `GET /v3/account`, `GET /v3/senders`, and `GET /v3/senders/domains` on 2026-12-13 using the configured GitHub Actions secret. The sanitized retained evidence is the `brevo-account-verification` artifact from workflow run [49102883018](https://github.com/REMAREMA6/simple-mailer/actions/runs/49102883018).

- API authentication: successful.
- Account plan: Free; `sendLimit` credits: 300. Brevo documents the Free transactional send allowance as 300 emails/day.
- Transactional relay: enabled.
- Sender inventory: one active sender record.
- Sending domains: zero registered domains returned by the API.
- Account-policy eligibility: not confirmed; requires owner review.
- Recipient-permission/policy review: pending.

Sender addresses, account email, organization identifiers and domain names are intentionally excluded from the retained artifact.

## Release rules

- The product's current provider path remains test-only and allowlist-restricted. The allowlist is empty and `BREVO_TEST_SENDS_ENABLED` remains unset/false.
- There is no production-recipient send route. `BREVO_LIVE_SENDS_ENABLED` alone cannot activate one.
- Live sending requires a paid always-on Render host, a reviewed provider account and use-case classification, a verified sender and authenticated sending domain, accepted O-006 through O-010 evidence, live webhook and unsubscribe verification, and a separate explicit owner enablement.
- The default internal daily reservation ceiling is 100, below the currently documented Free plan's 300/day allowance. This is a conservative software-side cap, not evidence that the provider account is production-approved.
- No sender, domain, DNS, plan, payment, or live webhook configuration was changed as part of this verification.

## Provider content classification

Brevo distinguishes marketing from transactional messages by purpose and content, not merely by which API endpoint is used. Transactional email is informational and triggered by a recipient action; promotional content makes a message marketing. Brevo requires active, explicit, specific consent for marketing contacts and prohibits unsolicited or purchased lists. The client must confirm the intended message category and provide the corresponding recipient-permission basis before live sending is considered.

## References

- Brevo account details API: https://developers.brevo.com/reference/get-account
- Brevo Free plan daily sending limit: https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan
- Brevo anti-spam policy: https://help.brevo.com/hc/en-us/articles/209405205-What-is-the-anti-spam-policy-of-Brevo
- Marketing vs transactional classification: https://help.brevo.com/hc/en-us/articles/360021196220-What-are-the-differences-between-marketing-transactional-and-automation-emails
- API rate limits: https://developers.brevo.com/docs/api-limits
- Sender and domain setup: https://developers.brevo.com/docs/getting-started-with-senders-and-domains
