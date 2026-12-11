# Software Rules captures for Simple Mailer

## Current capture

- `capture.json` — Software Rules schema v0.2.0 capture for Smart-Mass-Mailer happy-path, controlled SMTP partial-failure, and blank/invalid/duplicate recipient-import runs.
- Target revision: `nakov/Smart-Mass-Mailer@cd4a6e48eb314732bb20254fd77dd6ecc6c5369f`.
- Evidence: `../captures/smart-mass-mailer-mailpit.json`, `../captures/smart-mass-mailer-run-7.md`, and [happy-path Actions run #7](https://github.com/REMAREMA6/simple-mailer/actions/runs/48790407395). The controlled SMTP failure is documented in `../captures/smart-mass-mailer-failure-run-22.md`; initial and pinned repeat runs are [48806689253](https://github.com/REMAREMA6/simple-mailer/actions/runs/48806689253) and [48807093245](https://github.com/REMAREMA6/simple-mailer/actions/runs/48807093245). Blank, malformed and duplicate recipient cases are documented in `../captures/smart-mass-mailer-import-edge-cases-run-33.md` and [Actions run 48809486489](https://github.com/REMAREMA6/simple-mailer/actions/runs/48809486489).
- Validation: both capture JSON Schemas and cross-record integrity passed in [validation workflow run #21](https://github.com/REMAREMA6/simple-mailer/actions/runs/48807184798).

## Interpretation

This capture records a bounded reference behaviour, not the complete Simple Mailer product specification. It demonstrates:
- spreadsheet contact import on the successful path;
- one separate SMTP message per contact;
- per-recipient To-field isolation;
- sequential sending with a configured in-process delay;
- per-recipient and final console completion output.

The controlled failure run establishes one important boundary: after the first recipient is accepted, a 451 rejection on the second recipient raises an unhandled exception, terminates the process, and prevents final completion output. The import edge-case run established that blank and malformed email values terminate the process before SMTP acceptance, while duplicate exact addresses are sent twice. It does **not** establish mixed valid/invalid row continuation, address normalization, retry, manual restart/idempotency, DATA-stage/ambiguous-acceptance handling, provider API batching, or durable scheduling. Those remain explicit gaps. The target is deliberately marked `incomplete`.

The capture used a net8.0 compatibility override because the reference declares .NET Core 2.0 and its retired SDK images were unavailable. This limitation is recorded in the capture and must remain attached to any conclusions drawn from it.

- `../captures/smart-mass-mailer-failure-run-22.md` — controlled SMTP partial-failure report; [Actions run 48806689253](https://github.com/REMAREMA6/simple-mailer/actions/runs/48806689253), [artifact 16534848687](https://github.com/REMAREMA6/simple-mailer/actions/runs/48806689253/artifacts/16534848687).

## Scope discipline

Do not add unrelated facets or platform features. Add another capture only when it answers one of the remaining Simple Mailer questions that cannot be answered with the existing evidence or the selected provider's official API contract.


## Expanded webmail research

- `roundcube-capture.json` — structured Runtime Software Rules for Roundcube Webmail 1.7.7. Runtime baseline and validation: [run #21](https://github.com/REMAREMA6/simple-mailer/actions/runs/48798843190), [validation run #15](https://github.com/REMAREMA6/simple-mailer/actions/runs/48799595658). The expanded follow-up run #26 passed: [Actions run #26](https://github.com/REMAREMA6/simple-mailer/actions/runs/48804147895), including missing-recipient validation, discard confirmation, relogin persistence, and phone/tablet overflow checks. Integrated schema and integrity validation passed in [run 48808598940](https://github.com/REMAREMA6/simple-mailer/actions/runs/48808598940). Roundcube SMTP outage/manual retry was captured in [run #27](https://github.com/REMAREMA6/simple-mailer/actions/runs/48807954760), report `../captures/roundcube/smtp-outage-recovery-run-27.md`, artifact [16534484736](https://github.com/REMAREMA6/simple-mailer/actions/runs/48807954760/artifacts/16534484736).
- `../research/roundcube-coverage.md` — feature/facet inventory for the Roundcube reference, including explicit gaps.
- `../research/roundcube-source-inspection.md` — source-derived rules at the exact pinned Roundcube commit.
- `../research/jmap-webmail-templates-source-inspection.md` — source-derived template rules at JMAP Webmail 1.7.3; do not call these runtime-captured.
- `../research/software-inventory.md` — inventory of every reference application, test service, browser/runtime and methodology tool used.

The JMAP Webmail template reference tests passed in [run #8](https://github.com/REMAREMA6/simple-mailer/actions/runs/48804894200): 48 upstream utility tests plus five research-owned React component tests (53 total), including template-manager create/edit/delete and composer subject/body prefill. This is component-level jsdom execution, not a full authenticated browser/JMAP-server session.
