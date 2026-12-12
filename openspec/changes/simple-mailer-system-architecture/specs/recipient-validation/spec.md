# Spec Delta

## Purpose

Defines consistent pre-send validation and explicit duplicate review.

## ADDED Requirements

### Requirement: Validate and normalize recipient addresses
The system SHALL normalize surrounding whitespace and common address wrappers, validate addresses, and detect duplicates case-insensitively while preserving original order.

#### Scenario: Invalid import rows
- **WHEN** imported rows contain invalid addresses
- **THEN** the system SHALL report invalid rows and SHALL NOT silently submit them.

### Requirement: Ask whether to retain duplicate occurrences
The system SHALL show an Allow/Reject prompt when duplicate addresses are detected. Allow SHALL preserve every occurrence as a distinct intended recipient; Reject SHALL remove duplicate occurrences after the first.

#### Scenario: User allows duplicates
- **WHEN** the user selects Allow
- **THEN** every occurrence SHALL remain and each SHALL receive a distinct attempt identity for a separate intended email.

#### Scenario: User rejects duplicates
- **WHEN** the user selects Reject
- **THEN** later duplicate occurrences SHALL be removed while the first valid occurrence remains.

### Requirement: Preview all recipient decisions
The system SHALL show invalid, duplicate, suppressed and eligible recipient counts and relevant rows before send confirmation.

#### Scenario: Review recipient preview
- **WHEN** the user reviews recipients before sending
- **THEN** the preview SHALL make every exclusion and retained duplicate visible.

### Requirement: Block empty eligible sends
The system SHALL block submission when no eligible recipients remain.

#### Scenario: No eligible recipients remain
- **WHEN** validation and suppression leave no eligible recipients
- **THEN** the system SHALL block submission and explain why.

## Authority

PM-SM-006, PM-SM-009; owner decision dated 2026-12-12 (overrides always-deduplicate inference).
