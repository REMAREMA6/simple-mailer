# Spec Delta

## Purpose

Defines durable recipient records and named groups for repeatable outbound sending.

## ADDED Requirements

### Requirement: Import recipients into a named group
The system SHALL support CSV import with a required email column and optional name column, and SHALL save each import as a named reusable group.

#### Scenario: Successful import
- **WHEN** the user imports a CSV and supplies a group name
- **THEN** the system SHALL persist the group and its parsed recipient records.

### Requirement: Compose groups without destroying source groups
The system SHALL allow the user to create a new group from selected recipients or from a combination of existing groups without replacing the source groups.

#### Scenario: Derived group
- **WHEN** the user saves a subset or combined group
- **THEN** the new group SHALL be independently reusable and source groups SHALL remain unchanged.

### Requirement: Preview import results
The system SHALL present imported recipients and identify invalid and duplicate entries before the group is finalized.

#### Scenario: Review parsed recipients
- **WHEN** an import is parsed
- **THEN** the preview SHALL show parsed recipients and flag invalid and duplicate entries before finalization.

## Authority

PM-SM-004 through PM-SM-009. Direct contact creation and full group/contact view-edit-delete scope remain an explicit owner decision.
