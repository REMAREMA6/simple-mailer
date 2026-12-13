# Decisions and Discoveries

Append dated entries. Keep observations separate from decisions; link evidence and identify who has authority to approve a product/architecture change.

## 2026-12-13 — O-002 initial implementation scaffold
- Observation: the first Actions run (49041508262) stopped at the required-secret guard because `NEON_DATABASE_URL` was empty in the workflow environment.
- Safety result: the PostgreSQL client was not installed and no connection, migration or database mutation was attempted.
- Decision pending owner input: confirm the exact name of the existing Neon connection-string repository secret. Do not request or expose its value.
- Implemented: additive initial persistence migration, structural constraint checks and an Actions-only Neon workflow on this branch.

## 2026-12-13 — Workspace established
- Observation: the approved architecture and 13 implementation outcomes exist on `architect/openspec-init`.
- Decision: implementation work proceeds on `developer/simple-mailer-workspace`, based on that architecture branch.
- Boundary: this workspace contains engineering records and verification scaffolding, not the application deliverables.
- Build sequence: O-002 first, then O-001, then O-011, followed by the remaining dependencies in `openspec/outcomes-registry.md`.
- No application behaviour is claimed implemented by this setup.


## 2026-12-13 — O-002 completed
- Neon project `simple-mailer` provisioned through GitHub Actions using the existing `NEON` API-key secret; database region is `aws-eu-central-1`.
- Additive migration `0001_initial_persistence` applied.
- Actions run [49042152681](https://github.com/REMAREMA6/simple-mailer/actions/runs/49042152681) passed schema constraints, unique recipient-attempt identity, committed transactional state changes, fresh-connection durability, Neon compute restart persistence and cleanup.
- The test workflow masks the runtime database URI and does not expose the API key or connection string.


## 2026-12-13 — O-001 implementation choices
- Application server: Node.js 22+, TypeScript and Fastify; server-side API and minimal sign-in shell.
- Passwords: Argon2id with explicit memory/time/parallelism settings. No public registration route exists.
- Sessions: 32-byte random opaque tokens; only SHA-256 token hashes are stored in Neon. Twelve-hour bounded expiry; Secure, HttpOnly, SameSite=Strict cookies in production; server-side revocation on logout.
- Throttling: durable Neon counters keyed by normalized email and HMAC-hashed IP, plus an email-wide bucket so IP rotation does not bypass the account-level limit. Progressive delays are applied after repeated failures.
- Bootstrap: deployment-only CLI command, constant-time comparison of a one-time deployment token, transaction advisory lock, account-count guard and database singleton constraint. Remove the bootstrap token from the deployment environment after successful provisioning.
- Brevo event webhook: browser-session exemption is restricted to POST and requires a constant-time-checked Bearer token. Brevo's official secured-webhook configuration supports Bearer-token authentication; webhook registration itself remains a later provider setup task.
- Public unsubscribe exemption is restricted to the confirmation page GET and explicit confirmation POST path; O-008 will implement the actual suppression workflow.
- O-001 is not complete until the expanded Actions run passes and all deployment/operational acceptance gaps are resolved.


## 2026-12-13 — O-001 automated acceptance verified
- Actions run [49043045941](https://github.com/REMAREMA6/simple-mailer/actions/runs/49043045941) passed typecheck, production build, compiled bootstrap fail-closed check and all 22 tests (0 failures, 0 skipped).
- Neon-backed tests verified global email/IP login throttling and session persistence, unique token hashes, lookup/touch/revocation. Session integration mutations were enclosed in a transaction and rolled back.
- Evidence artifact `o001-authentication-evidence` retained on the workflow run.
- The real owner account is not seeded until O-011 has a running Render service and the owner supplies the intended credentials. O-001 issue stays open for that operational bootstrap.


## 2026-12-13 — O-011 Render deployment contract
- Render web service plan selected: `0.5c-512mb` (0.5 CPU, 512 MB RAM), currently $7/month per instance; paid web services do not spin down. A separate background worker can use the same continuously running plan and incurs a separate instance charge; defer until O-007.
- Service region is Frankfurt to match Neon `aws-eu-central-1`; Render filesystem is ephemeral and must not hold durable queue or account state.
- `render.yaml` configures Node 22.19.0, paid web service, `/health`, 60-second graceful shutdown, checks-gated auto-deploy, build filters and secret-safe environment variables. Neon remains the only database.
- O-011 CI run [49043349363](https://github.com/REMAREMA6/simple-mailer/actions/runs/49043349363) passed Blueprint validation, typecheck/build and app tests; evidence artifact retained.
- Actual Render service creation, runtime health/restart verification and owner bootstrap are pending Render account connection. Do not mark O-011 complete until verified on a live service.


## 2026-12-13 — Neon project provisioning and authenticated Actions access
- Observation: the owner confirmed the repository secret is named `NEON` and contains a Neon API key, and authorized using it to provision the Simple Mailer database.
- Result: GitHub Actions successfully authenticated to Neon, found/provisioned the `simple-mailer` project, retrieved its primary branch connection URI, and applied the additive schema. The API key and connection URI remain masked.
- Safety boundary: all Neon database operations stay inside GitHub Actions. The secret is used only by workflow runtime; no secret values are copied into source or logs.

## 2026-12-13 — Outcome-specific migration isolation
- Observation: running the same full migration chain concurrently in several outcome workflows caused PostgreSQL schema-lock contention and a deadlock.
- Decision: each outcome workflow applies only its own additive migration after the established O-002/O-001 base is present. Each workflow retains schema and application acceptance checks. This avoids concurrent reapplication of unrelated DDL.
- Decision: application test fixtures use unique draft IDs; database CRUD acceptance avoids intentionally aborting a transaction except where a savepoint is explicitly tested.

## 2026-12-13 — Shared Playwright browser context
- Observation: UI smoke tests created multiple pages but attached API mocks to only the first page. Later sender/composer pages bypassed the mocks and attempted unauthenticated API requests.
- Decision: create one browser context and attach route mocks to the context so all tested pages share the same deterministic API fixtures. UI assertions target the visible panel or element, not hidden duplicate text.
