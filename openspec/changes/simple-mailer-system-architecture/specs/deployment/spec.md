# Spec Delta

## Purpose

Defines the initial Render hosting and later production-runtime requirements.

## ADDED Requirements

### Requirement: Deploy on Render free tier for initial development
The application SHALL use the Render free web-service plan for the initial development and testing phase, accepting inactivity sleep and cold starts. This temporary choice SHALL NOT be treated as approval for production-recipient sending or as the final always-on hosting decision.

#### Scenario: Initial development runtime is configured
- **WHEN** the initial service is deployed
- **THEN** it SHALL use the free Render web-service plan, its region and runtime limits SHALL be recorded, and tests SHALL account for sleep and cold starts.

### Requirement: Upgrade hosting before production sending
Before production-recipient sending is enabled, the owner SHALL review the current paid always-on Render price and approve any upgrade. The application design SHALL keep durable state in Neon so the hosting plan can change without data loss.

### Requirement: Keep send execution durable across restarts
The system SHALL persist send operations and recipient attempt state in Neon and SHALL NOT depend on in-memory process state as the only record or queue.

#### Scenario: Render service restarts during a send
- **WHEN** the application process restarts during a send operation
- **THEN** persisted state SHALL allow recovery and ambiguous in-flight submissions SHALL be reconciled as unknown rather than blindly resubmitted.

### Dependencies and build position

This outcome follows O-002 (Neon persistence) and O-001 (login), in that order, and SHALL be completed immediately after login. It precedes end-to-end sending, unsubscribe and Brevo provider-event testing so those tests can reach the deployed application.

## Authority

Owner hosting decision dated 2026-12-12; Render plan details require current deployment verification.
