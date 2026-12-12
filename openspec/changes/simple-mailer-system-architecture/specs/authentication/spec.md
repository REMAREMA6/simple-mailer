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
The system SHALL require an authenticated session for every application page, data API, sending endpoint and recovery endpoint, except (1) the public unsubscribe confirmation route and (2) the dedicated Brevo provider-event webhook, which MUST authenticate requests using the configured server-held secret and provider-supported signature/header verification before processing any event. These endpoints are the only routes exempt from browser-session authentication.

#### Scenario: Unauthenticated request
- **WHEN** an unauthenticated client requests a protected resource
- **THEN** the system SHALL reject access and SHALL NOT expose contacts, drafts, history or sending actions.

### Requirement: Authenticate provider events outside the user session
The dedicated Brevo event webhook SHALL NOT require an application login cookie, but SHALL require valid provider-event authentication using the configured server-held secret and Brevo's verified signature/header mechanism. Invalid or missing authentication SHALL be rejected before event data changes any state.

#### Scenario: Brevo event arrives without a user session
- **WHEN** Brevo sends an event with valid provider authentication and no application session cookie
- **THEN** the system SHALL accept the request for event validation and idempotent processing.

#### Scenario: Forged event arrives without a user session
- **WHEN** a request has no application session and lacks valid provider authentication
- **THEN** the system SHALL reject it without changing any state.

### Requirement: Secure password and session handling
The system SHALL store adaptive password hashes, rate-limit failed login attempts and use server-managed Secure, HttpOnly and SameSite session cookies.

#### Scenario: Login and logout
- **WHEN** the user logs in or logs out
- **THEN** the system SHALL issue or invalidate the server-side session and SHALL rotate session identity after authentication.

## Authority

Owner decision dated 2026-12-12; PM-SM-001.
