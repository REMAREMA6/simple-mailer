# Spec Delta

## Purpose

Defines controlled bulk execution, recipient-level outcomes and partial completion.

## ADDED Requirements

### Requirement: Track each recipient occurrence independently
The system SHALL track each intended recipient occurrence through queued, submitting, accepted, delivered, failed, not-attempted or unknown states.

#### Scenario: Partial batch failure
- **WHEN** one recipient submission fails after earlier submissions were accepted
- **THEN** accepted outcomes SHALL remain recorded and later recipients SHALL retain their own states.

#### Scenario: Provider confirms delivery
- **WHEN** an authoritative provider event confirms delivery
- **THEN** only that recipient occurrence SHALL transition to delivered.

### Requirement: Recover stale submitting states as unknown
The system SHALL transition an attempt left in submitting after a worker crash or expired execution lease to unknown.

#### Scenario: Process crashes during submission
- **WHEN** recovery detects a stale submitting attempt
- **THEN** it SHALL mark the attempt unknown and SHALL NOT automatically submit it again.

### Requirement: Report aggregate progress
The system SHALL show total, accepted, delivered, failed, unknown and remaining counts based on persisted recipient-level records.

#### Scenario: Progress reflects recipient states
- **WHEN** recipient attempts change state during a bulk operation
- **THEN** aggregate totals SHALL reflect the persisted recipient-level states.

### Requirement: Cancellation preserves completed outcomes
The system SHALL stop future submissions after cancellation without rewriting already accepted or delivered outcomes.

#### Scenario: Cancel after partial acceptance
- **WHEN** the user cancels after some recipients have been accepted
- **THEN** future submissions SHALL stop and accepted outcomes SHALL remain unchanged.

## Authority

SM-INF-BULK-OUTCOME-001; SM-INF-IDEMPOTENT-RECOVERY-001; owner handoff dated 2026-12-12.
