# Spec Delta

## Purpose

Defines controlled bulk execution, recipient-level outcomes and partial completion.

## ADDED Requirements

### Requirement: Track each recipient independently
The system SHALL track each recipient through queued, submitting, accepted, failed or not-attempted states.

#### Scenario: Partial batch failure
- **WHEN** one recipient submission fails after earlier submissions were accepted
- **THEN** accepted outcomes SHALL remain recorded and later recipients SHALL retain their own states.

### Requirement: Report aggregate progress
The system SHALL show total, accepted, failed and remaining counts based on recipient-level records.

#### Scenario: Progress reflects recipient states
- **WHEN** recipient attempts change state during a bulk operation
- **THEN** aggregate totals SHALL reflect the persisted recipient-level states

### Requirement: Cancellation preserves completed outcomes
The system SHALL stop future submissions after cancellation without rewriting already accepted outcomes.

#### Scenario: Cancel after partial acceptance
- **WHEN** the user cancels after some recipients have been accepted
- **THEN** future submissions SHALL stop and accepted outcomes SHALL remain unchanged
