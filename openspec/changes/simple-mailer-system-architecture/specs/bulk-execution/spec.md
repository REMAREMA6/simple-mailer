# Spec Delta

## Purpose

Defines controlled recipient-specific bulk execution, per-recipient outcomes and partial completion.

## ADDED Requirements

### Requirement: Restrict initial bulk tests to owner-controlled addresses
During the initial sending phase, the system SHALL permit bulk submissions only when every eligible recipient occurrence belongs to the explicit owner-controlled test-address allowlist. The operation SHALL be blocked before its first provider request if any recipient is outside the allowlist.

#### Scenario: Bulk test includes an unapproved address
- **WHEN** a bulk operation contains at least one recipient outside the owner test allowlist
- **THEN** no recipient message SHALL be submitted.

### Requirement: Submit one message per eligible recipient occurrence
The system SHALL fan out a bulk operation into one independent provider submission per eligible recipient occurrence, reusing the shared composition while setting only that occurrence's recipient address and unsubscribe URL.

#### Scenario: Three-recipient bulk operation
- **WHEN** a confirmed operation contains three eligible recipient occurrences
- **THEN** the system SHALL create three separate provider message submissions, each with one recipient and a distinct unsubscribe URL.

#### Scenario: Allowed duplicate occurrences
- **WHEN** duplicate occurrences are retained through the Allow decision
- **THEN** each occurrence SHALL be submitted independently and counted separately.

### Requirement: Count every recipient submission against provider limits
The system SHALL account for each individual provider message submission against the applicable provider quota or daily sending limit.

#### Scenario: Provider limit reached mid-operation
- **WHEN** the provider indicates that the account limit has been reached during a bulk operation
- **THEN** the system SHALL preserve completed outcomes, stop further submissions and retain remaining recipients as not-attempted/queued for explicit continuation after capacity is available.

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

SM-INF-BULK-OUTCOME-001; SM-INF-IDEMPOTENT-RECOVERY-001; owner decision dated 2026-12-12 (recipient-specific fan-out and per-submission quota accounting).
