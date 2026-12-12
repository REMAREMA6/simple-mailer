# Spec Delta

## Purpose

Defines durable operational history for send operations and their recipient-level outcomes.

## ADDED Requirements

### Requirement: Persist compact send history
The system SHALL persist operation ID, timestamps, recipient occurrence, subject snapshot, outcome, provider/message reference when available, and concise failure or unknown reason.

#### Scenario: Review a partial batch
- **WHEN** the user opens send history for a partially completed operation
- **THEN** the system SHALL show each recipient occurrence's outcome and preserve accepted results.

### Requirement: Incorporate provider delivery and bounce events
The system SHALL retain authenticated Brevo delivery and bounce events and associate them with the correct recipient attempt. Duplicate webhook deliveries SHALL NOT duplicate state transitions or inflate counts.

#### Scenario: Delivery or bounce event arrives
- **WHEN** a valid provider event is received for a known message reference
- **THEN** the corresponding history record SHALL reflect the authoritative delivery or bounce outcome and retain event provenance.

### Requirement: Separate history from Sent-folder copies
The system SHALL maintain operational history independently of any provider Sent-folder copy.

#### Scenario: No Sent-folder copy exists
- **WHEN** an operation has a persisted submission outcome but no provider Sent-folder copy
- **THEN** the operational history SHALL remain available.

### Requirement: State evidence limits
The system SHALL distinguish accepted, failed, unknown and provider-confirmed delivered outcomes; absence of a delivery event SHALL NOT be presented as proof of delivery.

#### Scenario: No delivery event received
- **WHEN** a provider has accepted a message but has supplied no authoritative delivery event
- **THEN** history SHALL NOT display the message as delivered.

## Authority

SM-INF-SEND-HISTORY-001; SM-INF-PROVIDER-STATUS-001.
