# Spec Delta

## Purpose

Defines the single-user workflow for composing, previewing and submitting one outbound email.

## ADDED Requirements

### Requirement: Compose an individual outbound message
The system SHALL allow the single user to compose a plain-text message with recipients, subject and body. HTML composition and attachments are out of scope.

#### Scenario: Valid individual submission
- **WHEN** the user submits a valid composition with at least one eligible recipient
- **THEN** the system SHALL create a uniquely identified send operation and submit the message through the configured Brevo integration only when every recipient is on the owner-controlled test-address allowlist during the initial sending phase.

### Requirement: Preview before individual send
The system SHALL show the final sender, recipient, Reply-To, subject and body before the user confirms an individual send.

#### Scenario: Review individual message
- **WHEN** the user reaches the final review step
- **THEN** the final message details SHALL be visible and no submission SHALL occur until confirmation.

### Requirement: Set a per-send reply address
The system SHALL obtain the reply address for each send and set it as the message Reply-To value.

#### Scenario: Reply routing
- **WHEN** a message is submitted
- **THEN** its Reply-To SHALL equal the address selected for that send and replies SHALL be handled outside Simple Mailer.

## Authority

PM-SM-003 (individual sending); PM-SM-012 and PM-SM-013; owner handoff dated 2026-12-12.
