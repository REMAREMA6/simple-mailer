# Spec Delta

## Purpose

Defines one shared message composition for a selected set of recipients and an explicit delivery mode.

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
- **THEN** the system SHALL submit a separate recipient-specific message for each eligible recipient.

#### Scenario: BCC delivery
- **WHEN** the user selects BCC delivery
- **THEN** the system SHALL place the selected recipients in BCC and SHALL NOT expose them in visible recipient fields.
