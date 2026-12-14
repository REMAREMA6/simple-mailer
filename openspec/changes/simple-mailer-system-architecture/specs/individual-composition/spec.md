# Spec Delta

## Purpose

Defines the single-user workflow for composing, reviewing and submitting an outbound email.

## ADDED Requirements

### Requirement: Compose an individual outbound message
The system SHALL allow the single user to compose a plain-text message with recipients, subject and body. Rich-text composition and attachments remain out of scope.

#### Scenario: Valid individual submission
- WHEN the user submits a valid composition with at least one eligible recipient
- THEN the system SHALL create a uniquely identified send operation and submit the message through the configured Brevo integration, subject to the sender's actual provider authorization and configured sending limits. It SHALL NOT impose a hidden test-only recipient allowlist.

### Requirement: Make unsubscribe optional per message
The system SHALL let the sender choose whether an individual email includes an unsubscribe link. The choice SHALL be off by default and SHALL be stored in the draft and immutable send-operation snapshot.

#### Scenario: Sender opts in
- WHEN the sender checks Include unsubscribe link
- THEN the final review SHALL show a clean Unsubscribe anchor and the outgoing message SHALL include a functional unsubscribe link.

#### Scenario: Sender opts out
- WHEN the sender leaves Include unsubscribe link unchecked
- THEN the preview and outgoing message SHALL contain no unsubscribe link and the worker SHALL NOT create an unsubscribe token.

### Requirement: Review before individual send
The system SHALL show the final sender, recipient, Reply-To, subject, body and unsubscribe choice in a modal before the user confirms an individual send.

#### Scenario: Review individual message
- WHEN the user reaches the final review step
- THEN the final message details SHALL be visible in the modal and no submission SHALL occur until the user presses the Send action inside that modal.

### Requirement: Set a per-send reply address
The system SHALL obtain the reply address for each send and set it as the message Reply-To value.

#### Scenario: Reply routing
- WHEN a message is submitted
- THEN its Reply-To SHALL equal the address selected for that send and replies SHALL be handled outside Simple Mailer.

## Authority

PM-SM-003 (individual sending); PM-SM-012 and PM-SM-013; owner handoff dated 2026-12-12; owner decision dated 2026-12-14.
