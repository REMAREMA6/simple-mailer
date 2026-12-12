# Decisions and Discoveries

Append dated entries. Keep observations separate from decisions; link evidence and identify who has authority to approve a product/architecture change.

## 2026-12-13 — Workspace established
- Observation: the approved architecture and 13 implementation outcomes exist on `architect/openspec-init`.
- Decision: implementation work proceeds on `developer/simple-mailer-workspace`, based on that architecture branch.
- Boundary: this workspace contains engineering records and verification scaffolding, not the application deliverables.
- Build sequence: O-002 first, then O-001, then O-011, followed by the remaining dependencies in `openspec/outcomes-registry.md`.
- No application behaviour is claimed implemented by this setup.
