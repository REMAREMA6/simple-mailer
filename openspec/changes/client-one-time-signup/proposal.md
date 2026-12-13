# Proposal: Client one-time signup

## Why

Simple Mailer is being built by a developer for a client. The developer's GitHub and Render identities are not application client identities and must never be provisioned as the client account. Development needs a clearly labelled test account, while the eventual client must receive a private, individually issued signup link.

## Owner decisions

- Use a disposable test account during development and acceptance testing.
- Do not create an application account from the developer's personal identity.
- Public registration is disabled by default.
- An authorized administrator creates a unique signup invitation for one intended email address and sends the link directly to that person.
- Each invitation is single-use and expires after a configurable short period.
- Opening a link does not consume it. It is consumed only in the same database transaction that successfully creates the account.
- Used, expired, revoked and malformed links cannot create accounts.
- The signup page is reachable only with a valid invitation token; there is no discoverable or generally accessible signup route.
- A fresh invitation may be issued if the previous one expires or is revoked. Re-issuing does not reactivate an old link.
- The real client account is created only when the client completes signup.
- The current application architecture permits exactly one client login. A second person/account after the first signup is not supported until account ownership and tenant isolation are redesigned; the invitation workflow must not imply otherwise.

## What changes

- Replace the deployment-only developer-owner bootstrap flow with invitation-based client signup.
- Store only a hash of each high-entropy invitation token.
- Bind each invitation to a normalized intended email, expiry, creator, and lifecycle timestamps.
- Add an owner-only GitHub Actions invitation-creation workflow for the first implementation; a client-facing admin interface is not exposed.
- Add invitation revocation support before production handoff.
- Add an invitation landing and signup flow that validates the token and requires the intended email.
- Consume invitations atomically with account creation to prevent concurrent/replayed use.
- Keep the application closed to signup when no valid invitation is present.
- Provide a disposable test invitation/account path for development and acceptance tests; never reuse it as the real client's identity.

## Security and acceptance

- Tokens are generated with a cryptographically secure random generator and are never stored in plaintext.
- Only token hashes are persisted.
- The full invitation URL is shown once to the administrator at creation and is not written to logs.
- Expiry and single-use checks happen server-side, not only in the browser.
- Account creation and invitation consumption are atomic.
- Two concurrent signup attempts with the same link result in at most one account creation.
- A used, expired or revoked link is rejected.
- A different email cannot redeem an invitation.
- No public registration route works without a valid invitation.
- Invitation creation is restricted to the GitHub repository owner through a manually triggered workflow and a repository-held Neon connection secret. Client sessions cannot issue invitations.

## Out of scope

This change does not grant the developer an application client account, enable open registration, or authorize production email sending.
