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

### Requirement: Restrict initial sending to owner test addresses
Before unsubscribe/suppression has passed its acceptance evidence, the system SHALL permit provider submissions only to an explicit allowlist of owner-controlled test addresses. All other recipients SHALL be rejected before any provider request is made.

#### Scenario: Test send to an unapproved address
- **WHEN** a send operation includes any address outside the owner-controlled test allowlist
- **THEN** the system SHALL block the operation before submitting any message.

### Requirement: Keep real-recipient sending disabled until sending and unsubscribe pass
The system SHALL keep real-recipient sending disabled until the sending path and unsubscribe/suppression path have both passed their respective acceptance evidence and the provider/policy gates have been verified.

#### Scenario: Unsubscribe is not yet verified
- **WHEN** sending tests pass but unsubscribe/suppression acceptance evidence is incomplete
- **THEN** the system SHALL continue to reject all non-test recipients.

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

### Requirement: Authenticate and process Brevo delivery events
The system SHALL expose a dedicated HTTPS webhook endpoint for Brevo delivery and bounce events. This machine-to-machine endpoint SHALL NOT require an application login session; instead, it SHALL authenticate each event using a server-held secret and the provider-supported verification mechanism, reject invalid requests before state access or mutation, and process valid events idempotently against the matching recipient attempt.

#### Scenario: Valid provider event
- **WHEN** Brevo submits an authenticated delivery or bounce event with a recognized message reference
- **THEN** the system SHALL persist the event and update only the matching recipient attempt to the state justified by that event.

#### Scenario: Invalid provider event
- **WHEN** a request has a missing or invalid authentication secret/signature
- **THEN** the endpoint SHALL reject it without changing message state.

## Authority

PM-SM-010 and PM-SM-011; SM-INF-PROVIDER-STATUS-001; owner decisions dated 2026-12-12; Brevo webhook documentation and account behaviour must be verified before implementation is declared complete.
