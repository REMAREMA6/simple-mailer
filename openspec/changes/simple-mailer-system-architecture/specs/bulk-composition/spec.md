# Spec Delta

## Purpose

Defines shared bulk composition with automatic recipient-specific delivery, per-send Reply-To and final review.

## ADDED Requirements

### Requirement: Prepare one shared bulk composition
The system SHALL allow the user to prepare one subject and body for a selected recipient set.

#### Scenario: Compose once for a group
- **WHEN** the user selects one or more eligible groups and prepares a bulk send
- **THEN** the system SHALL use the same subject and body content as the basis for every recipient-specific message in that operation.

### Requirement: Always deliver bulk messages separately to each recipient
The system SHALL create and submit one separate message for each eligible recipient occurrence. The user SHALL NOT be offered BCC, CC or any shared multi-recipient delivery mode.

#### Scenario: Send to a group
- **WHEN** the user confirms a bulk send to Ada, Bola and Chidi
- **THEN** the system SHALL submit three separate messages, each addressed only to its intended recipient, with the same composed subject and body and that recipient's own unsubscribe link.

#### Scenario: Allowed duplicate occurrences
- **WHEN** the user has chosen Allow for duplicate address occurrences
- **THEN** each retained occurrence SHALL produce its own separately identified message submission, even when two occurrences have the same normalized email address.

#### Scenario: Recipient privacy
- **WHEN** any recipient receives a bulk message
- **THEN** the message SHALL contain no other recipient's address in To, CC or BCC.

### Requirement: Collect Reply-To for each bulk send
The system SHALL ask the user to provide or confirm a reply address for each bulk operation and store it in the immutable send snapshot.

#### Scenario: Reply-To is set
- **WHEN** the user prepares a bulk send
- **THEN** the chosen address SHALL be applied as the message Reply-To and SHALL NOT be inferred from the sender address.

### Requirement: Preview before sending
The system SHALL show the final sender name/address, recipient list and exclusions, recipient count, subject, body, Reply-To and the fact that each recipient will receive a separate message with an individual unsubscribe link before the user confirms sending.

#### Scenario: Review final message
- **WHEN** the user reaches the final review step
- **THEN** all send-affecting values SHALL be visible, including the separate-message delivery behaviour and applicable per-recipient sending-limit impact, before submission.

## Authority

PM-SM-006, PM-SM-009, PM-SM-013; owner decision dated 2026-12-12 supersedes the BCC/individual choice in PM-SM-014.
