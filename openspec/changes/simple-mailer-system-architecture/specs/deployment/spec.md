# Spec Delta

## Purpose

Defines the production hosting and always-on runtime requirements.

## ADDED Requirements

### Requirement: Deploy on paid always-on Render hosting
The application SHALL run on a paid Render service configured to remain available without free-tier sleep. The approximate owner budget is US$7/month; the actual current plan price and limits SHALL be verified before deployment and SHALL NOT be treated as a fixed contract.

#### Scenario: Production runtime is configured
- **WHEN** the production service is deployed
- **THEN** it SHALL use a paid always-on Render plan and its verified configuration SHALL be recorded.

### Requirement: Keep send execution durable across restarts
The system SHALL persist send operations and recipient attempt state in Neon and SHALL NOT depend on in-memory process state as the only record or queue.

#### Scenario: Render service restarts during a send
- **WHEN** the application process restarts during a send operation
- **THEN** persisted state SHALL allow recovery and ambiguous in-flight submissions SHALL be reconciled as unknown rather than blindly resubmitted.

### Dependencies and build position

This outcome follows O-002 (Neon persistence) and O-001 (login), in that order, and SHALL be completed immediately after login. It precedes end-to-end sending, unsubscribe and Brevo provider-event testing so those tests can reach the deployed application.

## Authority

Owner hosting decision dated 2026-12-12; Render plan details require current deployment verification.
