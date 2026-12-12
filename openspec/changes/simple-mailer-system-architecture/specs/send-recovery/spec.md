# Spec Delta

## Purpose

Defines safe retry, concurrency exclusion and reconciliation for interrupted or ambiguous outbound operations.

## ADDED Requirements

### Requirement: Persist operation and recipient-occurrence attempt identity
The system SHALL assign a stable operation identifier and a unique attempt identifier to each allowed recipient occurrence before submission.

#### Scenario: Allowed duplicate addresses
- **WHEN** the user allows duplicate addresses to remain
- **THEN** each occurrence SHALL receive a distinct attempt identity and SHALL be eligible for its own intended email.

### Requirement: Prevent concurrent duplicate submission
The system SHALL atomically claim an attempt before calling the provider so double clicks, duplicate workers and concurrent resumes cannot claim the same attempt simultaneously.

#### Scenario: Two resumes race
- **WHEN** two workers attempt to resume the same recipient occurrence
- **THEN** only one worker SHALL obtain the active claim and the other SHALL NOT submit it.

### Requirement: Reconcile ambiguous outcomes before retry
The system SHALL mark ambiguous submissions as unknown and SHALL require reconciliation or an explicit risk-acknowledged operator decision before resubmission.

#### Scenario: Provider confirms acceptance
- **WHEN** provider evidence confirms that an unknown attempt was accepted or delivered
- **THEN** the system SHALL update the existing attempt and SHALL NOT create a replacement submission.

#### Scenario: Provider confirms non-acceptance
- **WHEN** authoritative provider evidence confirms an unknown attempt was not accepted
- **THEN** the system MAY make that attempt eligible for an explicit retry.

#### Scenario: Provider cannot determine outcome
- **WHEN** provider evidence cannot resolve an unknown attempt
- **THEN** the system SHALL retain unknown and require an explicit decision that warns of possible duplicate delivery before any resend.

### Requirement: Do not promise exactly-once external delivery
The system SHALL describe its guarantee as durable local attempt tracking and safe retry boundaries, not exactly-once delivery across an external provider boundary.

#### Scenario: External provider boundary
- **WHEN** the system describes its retry and delivery guarantees
- **THEN** it SHALL state that local attempt tracking cannot guarantee exactly-once external delivery.

## Authority

SM-INF-IDEMPOTENT-RECOVERY-001; owner handoff dated 2026-12-12.
