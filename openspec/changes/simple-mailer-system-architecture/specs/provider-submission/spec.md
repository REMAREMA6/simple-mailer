# Spec Delta

## Purpose

Defines the outbound provider boundary using Brevo as the selected sending platform.

## ADDED Requirements

### Requirement: Submit through Brevo
The system SHALL route outbound individual and bulk send operations through the configured Brevo integration.

#### Scenario: Provider accepts submission
- **WHEN** Brevo returns an accepted submission response
- **THEN** the system SHALL record accepted status with the provider reference when available.

### Requirement: Distinguish submission outcomes
The system SHALL distinguish queued, submitting, failed, accepted, delivered-confirmed (only with authoritative provider evidence), not-attempted and unknown outcomes.

#### Scenario: Ambiguous provider response
- **WHEN** the provider outcome cannot be determined
- **THEN** the system SHALL record an unknown outcome and SHALL NOT claim delivery or automatically resubmit the message.

### Requirement: Verify provider policy and account capability before live bulk sending
The system SHALL keep live bulk sending disabled until Brevo account eligibility, sending mode, unsubscribe-link behaviour and applicable policy requirements have been verified.

#### Scenario: Provider capability is unverified
- **WHEN** the owner has not verified the account's support for the selected bulk delivery and per-recipient unsubscribe design
- **THEN** the system SHALL NOT enable real bulk sending.

## Authority

PM-SM-010 and PM-SM-011; SM-INF-PROVIDER-STATUS-001; owner decision dated 2026-12-12; Brevo published anti-spam policy is an external deployment gate.
