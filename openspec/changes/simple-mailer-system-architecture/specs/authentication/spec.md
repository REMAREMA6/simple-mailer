# Spec Delta

## Purpose

Defines application-owned email/password authentication for one provisioned user.

## ADDED Requirements

### Requirement: Provision one account without public registration
The system SHALL support exactly one account created through a deployment-only, one-time bootstrap process. It SHALL NOT expose public registration.

#### Scenario: First account bootstrap
- **WHEN** an authorized operator performs the initial deployment bootstrap
- **THEN** the system SHALL create the single account and disable further bootstrap.

### Requirement: Protect application routes
The system SHALL require an authenticated session for every application page, data API, sending endpoint and recovery endpoint, except the public unsubscribe confirmation route.

#### Scenario: Unauthenticated request
- **WHEN** an unauthenticated client requests a protected resource
- **THEN** the system SHALL reject access and SHALL NOT expose contacts, drafts, history or sending actions.

### Requirement: Secure password and session handling
The system SHALL store adaptive password hashes, rate-limit failed login attempts and use server-managed Secure, HttpOnly and SameSite session cookies.

#### Scenario: Login and logout
- **WHEN** the user logs in or logs out
- **THEN** the system SHALL issue or invalidate the server-side session and SHALL rotate session identity after authentication.

## Authority

Owner decision dated 2026-12-12; PM-SM-001.
