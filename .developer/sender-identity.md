# O-003 — Sender identity and verification

## Application configuration

The authenticated owner configures:
- Display name (From name, maximum 70 characters per Brevo)
- Sender email address
- Sending domain (must match the sender email domain)
- Optional default Reply-To email. It remains blank when unset; the application never infers Reply-To from the From address. Each composition must provide or confirm its own Reply-To.

The configuration is stored in the singleton Neon `sender_config` row. Changing any sender identity resets verification flags and status to `not_checked`.

## Provider status

The server uses `BREVO_API_KEY` (server-only) to query:
- `GET https://api.brevo.com/v3/senders/domains/{domainName}`: the configured domain must match the response and have both `verified=true` and `authenticated=true`.
- `GET https://api.brevo.com/v3/senders`: the exact configured sender email must exist with `active=true`.

The application stores the provider status, sender ID, check timestamp and a sanitized explanation. Missing API key, API errors or network errors produce `unavailable` and clear both verified flags. Sending remains blocked unless status is `verified` and both flags are true.

Official docs:
- [Brevo sender creation and management](https://developers.brevo.com/docs/sender-creation-and-management)
- [Brevo domain creation and management](https://developers.brevo.com/docs/domain-creation-and-management)
- [Brevo get email senders API](https://developers.brevo.com/reference/get-senders)

## Owner setup needed later

1. Add the real sending domain in Brevo.
2. Publish the exact DKIM and Brevo TXT records returned by Brevo at the domain's DNS provider. Do not invent or substitute record values.
3. Wait for Brevo to report both `verified` and `authenticated`.
4. Add the sender address and complete Brevo's verification email flow.
5. Configure `BREVO_API_KEY` in Render as a server-only environment secret.
6. Save the same sender name/email/domain in Simple Mailer and use **Refresh Brevo verification**. Both checks must pass before O-006 can send.

No real domain, sender address or API key has been assumed. Per-send Reply-To is supported by the provider payload builder; O-005 will expose the per-send override in the composer.
