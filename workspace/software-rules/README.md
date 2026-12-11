# Software Rules captures for Simple Mailer

## Current capture

- `capture.json` — Software Rules schema v0.2.0 capture for the first Smart-Mass-Mailer successful two-recipient run.
- Target revision: `nakov/Smart-Mass-Mailer@cd4a6e48eb314732bb20254fd77dd6ecc6c5369f`.
- Evidence: `../captures/smart-mass-mailer-mailpit.json`, `../captures/smart-mass-mailer-run-7.md`, and [Actions run #7](https://github.com/REMAREMA6/simple-mailer/actions/runs/48790407395).
- Validation: JSON Schema and cross-record integrity passed in [validation workflow run #1](https://github.com/REMAREMA6/simple-mailer/actions/runs/48790887319).

## Interpretation

This capture records a bounded reference behaviour, not the complete Simple Mailer product specification. It demonstrates:
- spreadsheet contact import on the successful path;
- one separate SMTP message per contact;
- per-recipient To-field isolation;
- sequential sending with a configured in-process delay;
- per-recipient and final console completion output.

It does **not** establish malformed/duplicate import handling, SMTP failure recovery, provider API batching, or durable scheduling. Those remain explicit coverage gaps. The target is deliberately marked `incomplete`.

The capture used a net8.0 compatibility override because the reference declares .NET Core 2.0 and its retired SDK images were unavailable. This limitation is recorded in the capture and must remain attached to any conclusions drawn from it.

## Scope discipline

Do not add unrelated facets or platform features. Add another capture only when it answers one of the remaining Simple Mailer questions that cannot be answered with the existing evidence or the selected provider's official API contract.


## Expanded webmail research

- `roundcube-capture.json` — structured Runtime Software Rules for Roundcube Webmail 1.7.7. Runtime baseline and validation: [run #21](https://github.com/REMAREMA6/simple-mailer/actions/runs/48798843190), [validation run #15](https://github.com/REMAREMA6/simple-mailer/actions/runs/48799595658). The expanded follow-up run #26 passed: [Actions run #26](https://github.com/REMAREMA6/simple-mailer/actions/runs/48804147895), including missing-recipient validation, discard confirmation, relogin persistence, and phone/tablet overflow checks. Integrated schema and integrity validation passed in [run #20](https://github.com/REMAREMA6/simple-mailer/actions/runs/48805906448).
- `../research/roundcube-coverage.md` — feature/facet inventory for the Roundcube reference, including explicit gaps.
- `../research/roundcube-source-inspection.md` — source-derived rules at the exact pinned Roundcube commit.
- `../research/jmap-webmail-templates-source-inspection.md` — source-derived template rules at JMAP Webmail 1.7.3; do not call these runtime-captured.
- `../research/software-inventory.md` — inventory of every reference application, test service, browser/runtime and methodology tool used.

The JMAP Webmail template reference tests passed in [run #8](https://github.com/REMAREMA6/simple-mailer/actions/runs/48804894200): 48 upstream utility tests plus five research-owned React component tests (53 total), including template-manager create/edit/delete and composer subject/body prefill. This is component-level jsdom execution, not a full authenticated browser/JMAP-server session.
