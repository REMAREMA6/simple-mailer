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
The system SHALL allow only a holder of the separate administrator key to create an invitation through the protected HTTPS administrator page, for one normalized email address. The invitation SHALL have a cryptographically random token, a stored token hash, a creation timestamp and an expiry timestamp.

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
Invitation creation and revocation SHALL require the separate `INVITATION_ADMIN_TOKEN`, held in a Render environment secret and submitted only over HTTPS in an Authorization header. Client accounts SHALL NOT be able to issue invitations.

#### Scenario: Missing or incorrect administrator key
- WHEN a visitor attempts invitation creation without the valid administrator key
- THEN the server SHALL reject the request without creating an invitation.

### Requirement: Single client account boundary
The initial application SHALL retain its existing single-account model. It SHALL NOT issue another account invitation after the first client account has been created. Supporting multiple staff logins SHALL require a separate approved tenant/account-isolation design.

#### Scenario: Invitation requested after account creation
- WHEN an administrator requests another account invitation after the initial client account exists
- THEN the system SHALL reject the request rather than create an account that is not isolated from the first account.

#### Scenario: Client attempts to issue invitation
- WHEN an authenticated client calls an administrator invitation endpoint
- THEN the system SHALL reject the request.

## Security properties

- Raw invitation tokens SHALL never be persisted or logged.
- Tokens SHALL be high entropy and compared via their cryptographic hash.
- Signup validation and consumption SHALL be enforced server-side.
- Account insertion and invitation consumption SHALL be atomic.
- The invitation URL SHALL be shown to the administrator only at creation time.

## Current implementation boundary

The first implementation exposes signup at `/signup#token=...` and consumes the token through `POST /auth/signup`. The raw token is in the URL fragment, so it is not sent in the HTTP request or ordinary request logs. The administrator page is `/admin/invitations`; its API validates the Render-held `INVITATION_ADMIN_TOKEN`. The raw invitation link is returned only to that authenticated browser session and is not placed in GitHub artifacts, repository files or server logs. The public repository is not used to store invitation links.
