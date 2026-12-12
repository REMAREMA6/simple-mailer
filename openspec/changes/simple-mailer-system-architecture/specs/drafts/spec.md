# Spec Delta

## Purpose

Defines persistence and restoration of unfinished outbound compositions.

## ADDED Requirements

### Requirement: Save and restore drafts
The system SHALL allow the user to save an unfinished composition and reopen it with its saved fields.

#### Scenario: Reopen draft
- **WHEN** the user reopens a saved draft
- **THEN** the system SHALL restore its saved recipient, subject and body values without submitting a send operation.

## Authority

Product capability coverage and the owner-approved architecture scope; draft persistence is a supporting outbound composition capability, not an inbox feature.
