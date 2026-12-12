# Spec Delta

## Purpose

Defines consistent pre-send validation and review of imported recipient addresses.

## ADDED Requirements

### Requirement: Validate and normalize recipient addresses
The system SHALL normalize surrounding whitespace and common address wrappers, validate addresses, and detect duplicates case-insensitively while preserving first-occurrence order.

#### Scenario: Invalid or duplicate import rows
- **WHEN** imported rows contain invalid or duplicate addresses
- **THEN** the system SHALL report those rows and SHALL NOT silently submit them.

### Requirement: Confirm duplicate exclusion
The system SHALL ask the user whether detected duplicates should be excluded; it SHALL preserve duplicates when the user declines.

#### Scenario: User declines duplicate removal
- **WHEN** the user declines the duplicate-removal prompt
- **THEN** duplicate entries SHALL remain in the saved group, but the send preview SHALL make the issue visible.

### Requirement: Block empty eligible sends
The system SHALL block submission when no eligible recipients remain.

#### Scenario: No eligible recipients remain
- **WHEN** validation and suppression leave no eligible recipients
- **THEN** the system SHALL block submission and explain why
