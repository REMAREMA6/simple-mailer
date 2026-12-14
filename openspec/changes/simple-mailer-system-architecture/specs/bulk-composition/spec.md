# Spec Delta

## Purpose

Defines shared bulk composition with recipient-specific delivery, per-send Reply-To, final modal review and an optional unsubscribe link.

## ADDED Requirements

### Requirement: Prepare one shared bulk composition
The system SHALL allow the user to prepare one subject and body for a selected recipient set.

#### Scenario: Compose once for a group
- WHEN the user selects one or more eligible groups and prepares a bulk send
- THEN the system SHALL use the same subject and body content as the basis for every recipient-specific message in that operation.

### Requirement: Always deliver bulk messages separately to each recipient
The system SHALL create and submit one separate message for each eligible recipient occurrence. The user SHALL NOT be offered BCC, CC or any shared multi-recipient delivery mode.

#### Scenario: Send to a group
- WHEN the user confirms a bulk send to Ada, Bola and Chidi
- THEN the system SHALL submit three separate messages, each addressed only to its intended recipient, with the same composed subject and body.

#### Scenario: Allowed duplicate occurrences
- WHEN the user has chosen Allow for duplicate address occurrences
- THEN each retained occurrence SHALL produce its own separately identified message submission, even when two occurrences have the same normalized email address.

#### Scenario: Recipient privacy
- WHEN any recipient receives a bulk message
- THEN the message SHALL contain no other recipient's address in To, CC or BCC.

### Requirement: Make unsubscribe optional per message
The system SHALL let the sender choose whether each individual email or bulk operation includes an unsubscribe link. The choice SHALL be off by default for a new composition, persist in drafts and the immutable send-operation snapshot, and control token generation and outgoing content.

#### Scenario: Sender opts in
- WHEN the sender checks Include unsubscribe link
- THEN the final review SHALL show a clean Unsubscribe anchor and each recipient's separate message SHALL include that recipient's own functional unsubscribe link.

#### Scenario: Sender opts out
- WHEN the sender leaves Include unsubscribe link unchecked
- THEN the preview and outgoing messages SHALL contain no unsubscribe link and the worker SHALL NOT create unsubscribe tokens for those messages.

### Requirement: Collect Reply-To for each bulk send
The system SHALL ask the user to provide or confirm a reply address for each bulk operation and store it in the immutable send snapshot.

#### Scenario: Reply-To is set
- WHEN the user prepares a bulk send
- THEN the chosen address SHALL be applied as the message Reply-To and SHALL NOT be inferred from the sender address.

### Requirement: Review before sending
The system SHALL show the final sender name/address, recipient list and exclusions, recipient count, subject, body, Reply-To, unsubscribe choice and separate-message delivery behaviour in a modal before the user confirms sending.

#### Scenario: Review final message
- WHEN the user reaches the final review step
- THEN all send-affecting values SHALL be visible in the modal and the final Send action SHALL be inside that modal; no message SHALL be submitted until the user presses it.

## Authority

PM-SM-006, PM-SM-009, PM-SM-013; owner decision dated 2026-12-12 supersedes the BCC/individual choice in PM-SM-014; owner decision dated 2026-12-14 makes unsubscribe optional per message.
