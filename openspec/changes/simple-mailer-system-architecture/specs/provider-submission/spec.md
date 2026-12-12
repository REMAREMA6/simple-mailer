# Spec Delta

## Purpose

Defines the outbound provider boundary using Brevo as the selected sending platform.

## ADDED Requirements

### Requirement: Submit through Brevo
The system SHALL route outbound individual and bulk send operations through the configured Brevo integration.

#### Scenario: Provider accepts submission
- **WHEN** Brevo returns an accepted submission response for a recipient-specific request
- **THEN** the system SHALL record accepted status with the provider reference when available.

### Requirement: Enforce one recipient per message request
The provider adapter SHALL submit exactly one recipient per message request and SHALL NOT construct To, CC or BCC lists containing multiple recipients.

#### Scenario: Recipient-specific request
- **WHEN** the adapter submits a bulk recipient occurrence
- **THEN** the request SHALL contain only that occurrence's address and unsubscribe link.

### Requirement: Distinguish submission outcomes
The system SHALL distinguish queued, submitting, failed, accepted, delivered-confirmed (only with authoritative provider evidence), not-attempted and unknown outcomes.

#### Scenario: Ambiguous provider response
- **WHEN** the provider outcome cannot be determined
- **THEN** the system SHALL record an unknown outcome and SHALL NOT claim delivery or automatically resubmit the message.

### Requirement: Verify provider policy and account capability before live sending
The system SHALL keep live sending disabled until Brevo account eligibility, sender authentication, per-recipient unsubscribe-link behaviour, quota handling and applicable policy requirements have been verified.

#### Scenario: Provider capability is unverified
- **WHEN** the owner has not verified the account's support for the selected recipient-specific sending model and applicable account limits
- **THEN** the system SHALL NOT enable real sending.

## Authority

PM-SM-010 and PM-SM-011; SM-INF-PROVIDER-STATUS-001; owner decision dated 2026-12-12; Brevo published anti-spam policy is an external deployment gate.
