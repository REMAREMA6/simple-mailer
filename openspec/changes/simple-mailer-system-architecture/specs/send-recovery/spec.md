# Spec Delta

## Purpose

Defines safe retry and recovery semantics for interrupted or ambiguous outbound operations.

## ADDED Requirements

### Requirement: Persist operation and recipient attempt identity
The system SHALL assign a stable operation identifier and a unique recipient attempt record before submission.

#### Scenario: Resume after interruption
- **WHEN** an operation resumes
- **THEN** the system SHALL resume only recipients known not to have been accepted.

### Requirement: Reconcile ambiguous outcomes before retry
The system SHALL mark ambiguous submissions as unknown and SHALL require reconciliation or an explicit operator decision before resubmission.

#### Scenario: Ambiguous acceptance
- **WHEN** the provider may have accepted a message but acknowledgement is unavailable
- **THEN** the system SHALL NOT blindly resend that recipient.

### Requirement: Do not promise exactly-once external delivery
The system SHALL describe its guarantee as durable local attempt tracking and safe retry boundaries, not exactly-once delivery across an external provider boundary.

#### Scenario: External provider boundary
- **WHEN** the system describes its retry and delivery guarantees
- **THEN** it SHALL state that local attempt tracking cannot guarantee exactly-once external delivery
