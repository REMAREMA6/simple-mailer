# Spec Delta

## Purpose

Defines per-recipient unsubscribe, persistent address-level suppression and enforcement across every outbound path.

## ADDED Requirements

### Requirement: Complete unsubscribe after the initial sending test phase
The unsubscribe and suppression capability SHALL be implemented and pass its acceptance evidence after the initial sending path has been tested using only owner-controlled addresses. Real-recipient sending SHALL remain disabled until this capability passes.

#### Scenario: Sending tests pass but unsubscribe does not
- **WHEN** initial sending tests pass and unsubscribe/suppression remains incomplete
- **THEN** the system SHALL continue to block non-test recipients.

### Requirement: Include a unique unsubscribe link in every bulk recipient message
The system SHALL include a distinct, opaque, single-purpose unsubscribe link for each recipient in every bulk message. The link SHALL work without login and SHALL use HTTPS in production.

#### Scenario: Recipient requests unsubscribe
- **WHEN** a recipient opens their link and explicitly confirms the unsubscribe action
- **THEN** the system SHALL add the normalized address to persistent suppression and record an audit event.

#### Scenario: Link is opened by a scanner
- **WHEN** an automated client performs a GET request to an unsubscribe URL
- **THEN** the system SHALL NOT change suppression state; a separate explicit confirmation action is required.

#### Scenario: Repeated confirmation
- **WHEN** the same valid unsubscribe request is confirmed more than once
- **THEN** the operation SHALL be idempotent and SHALL NOT create duplicate active suppression entries.

### Requirement: Provide manual suppression entry
The system SHALL allow the authenticated user to add an email address to suppression manually.

#### Scenario: User adds an address
- **WHEN** the user submits a valid address in suppression management
- **THEN** the normalized address SHALL be persistently suppressed and the action SHALL be auditable.

### Requirement: Enforce suppression before every send
The system SHALL maintain a persistent suppression set keyed by normalized email address and exclude matching recipients before individual or bulk submission.

#### Scenario: Suppressed recipient imported again
- **WHEN** a suppressed address is pasted, imported or reintroduced through a saved group
- **THEN** the system SHALL continue to exclude it from submission.

### Requirement: Preserve suppression during retries
The system SHALL record suppression decisions with the send attempt so retries cannot bypass suppression.

#### Scenario: Retry contains a suppressed recipient
- **WHEN** a retry is prepared for an operation containing an address now suppressed
- **THEN** the suppressed address SHALL remain excluded from submission.

### Requirement: Auditable suppression removal
The system SHALL require an explicit authenticated user action to remove an address from suppression; bulk import SHALL NOT clear suppression.

#### Scenario: Explicitly remove suppression
- **WHEN** the user explicitly removes an address from suppression
- **THEN** the system SHALL record the removal as an auditable user action.

## Authority

Owner decision dated 2026-12-12 (unsubscribe link); SM-INF-SUPPRESSION-001 (suppression mechanics); external Brevo policy is a pre-live-send verification gate, not proof of legal compliance.
