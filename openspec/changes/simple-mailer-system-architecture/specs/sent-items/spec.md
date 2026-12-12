# Spec Delta

## Purpose

Defines the record of individual messages accepted for submission and the boundary between Sent copies and operational send history.

## ADDED Requirements

### Requirement: Preserve individual sent-item evidence where supported
The system SHALL retain the provider reference and message metadata needed to identify an individually accepted submission.

#### Scenario: Accepted individual message
- **WHEN** Brevo accepts an individual message for submission
- **THEN** the system SHALL record the accepted outcome and available provider/message reference.

### Requirement: Do not equate acceptance with delivery
The system SHALL NOT label provider acceptance as confirmed delivery.

#### Scenario: Provider acceptance only
- **WHEN** the provider accepts a message but has not confirmed delivery
- **THEN** the system SHALL show accepted or pending confirmation, not delivered.

## Authority

PM-SM-003 as narrowed by PM-SM-015 (individual sending remains in scope); SM-INF-PROVIDER-STATUS-001; SM-INF-SEND-HISTORY-001.
