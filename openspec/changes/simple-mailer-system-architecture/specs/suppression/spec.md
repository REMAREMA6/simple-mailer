# Spec Delta

## Purpose

Defines persistent address-level suppression enforcement across all outbound send paths.

## ADDED Requirements

### Requirement: Enforce suppression before every send
The system SHALL maintain a persistent suppression set keyed by normalized email address and exclude matching recipients before individual or bulk submission.

#### Scenario: Suppressed recipient imported again
- **WHEN** a suppressed address is pasted, imported or reintroduced through a saved group
- **THEN** the system SHALL continue to exclude it from submission.

### Requirement: Preserve suppression during retries
The system SHALL record suppression decisions with the send attempt so retries cannot bypass suppression.

### Requirement: Auditable removal
The system SHALL require an explicit auditable user action to remove an address from suppression; bulk import SHALL NOT clear suppression.
