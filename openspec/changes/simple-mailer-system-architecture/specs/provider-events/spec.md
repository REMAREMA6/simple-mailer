# Spec Delta

## Purpose

Defines authenticated Brevo delivery and bounce event ingestion.

## ADDED Requirements

### Requirement: Provide a dedicated provider event endpoint
The application SHALL expose a dedicated HTTPS endpoint for Brevo to report supported delivery and bounce events. This endpoint is a machine-to-machine webhook, not an inbound mailbox or a public user-facing email address.

#### Scenario: Brevo reports an event
- **WHEN** Brevo sends a supported event to the configured endpoint
- **THEN** the application SHALL authenticate and validate the event before processing it.

### Requirement: Protect provider events with a secret
The endpoint SHALL be exempt from browser-session login, but SHALL use a server-held secret and the authentication/verification mechanism supported by Brevo. A valid event MUST be authenticated before it can read or mutate event or recipient state. Secrets SHALL NOT be committed to source control, exposed to clients, or written to logs.

#### Scenario: Event has invalid authentication
- **WHEN** an event is missing valid authentication
- **THEN** the endpoint SHALL reject it without changing recipient or send-history state.

### Requirement: Process provider events idempotently
The system SHALL persist provider event identity/provenance and apply each event at most once to the relevant recipient attempt.

#### Scenario: Brevo retries an event
- **WHEN** the same provider event is delivered more than once
- **THEN** the system SHALL avoid duplicate state changes and duplicate history counts.

## Authority

Owner decision dated 2026-12-12; Brevo webhook capabilities and verification details must be confirmed against current provider documentation and the owner's account before implementation is declared complete.
