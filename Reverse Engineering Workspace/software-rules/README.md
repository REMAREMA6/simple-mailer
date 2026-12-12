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


## Draft lifecycle and unsaved-compose cancellation

- [Roundcube draft lifecycle Actions run #6](https://github.com/REMAREMA6/simple-mailer/actions/runs/48960482481) passed all assertions for the 300-second default autosave timer, edit/autosave re-save, manual re-save, browser reload/reopen, deletion-to-Trash and the Cancel branch of the unsaved-compose prompt.
- Evidence artifact [16610584709](https://github.com/REMAREMA6/simple-mailer/actions/runs/48960482481/artifacts/16610584709); SHA-256: `cf00e1d52bedef19ceb0eaeae3ef13bc08b57e3d4246477292d47a4a97f6ec27`.
- Run-specific JSON observations and final independent IMAP snapshots are committed in `../captures/roundcube/draft-lifecycle-evidence/run-6/`.
- Detailed reports: `../captures/roundcube/item-4-draft-lifecycle-report.md` and `../captures/roundcube/item-5-discard-cancel-report.md`.
- The 300-second default preference was read from the settings UI and runtime config; the timer produced a framed HTTP 200 save request 300.006 seconds after arming. The 20-second override was used only to accelerate edit/re-save/reload scenarios.
- Cancel preserved the unsaved composer values without creating a Drafts item; deletion was a move to Trash, not permanent expunge. All mail remained in local GreenMail with synthetic addresses.


### Ordered work queue items 6–7

- Roundcube Sent-folder message open/content verification: [run 48964459502](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964459502), [artifact 16612441939](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964459502/artifacts/16612441939), report `../captures/roundcube/item-6-sent-open-report.md`. Browser-visible content was independently compared with a full IMAP RFC822 fetch.
- JMAP template placeholder and persistence browser verification: [run 48964530344](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964530344), [artifact 16612427142](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964530344/artifacts/16612427142), report `../captures/jmap-webmail-template-browser-report.md`. Actual reference picker/placeholder components were mounted in Chromium; no full JMAP server was used.


## Ordered work queue evidence — items 8 and 9

- `jmap-webmail-capture.json` — bounded item 8 Runtime Software Rules capture for using one saved template in individual and bulk composition consumers. The actual JMAP TemplatePicker/store were exercised; the bulk consumer is a research-owned harness, not a native JMAP feature. Browser run [48966278313](https://github.com/REMAREMA6/simple-mailer/actions/runs/48966278313), artifact [16613074914](https://github.com/REMAREMA6/simple-mailer/actions/runs/48966278313/artifacts/16613074914).
- `capture.json` — Smart-Mass-Mailer item 9 mixed-row and address parsing observations, execution, evidence and runtime rules. Browser-free runtime matrix [48966278351](https://github.com/REMAREMA6/simple-mailer/actions/runs/48966278351); four case artifacts are linked in `Reverse Engineering Workspace/captures/smart-mass-mailer-item-9-mixed-normalization-report.md`.
- Integrated JSON Schema and cross-record integrity validation for all three captures (Smart-Mass-Mailer, Roundcube and JMAP Webmail): [run 48967168547](https://github.com/REMAREMA6/simple-mailer/actions/runs/48967168547).


## Ordered work queue evidence — items 10 and 11

- Item 10 bulk recovery runtime matrix: [Actions run 48968269541](https://github.com/REMAREMA6/simple-mailer/actions/runs/48968269541), [restart-from-start artifact 16614600561](https://github.com/REMAREMA6/simple-mailer/actions/runs/48968269541/artifacts/16614600561), [manual-resume artifact 16614158533](https://github.com/REMAREMA6/simple-mailer/actions/runs/48968269541/artifacts/16614158533). Report: `../captures/smart-mass-mailer-item-10-bulk-recovery-report.md`. The reference aborts on the second-recipient 451; restarting from the original row duplicates the first accepted message; changing `startRow` to the failed row permits manual resume without replaying the first recipient. There is no automatic checkpoint or idempotency mechanism.
- Item 11 provider-neutral batching and scheduling rules: `../research/provider-neutral-bulk-limits-scheduling.md`. Numeric request limits, quotas, rate limits, payload ceilings and scheduling horizon remain provider-selection dependencies. SendGrid remains illustrative only.


## Ordered work queue items 12–14 — cross-cutting runtime evidence

- Roundcube API, authorization, mailbox isolation, security, configuration, background processing, integrations, performance and accessibility runtime: [Actions run 48969511142](https://github.com/REMAREMA6/simple-mailer/actions/runs/48969511142), [artifact 16614713315](https://github.com/REMAREMA6/simple-mailer/actions/runs/48969511142/artifacts/16614713315). Report: `../captures/roundcube/items-12-14-crosscutting-report.md`.
- `roundcube-capture.json` now includes the cross-cutting scenario/execution, eight runtime observations, runtime rules, artifact evidence and property-level coverage updates.
- Two synthetic GreenMail users each saw their own Inbox marker and not the other user's marker. Unauthenticated mailbox route returned the login form. Session cookies were HttpOnly/SameSite=Lax; CSRF field present; Secure=false because the private test used HTTP.
- Effective IMAP/SMTP endpoints and SQLite configuration were inspected; one refresh POST observed in a 65-second idle interval; previous captures retain keep-alive and autosave evidence.
- One 22-message browser/resource sample, Docker CPU/memory snapshot, four responsive viewport checks, 30 keyboard focus steps, Chromium accessibility tree and axe-core WCAG 2.1 A/AA results were captured. Six axe violation categories remain recorded.
- Full screen-reader auditory interaction, HTTPS Secure-cookie behaviour, CSRF rejection, XSS/credential-at-rest/security headers, broad API/authorization matrices, full resolved configuration and repeated performance/load tests remain explicitly partial or not observed.

## Ordered work queue item 15 — final coverage disposition

The Roundcube replication inventory and feature coverage matrix now assign explicit property-level statuses, evidence references and rationales to the remaining gaps. The capture completeness status remains `incomplete` because untested properties are not treated as passes. See `../research/feature-coverage-matrix.md` and `../captures/roundcube/items-12-14-crosscutting-report.md`.


**Final integrated validation after ordered items 12–15:** all three Software Rules captures passed JSON Schema validation and cross-record integrity in [run 48971784277](https://github.com/REMAREMA6/simple-mailer/actions/runs/48971784277). The Roundcube capture remains `incomplete` because screen-reader output and broader security/API/configuration/performance properties are explicitly unobserved or partial; see its property inventory and the final feature-coverage matrix.


- **Orca screen-reader follow-up:** [run 48971301718](https://github.com/REMAREMA6/simple-mailer/actions/runs/48971301718), [artifact 16615920703](https://github.com/REMAREMA6/simple-mailer/actions/runs/48971301718/artifacts/16615920703). Orca 46.1/AT-SPI2 launched and received 18 OS-level Tab events; no Roundcube control utterances were captured. The screen-reader property is partial and requires manual verification.


- **Items 12–15 cross-cutting evidence:** `../captures/roundcube/items-12-14-crosscutting-report.md`. Runtime run [48969511142](https://github.com/REMAREMA6/simple-mailer/actions/runs/48969511142) covers API, authorization, mailbox isolation, security metadata, configuration, background processing, integrations, performance, keyboard and accessibility. Second Orca capture: [run 48977693527](https://github.com/REMAREMA6/simple-mailer/actions/runs/48977693527), [artifact 16617989143](https://github.com/REMAREMA6/simple-mailer/actions/runs/48977693527/artifacts/16617989143). The screen-reader property remains partial because no Roundcube control utterances were captured.


- **Final ordered items 12–15 disposition:** `../captures/roundcube/items-12-15-final-disposition.md`. All three Software Rules capture files passed JSON Schema and cross-record integrity validation in [run 48979158521](https://github.com/REMAREMA6/simple-mailer/actions/runs/48979158521). The Roundcube capture remains incomplete where properties are explicitly partial.

## Canonical Simple Mailer Software Rules workspace

The files in this directory remain the original research copies of the bounded reference captures. Their exact structured capture contents have been copied into the repository-root [Software Rules workspace](../../software-rules/README.md), which is now the indexed deliverable location.

- [Software Rules workspace index](../../software-rules/README.md)
- [Structured capture files](../../software-rules/captures/)
- [Evidence register](../../software-rules/EVIDENCE-REGISTER.md)

The imported JSON files preserve their original scenarios, executions, observations, runtime rules, source-derived rules, evidence, coverage and replication inventories. The copies are byte-identical to these source files.

The governing Software Rules repository currently specifies runtime rules, source-derived rules and declared contracts. The separate inferred-rules specification referred to by the owner was not present in the inspected main-branch specification tree. Do not create inferred records until that canonical specification is located. Existing reference-capture completeness states remain unchanged.
