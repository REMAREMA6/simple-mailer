# Spec: Client account invitations

## Purpose

Define controlled, one-time client account creation without treating the developer as the client.

## Requirements

### Requirement: No public registration by default
The system SHALL NOT allow account registration unless a valid invitation token is presented.

#### Scenario: Signup page opened without invitation
- WHEN a visitor opens the signup route without a token
- THEN the system SHALL reject the request and SHALL NOT reveal a usable registration form.

### Requirement: Administrator issues a specific invitation
The system SHALL allow only an authorized administrator to create an invitation for one normalized email address. The invitation SHALL have a cryptographically random token, a stored token hash, a creation timestamp and an expiry timestamp.

#### Scenario: Invitation created
- WHEN the administrator creates an invitation for an email address
- THEN the system SHALL return one signup URL containing the raw token once, and SHALL store only its hash.

### Requirement: Invitation is single-use
The system SHALL consume an invitation only as part of a successful account-creation transaction.

#### Scenario: Successful signup
- WHEN the intended email completes signup with a valid invitation
- THEN the system SHALL create the account and mark the invitation consumed atomically.

#### Scenario: Link opened but signup not completed
- WHEN the invitee opens a valid link but does not complete signup
- THEN the invitation SHALL remain usable until expiry or revocation.

#### Scenario: Replayed or concurrent redemption
- WHEN a used invitation is submitted again, or two requests attempt redemption concurrently
- THEN at most one request SHALL create an account and all later requests SHALL be rejected.

### Requirement: Invitation is bound to intended email
The system SHALL require the signup email to match the invitation's normalized email address.

#### Scenario: Different email supplied
- WHEN a visitor attempts to redeem an invitation using another email address
- THEN the system SHALL reject signup without consuming the invitation.

### Requirement: Expiry and revocation
The system SHALL reject expired and revoked invitations. An administrator SHALL be able to revoke an unused invitation and issue a new one.

#### Scenario: Expired or revoked invitation
- WHEN a visitor submits an expired or revoked token
- THEN the system SHALL reject signup and SHALL NOT create an account.

### Requirement: Developer identity is not a client identity
The system SHALL NOT provision the developer's GitHub, Render or personal identity as the client account. Development SHALL use a separate disposable test account.

#### Scenario: Development account
- WHEN the application is tested before client handoff
- THEN the test account SHALL be created through the same invitation rules and SHALL be clearly identified as test-only.

### Requirement: Separate administrator access
Invitation creation and revocation SHALL require administrator authorization separate from the client application session. Client accounts SHALL NOT be able to issue invitations.

#### Scenario: Client attempts to issue invitation
- WHEN an authenticated client calls an administrator invitation endpoint
- THEN the system SHALL reject the request.

## Security properties

- Raw invitation tokens SHALL never be persisted or logged.
- Tokens SHALL be high entropy and compared via their cryptographic hash.
- Signup validation and consumption SHALL be enforced server-side.
- Account insertion and invitation consumption SHALL be atomic.
- The invitation URL SHALL be shown to the administrator only at creation time.
