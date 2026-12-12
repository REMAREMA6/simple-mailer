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
The system SHALL distinguish failed, accepted, delivered-confirmed (only with authoritative provider evidence), and unknown outcomes.

#### Scenario: Ambiguous provider response
- **WHEN** the provider outcome cannot be determined
- **THEN** the system SHALL record an unknown outcome and SHALL NOT claim delivery or automatically resubmit the message.
