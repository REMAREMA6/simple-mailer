# Spec Delta

## Purpose

Defines the initial Render hosting arrangement and durable runtime requirements.

## ADDED Requirements

### Requirement: Deploy on Render free tier for the initial phase
The application SHALL use a suitable Render free service for initial development and testing. Free-tier sleeping, cold starts and availability limitations are accepted temporarily and SHALL NOT block implementation. The actual service type, limits and sleep behaviour SHALL be recorded at deployment. A later upgrade to paid always-on hosting is an operational decision, not a prerequisite for the current build.

#### Scenario: Initial application deployment is configured
- **WHEN** O-002 Neon persistence and O-001 login are ready
- **THEN** the application SHALL be deployed to a reachable HTTPS Render free service and its actual configuration and limitations SHALL be recorded.

#### Scenario: Free service wakes after sleeping
- **WHEN** a request reaches a sleeping free-tier service
- **THEN** tests and operational checks SHALL account for cold-start/wake-up delay rather than treating that delay alone as an application failure.

### Requirement: Keep send execution durable across restarts
The system SHALL persist send operations and recipient attempt state in Neon and SHALL NOT depend on in-memory process state as the only record or queue. The execution design SHALL support a later move to paid always-on hosting without a fundamental redesign.

#### Scenario: Render service restarts during a send
- **WHEN** the application process restarts during a send operation
- **THEN** persisted state SHALL allow recovery and ambiguous in-flight submissions SHALL be reconciled as unknown rather than blindly resubmitted.

### Dependencies and build position

This outcome follows O-002 (Neon persistence) and O-001 (login), in that order, and SHALL be completed immediately after login. It precedes end-to-end sending, unsubscribe and Brevo provider-event testing so those tests can reach the deployed application.

## Authority

Owner hosting decision dated 2026-12-13: use Render free tier initially; paid always-on hosting may be considered later. Actual free-tier capabilities require verification at deployment.
