# Spec Delta

## Purpose

Defines shared bulk composition, recipient delivery choice, per-send Reply-To and final review.

## ADDED Requirements

### Requirement: Prepare a shared bulk composition
The system SHALL allow the user to prepare one subject and body for a selected recipient set.

#### Scenario: Bulk composition
- **WHEN** the user selects one or more eligible groups
- **THEN** the system SHALL prepare a shared subject/body composition without exposing recipients to one another.

### Requirement: Choose recipient delivery mode
The system SHALL require the user to choose BCC delivery or individual-recipient delivery for each bulk send.

#### Scenario: Individual delivery
- **WHEN** the user selects individual delivery
- **THEN** the system SHALL submit a separate recipient-specific message for each eligible recipient occurrence.

#### Scenario: BCC delivery with individualized unsubscribe
- **WHEN** BCC is selected for a bulk message that requires unique unsubscribe links
- **THEN** the system SHALL use BCC only if the provider contract can insert a distinct valid link per recipient without exposing recipients; otherwise it SHALL explain that BCC is unavailable for this send and require individual delivery.

### Requirement: Collect Reply-To for each bulk send
The system SHALL ask the user to provide or confirm a reply address for each bulk operation and store it in the immutable send snapshot.

#### Scenario: Reply-To is set
- **WHEN** the user prepares a bulk send
- **THEN** the chosen address SHALL be applied as the message Reply-To and SHALL NOT be inferred from the sender address.

### Requirement: Preview before sending
The system SHALL show the final sender name/address, recipients and exclusions, subject, body, Reply-To, delivery mode and unsubscribe content before the user confirms sending.

#### Scenario: Review final message
- **WHEN** the user reaches the final review step
- **THEN** all send-affecting values SHALL be visible before submission.

## Authority

PM-SM-006, PM-SM-009, PM-SM-013, PM-SM-014; owner decisions dated 2026-12-12.
