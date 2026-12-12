# Spec Delta

## Purpose

Defines the authenticated sender identity and per-send reply routing.

## ADDED Requirements

### Requirement: Configure sender name and address
The system SHALL allow the single user to configure the sender display name and sender email address used for outbound messages.

#### Scenario: Sender identity configured
- **WHEN** the user reviews a message before sending
- **THEN** the configured sender name and address SHALL be shown.

### Requirement: Require authenticated sending domain
The system SHALL prevent live sending until the configured sender domain is authenticated with Brevo and the sender address is verified or authorized by the provider.

#### Scenario: Domain authentication incomplete
- **WHEN** the user attempts to send before domain and sender verification are complete
- **THEN** the system SHALL block the send and explain the missing verification.

### Requirement: Keep Reply-To distinct
The system SHALL preserve the per-send Reply-To value independently of the authenticated sender address.

#### Scenario: Reply destination differs from sender
- **WHEN** the configured sending domain differs from the user's reply address
- **THEN** the sender identity SHALL use the authenticated domain and Reply-To SHALL use the address selected for that send.

## Authority

PM-SM-011, PM-SM-012, PM-SM-013; owner handoff dated 2026-12-12.
