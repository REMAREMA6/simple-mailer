# Outcome O-009 — Brevo delivery and bounce event ingestion

### Observable result

A dedicated HTTPS endpoint receives supported Brevo delivery and bounce events. It is a machine-to-machine endpoint and does not require a browser-session cookie. Every request is authenticated using a server-held secret and Brevo's verified signature/header mechanism before event state is read or changed. Invalid requests are rejected before mutation. Valid events are schema-validated, deduplicated and associated with the correct recipient attempt using verified provider references.

This endpoint is not an inbound mailbox and does not add inbox, reply or inbound-email processing.

### Acceptance evidence

- The deployed endpoint is reachable over HTTPS and configured with Brevo's verified event contract.
- Valid authenticated events are accepted without a browser session and update only the matching recipient attempt.
- Missing, invalid or malformed authentication is rejected before state access/mutation.
- Duplicate event deliveries are idempotent.
- Event identifiers, event types, timestamps and provider-message references are validated and retained with provenance.
- Delivery and bounce states reflect authoritative event meaning; webhook receipt alone is not treated as delivery.
- No inbound mailbox or reply-processing capability is introduced.

### Authority

Owner decision dated 2026-12-12; accepted provider-events architecture and security boundary.

### Dependencies / open decisions

Depends on O-006, O-007 and O-011. Brevo's actual signing/header mechanism, supported event types, retry behaviour, identifiers and message-reference mapping must be verified against current provider documentation and account configuration.