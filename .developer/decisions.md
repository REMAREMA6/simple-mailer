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
