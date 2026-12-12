# Simple Mailer — reverse-engineering research handoff

**Issue:** [#10](https://github.com/REMAREMA6/simple-mailer/issues/10)
**Research status:** Ordered queue items 1–15 have been completed as evidence-backed captures or explicit dispositions. The overall reference capture remains incomplete and is not implementation-ready: remaining partial/not-observed properties are retained in the coverage matrix and final disposition rather than being marked as passed. This handoff records the completed research process and its remaining limitations.

## 1. Product boundary confirmed

Simple Mailer is a personal utility for one person:

- Import contacts (CSV is a simple default candidate; not yet a user-confirmed format).
- Compose one email with a subject and message.
- Send that email to many selected/imported contacts.
- Split recipient lists into provider-compliant batches and send batches sequentially.
- Support simple scheduling or delays between batches.
- Report what the provider accepted and what failed.

No newsletter platform, subscriptions, marketing automation, CRM, segmentation, campaign analytics, multi-user administration, or scale-out architecture.

## 2. References examined

**Smart-Mass-Mailer** — https://github.com/nakov/Smart-Mass-Mailer

- Licence: MIT.
- Revision: `cd4a6e48eb314732bb20254fd77dd6ecc6c5369f`.
- Small C# console app.
- Uses an Excel workbook, one HTML template, SMTP, one recipient per message, and a configurable delay.
- First successful runtime capture: [GitHub Actions run #7](https://github.com/REMAREMA6/simple-mailer/actions/runs/48790407395).
- Test used two synthetic `.test` addresses and a local Mailpit SMTP sink. No real provider or recipient was involved.

### Additional reference software

**Roundcube Webmail 1.7.7** — core webmail UI reference.
- Source commit: `3b774bc6272db5eeb680a802d83eb75d86a6fbb6`; licence GPL-3.0.
- Runtime environment: `roundcube/roundcubemail:1.7.7-apache` + GreenMail 2.1.15 + Playwright 1.57.0 + Chromium on GitHub Actions Ubuntu 24.04.
- Runtime evidence: [run #21](https://github.com/REMAREMA6/simple-mailer/actions/runs/48798843190), artifact [16529970178](https://github.com/REMAREMA6/simple-mailer/actions/runs/48798843190/artifacts/16529970178).
- Expanded run #25 (missing-recipient dialog, logout/login persistence, mobile/tablet layout) is pending: [Actions run #25](https://github.com/REMAREMA6/simple-mailer/actions/runs/48803607590).
- Source inspection: `Reverse Engineering Workspace/research/roundcube-source-inspection.md`; coverage: `Reverse Engineering Workspace/research/roundcube-coverage.md`.

**JMAP Webmail 1.7.3** — complete reusable email-template reference.
- Source commit: `fc7b22a74a50877c984b5e3427fe086a434d0ad0`; licence MIT.
- Source inspection: `Reverse Engineering Workspace/research/jmap-webmail-templates-source-inspection.md`.
- 48 template utility tests passed in [Actions run #1](https://github.com/REMAREMA6/simple-mailer/actions/runs/48802966339); report: `Reverse Engineering Workspace/captures/jmap-webmail-template-tests-run-1.md`.
- Source shows complete subject/body templates, editable composer application, placeholder handling, and browser-local persistence. These remain source-derived until UI/runtime capture.

**Software inventory:** `Reverse Engineering Workspace/research/software-inventory.md` lists reference applications, test services, dependencies, browsers, runtimes, licences, pins, and evidence.

## 3. Evidence-backed reference behaviour

The successful run established:
- Two valid workbook rows were processed.
- Two separate SMTP messages were accepted by Mailpit.
- Each message had only its corresponding contact in the To field.
- The same sender and subject were used; the body template substituted the contact name.
- Messages were sent sequentially, with a configured 50ms delay.
- Per-recipient and final completion output appeared.
- Mailpit captured exactly two messages.

The source inspection also found:
- Excel import rather than CSV.
- No visible invalid/blank/duplicate row handling in the inspected flow.
- No explicit retry/checkpoint/resume or partial-success recovery logic in the inspected send loop.
- No provider HTTP request batching or durable scheduling.
- An off-by-one remaining-row estimate and misleading “hours” label.

The runtime used a net8.0 compatibility override because the reference targets .NET Core 2.0 and the old images were unavailable. EPPlus 4.1.0 emitted a compatibility warning. This limitation is recorded in the capture; framework-specific behaviour is not claimed as a faithful .NET Core 2.0 reproduction.

## 4. Provider-specific batching and scheduling

SendGrid documentation was reviewed as an example only; it is not the selected provider unless the owner later chooses it.

Its Mail Send API documents:
- Up to 1,000 personalization objects and 1,000 total recipients per request.
- Duplicate recipient addresses in a personalization request are rejected.
- `send_at` scheduling up to 72 hours ahead.
- A `batch_id` for pause/cancel management of scheduled sends.
- HTTP 202 Accepted for a successfully accepted send request.

This demonstrates why the batch size cannot be assumed to be 200 or any other universal value. If the eventual provider limit is 200 and there are 1,000 contacts, Simple Mailer can divide them into five batches. The provider's request-rate limits are separate from its recipient-per-request limit.

Important status distinction: provider acceptance is not proof of delivery. The minimal UI should say “accepted/submitted” unless actual delivery confirmation is integrated.

See `Reverse Engineering Workspace/research/provider-contracts/sendgrid-example.md` for the exact contract notes and official links.

## 5. Minimal implementation guidance

The research supports a small, provider-adaptable workflow:

1. Import and normalize the contact list; validate addresses and remove duplicates before sending.
2. Compose one subject/body.
3. Determine the provider's actual recipient-per-request limit and any request-rate/quota constraints.
4. Split the contact list into batches using that limit.
5. Submit batches sequentially, or schedule each batch where the provider supports it.
6. Keep simple per-batch state (pending, accepted, failed) so a transient failure does not cause already accepted batches to be blindly resent.
7. Show total recipients, batches, accepted count, failed count, and completion status.

Do not introduce distributed queues, complex workflow engines, multi-tenant controls, CRM features, or analytics. For a one-person tool, use the smallest local state mechanism that makes scheduled work and partial failures understandable.

## 6. Remaining decision

The actual email provider has not been confirmed. Therefore the final recipient limit, API rate limit, scheduling horizon, and exact provider response semantics must be checked against that provider before implementation. This is a provider-selection dependency, not a reason to study more full-featured mail platforms now.

CSV versus Excel import is also not explicitly confirmed by the owner. CSV is the simpler default candidate; do not treat it as an approved requirement until chosen.

## 7. Workspace index and validation

- `Reverse Engineering Workspace/research/initial-findings.md` — scope and candidate screening.
- `Reverse Engineering Workspace/research/source-inspection.md` — source-derived candidate findings.
- `Reverse Engineering Workspace/research/runtime-plan.md` — runtime scenario and safety plan.
- `Reverse Engineering Workspace/research/provider-contracts/sendgrid-example.md` — provider contract example.
- `Reverse Engineering Workspace/captures/smart-mass-mailer-mailpit.json` — raw runtime evidence.
- `Reverse Engineering Workspace/captures/smart-mass-mailer-run-7.md` — runtime capture report.
- `Reverse Engineering Workspace/software-rules/capture.json` — structured Software Rules capture.
- `Reverse Engineering Workspace/software-rules/README.md` — capture index.

The capture passed Software Rules schema validation and cross-record integrity validation in [validation workflow run #1](https://github.com/REMAREMA6/simple-mailer/actions/runs/48790887319). Its coverage remains explicitly incomplete for unsupported or untested behaviours; validation confirms structure and reference integrity, not exhaustive behavioural coverage.


## 8. Current completion gate

This work is **not complete yet**. Remaining work is tracked in issue #10 and the feature/facet coverage documents. In particular:
- Finish Roundcube missing-recipient, session persistence, responsive, and recovery/failure scenarios; keep harness defects separate from product behaviour.
- Complete JMAP template UI/runtime verification, including create/edit/delete, selection, subject/body application, placeholder prompt/skip, post-insertion editing, and localStorage persistence across reload.
- Capture controlled mail-server/provider failure and recovery where the reference supports safe testing.
- Complete cross-facet source/contract coverage and integrate the required rule records.
- Re-run schema and cross-record integrity validation after the integrated capture is updated.
- Only then mark the handoff ready to start implementation.

Do not claim that a source review or a passing utility test is equivalent to a complete runtime capture.


## 7. Ordered work queue progress — items 4 and 5 completed

**Item 4 — draft autosave timing, edit/re-save, deletion and browser-reload persistence: complete.** The pinned Roundcube 1.7.7 default preference and effective runtime value were both 300 seconds; the framed autosave POST occurred 300.006 seconds after timer arming and was independently verified over IMAP without navigating away. The accelerated lifecycle tests verified no redundant save for an unchanged draft, body autosave re-save, immediate manual subject re-save, browser reload/reopen restoration, non-persistence of a later unsaved edit, and deletion from Drafts into Trash. Evidence: [Actions run #6](https://github.com/REMAREMA6/simple-mailer/actions/runs/48960482481), [artifact 16610584709](https://github.com/REMAREMA6/simple-mailer/actions/runs/48960482481/artifacts/16610584709), report `Reverse Engineering Workspace/captures/roundcube/item-4-draft-lifecycle-report.md`.

**Item 5 — cancel the unsaved-compose discard prompt: complete.** The Cancel control dismissed the prompt while keeping the compose form active and preserving recipient, subject and body. Independent IMAP confirmed no new draft was created and the pre-existing saved draft remained unchanged. Evidence: the same [Actions run #6](https://github.com/REMAREMA6/simple-mailer/actions/runs/48960482481) and [artifact 16610584709](https://github.com/REMAREMA6/simple-mailer/actions/runs/48960482481/artifacts/16610584709), report `Reverse Engineering Workspace/captures/roundcube/item-5-discard-cancel-report.md`.

**Next ordered item: 6 — open sent messages and verify their contents.**


## Ordered work queue items 6–7 — completed

**Item 6 — open sent messages and verify contents**
- Browser workflow [48964459502](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964459502) passed.
- Evidence [artifact 16612441939](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964459502/artifacts/16612441939); SHA-256 `efd05cf52393a971dead7a98688a524f6627d1b28d11e67cf87aec4e105a8eb4`.
- Opened `RC-SENT-OPEN-001` from Sent and verified subject, recipient and full body in Roundcube; independent GreenMail IMAP RFC822 fetch confirmed From, To, Subject, Message-ID and body.
- Report: `Reverse Engineering Workspace/captures/roundcube/item-6-sent-open-report.md`.

**Item 7 — template browser verification**
- Browser workflow [48964530344](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964530344) passed.
- Evidence [artifact 16612427142](https://github.com/REMAREMA6/simple-mailer/actions/runs/48964530344/artifacts/16612427142); SHA-256 `d134c61360b9586f0ada4c68fae6413ed4f13136fb988aaf6eb5002d8cf808f3`.
- Chromium exercised the pinned JMAP template picker and placeholder modal: Skip preserves unresolved tokens; confirming blank fields replaces those values with empty strings; partial input substitutes supplied values; a full page reload preserves the template in `localStorage` (`template-storage`) and keeps it selectable.
- The test used the actual reference components in an isolated browser harness, not a full authenticated JMAP server session. This limitation is explicit in the report: `Reverse Engineering Workspace/captures/jmap-webmail-template-browser-report.md`.

**Integrated validation:** both Software Rules capture JSON Schemas and cross-record integrity passed in [validation run 48965117913](https://github.com/REMAREMA6/simple-mailer/actions/runs/48965117913).

**Next ordered item:** 8 — template reuse across individual and bulk composition. Items 1–7 are complete; item 8 has not been started.


## Ordered work queue items 8–9 — completion

**Item 8 — template reuse across individual and bulk composition:** browser run pending at this handoff revision. The test mounts the actual JMAP template picker/store in Chromium with separate individual and bulk consumer forms; it checks editable subject/body reuse, unchanged saved template, unchanged bulk recipient list and localStorage reload. The bulk consumer is research-owned, not a native JMAP feature.

**Item 9 — mixed valid/invalid import rows and address normalization: complete.** [Actions run 48966278351](https://github.com/REMAREMA6/simple-mailer/actions/runs/48966278351). Four matrix jobs passed: mixed valid/invalid/valid rows, surrounding whitespace, mixed-case address, and display-name address. The mixed case sent only the first valid row before `.NET FormatException` aborted processing; later valid row was not attempted. Whitespace was parsed away, mixed-case spelling was preserved, and display-name syntax was parsed into separate name/address fields. Report: `Reverse Engineering Workspace/captures/smart-mass-mailer-item-9-mixed-normalization-report.md`.

**Integrated validation:** all three structured captures (Smart-Mass-Mailer, Roundcube and JMAP Webmail) passed JSON Schema validation and cross-record integrity in [Actions run 48967168547](https://github.com/REMAREMA6/simple-mailer/actions/runs/48967168547).

**Next ordered item:** 10 — bulk recovery: later-recipient continuation, restart, resume, and duplicate-send prevention.


## Ordered work queue items 10–11 — completed

**Item 10 — bulk recovery: later-recipient continuation, restart, resume and duplicate-send prevention: complete.**
- Isolated Smart-Mass-Mailer runtime matrix passed in [Actions run 48968269541](https://github.com/REMAREMA6/simple-mailer/actions/runs/48968269541).
- The first recipient was accepted; the second recipient's MAIL FROM received a controlled 451; the process exited non-zero and the third recipient was not attempted.
- Restarting from the original row produced accepted counts of first=2, second=1, third=1: the already accepted first recipient was duplicated.
- Restarting after manually changing `startRow` to the failed recipient row produced first=1, second=1, third=1. This is operator-managed resume, not automatic or durable checkpointing.
- Artifacts: [restart-from-start 16614600561](https://github.com/REMAREMA6/simple-mailer/actions/runs/48968269541/artifacts/16614600561) · [manual resume 16614158533](https://github.com/REMAREMA6/simple-mailer/actions/runs/48968269541/artifacts/16614158533).
- Report: `Reverse Engineering Workspace/captures/smart-mass-mailer-item-10-bulk-recovery-report.md`.
- Structured observations, evidence and runtime rules were added to `Reverse Engineering Workspace/software-rules/capture.json`.
- Compatibility boundary remains: the pinned reference declares .NET Core 2.0 but the runner used the documented net8.0 override.

**Item 11 — provider-neutral limits and scheduling rules: complete at provider-neutral level.**
- Added `Reverse Engineering Workspace/research/provider-neutral-bulk-limits-scheduling.md`.
- The document distinguishes recipient/message-envelope caps, request-rate limits, account quotas, payload size and scheduling horizon; defines sequential batch handling, transient retry boundaries, ambiguous-acceptance safeguards, accepted-versus-delivered status, timezone-aware UTC scheduling and a restart-safe local scheduler fallback.
- No numeric provider limits were invented. The provider remains unselected; SendGrid is an illustrative contract example only. Final provider-specific values and response semantics remain a dependency for the later provider-selection decision.

**Next ordered item:** 12 — complete API, authorization, mailbox-isolation and security evidence. Items 12–15 remain open.


## Ordered work queue items 12–15 — cross-cutting evidence and final disposition

**Item 12 — API, authorization, mailbox isolation and security evidence: captured with bounded limitations.**
- [Runtime run 48969511142](https://github.com/REMAREMA6/simple-mailer/actions/runs/48969511142), [artifact 16614713315](https://github.com/REMAREMA6/simple-mailer/actions/runs/48969511142/artifacts/16614713315).
- Login POST/302 and authenticated Inbox list/getunread request/response metadata recorded without credentials or token values.
- Two independent synthetic GreenMail accounts each saw their own Inbox marker and not the other account's marker. Unauthenticated mail route returned the login form.
- Session cookies were HttpOnly, SameSite=Lax and session-only; CSRF field present. Secure was false because the private test used HTTP. HTTPS, CSRF rejection, XSS, credential-at-rest and security-header checks remain open.

**Item 13 — configuration, background processing and integration evidence: captured with bounded limitations.**
- Effective IMAP/SMTP endpoints and SQLite environment values captured from the live container; GreenMail and Roundcube were running on a private Docker network.
- One refresh POST observed in 65 seconds idle. Prior captures continue to support the 12 keep-alive/3 refresh requests over 180002ms and 300-second draft autosave timer.
- Two-account IMAP integration tested. Earlier runtime runs cover SMTP send, rejection, timeout and ambiguous acceptance. External provider and TLS/authentication behaviour remain untested.

**Item 14 — performance/resource, keyboard and accessibility evidence: captured; screen-reader property remains open.**
- One 22-message sample: DOMContentLoaded 178.2ms; load event end 197.9ms; 21 resource entries; JS heap 17.1MB; Roundcube 0.01% CPU/61.38MiB and GreenMail 1.06% CPU/114.6MiB in one Docker stats snapshot. This is not a capacity benchmark.
- No horizontal overflow at 390/768/1440/1920 CSS-pixel widths.
- 30 keyboard Tab steps and Chromium accessibility tree captured. axe-core WCAG 2.1 A/AA found six violation categories: aria-command-name, aria-required-parent, color-contrast, link-name, list and meta-viewport.
- A Linux Orca 46.1/AT-SPI2 session and 18 physical Tab events were captured in run 48971301718. The speech log announced Orca startup and the Chrome frame but no Roundcube controls; the screen-reader property is `partial` and manual assistive-technology verification remains required.

**Item 15 — coverage-matrix gaps and final Reference Software Rules integration: disposition recorded.**
- Updated `Reverse Engineering Workspace/software-rules/roundcube-capture.json` with the item 12–14 scenario, execution, eight observations, runtime rules, artifact evidence and property-level inventory.
- Updated `Reverse Engineering Workspace/research/feature-coverage-matrix.md`, Software Rules README and this handoff.
- Remaining required properties have explicit captured/partial/not-observed status and rationale. Overall Roundcube completeness remains `incomplete`; the final handoff does not claim that untested security, screen-reader, configuration, API or performance properties passed.
- Readable report: `Reverse Engineering Workspace/captures/roundcube/items-12-14-crosscutting-report.md`.
- Runtime artifact: [16614713315](https://github.com/REMAREMA6/simple-mailer/actions/runs/48969511142/artifacts/16614713315).

**Final validation passed:** [run 48971784277](https://github.com/REMAREMA6/simple-mailer/actions/runs/48971784277) passed both Software Rules JSON Schema validation and cross-record integrity for the Smart-Mass-Mailer, Roundcube and JMAP Webmail captures. The earlier digest-format and cross-facet reference errors were corrected before this passing run.


### Item 14 — Orca follow-up

- [Orca runtime run 48971301718](https://github.com/REMAREMA6/simple-mailer/actions/runs/48971301718) · [artifact 16615920703](https://github.com/REMAREMA6/simple-mailer/actions/runs/48971301718/artifacts/16615920703).
- Orca 46.1/AT-SPI2 2.52.0 launched with Speech Dispatcher. Eighteen OS-level Tab events, browser accessibility tree, focus sequence and speech debug log were retained.
- The recorded speech output announced reader startup and the Chrome frame, but did not announce Roundcube controls. This is an inconclusive/negative automated assistive-technology result; human screen-reader verification remains open.


## Ordered queue items 12–15 — final evidence update

- Item 12 API/authorization/isolation/security runtime: [run 48969511142](https://github.com/REMAREMA6/simple-mailer/actions/runs/48969511142); source-derived security/session/CSRF/configuration checks are now documented with pinned Roundcube file locations in `captures/roundcube/items-12-14-crosscutting-report.md`.
- Item 13 configuration/background/integration runtime: same isolated two-account Roundcube + GreenMail capture; effective IMAP/SMTP/SQLite values, refresh behaviour, session keep-alive, draft autosave and local integration boundary are recorded in the report and structured capture.
- Item 14 performance/resource, responsive geometry, keyboard, browser accessibility tree and axe-core WCAG checks: captured in the cross-cutting report. The second Orca 46.1/AT-SPI2 session is [run 48977693527](https://github.com/REMAREMA6/simple-mailer/actions/runs/48977693527), [artifact 16617989143](https://github.com/REMAREMA6/simple-mailer/actions/runs/48977693527/artifacts/16617989143). Eighteen physical Tab events were captured; Orca announced startup, Chrome frame and browser address bar, but no Roundcube controls. The screen-reader property remains partial.
- Item 15 coverage disposition: property-level statuses, evidence references and rationales are integrated in `software-rules/roundcube-capture.json`; all unresolved properties remain explicit rather than being marked passed. Integrated validation is pending after this latest evidence update.


### Item 14 — Firefox/Orca result

[Firefox Nightly + Orca 46.1 run 48978695866](https://github.com/REMAREMA6/simple-mailer/actions/runs/48978695866) · [artifact 16618229221](https://github.com/REMAREMA6/simple-mailer/actions/runs/48978695866/artifacts/16618229221). The Roundcube web document was exposed to Orca; 18 physical Tab events traversed the application DOM focus sequence. Spoken output contained only reader startup and the Firefox frame, with no Roundcube control announcements. The screen-reader property remains partial.


## Final disposition — ordered items 12–15

See `Reverse Engineering Workspace/captures/roundcube/items-12-15-final-disposition.md` for the consolidated outcome.

- Items 12–13: runtime evidence captured for API, authorization, mailbox isolation, security metadata, effective configuration, background processing and local integrations; remaining untested security/provider boundaries are explicit.
- Item 14: performance/resource, responsive geometry, keyboard, browser accessibility tree, axe-core and Chromium/Firefox Nightly + Orca runtime evidence captured. Orca did not announce Roundcube controls; the screen-reader property remains partial.
- Item 15: all 15 facets and property inventory have evidence-backed states; Business Rules and Data source-derived rules added; all three captures pass schema and cross-record validation in [run 48979158521](https://github.com/REMAREMA6/simple-mailer/actions/runs/48979158521).

**Overall Roundcube capture remains incomplete and is not implementation-ready.** The remaining partial security, authorization, screen-reader, performance and provider-specific properties are listed in the final disposition and coverage matrix.

## Canonical Software Rules workspace — 2026-12-12

The root `software-rules/` folder has been rebuilt as a structured capture workspace governed by the separate [REMAREMA6/software-rules specification](https://github.com/REMAREMA6/software-rules). The previous improvised prose specification and its 85 hand-authored rules were removed; they are not treated as authoritative captures.

The workspace now contains:
- `software-rules/README.md` — capture index and required derivation order.
- `software-rules/captures/smart-mass-mailer.capture.json` — exact copy of the existing structured Smart-Mass-Mailer capture.
- `software-rules/captures/roundcube.capture.json` — exact copy of the existing structured Roundcube capture.
- `software-rules/captures/jmap-webmail.capture.json` — exact copy of the existing structured JMAP Webmail capture.
- `software-rules/EVIDENCE-REGISTER.md` — runtime evidence, source provenance, references, limits and validation boundary.

Imported record totals: 46 runtime rules, 12 source-derived rules, 76 observations, 20 scenarios, 25 executions and 32 evidence records. Each imported JSON file was verified byte-identical to its original in `Reverse Engineering Workspace/software-rules/`.

Validation workflow `.github/workflows/validate-capture.yml` now validates both the original research captures and the root workspace copies against the pinned Software Rules 0.2.0 JSON Schemas and cross-record integrity validator. Latest run [48983178505](https://github.com/REMAREMA6/simple-mailer/actions/runs/48983178505) passed both schema and integrity steps for all six files.

Required rule derivation order remains:
1. Runtime rules first, supported by actual executions, observations and runtime evidence.
2. Source-derived rules second, only where runtime evidence is insufficient, with pinned source provenance and verification state.
3. Inferred rules third, only from recognised standards or authoritative published guidance with exact source/clause provenance; no agent-only judgement.

**Outstanding specification blocker:** the inspected current main branch of `REMAREMA6/software-rules` contains runtime-rule and source-derived-rule specifications and declared-contract records, but no separate inferred-rules specification or inferred-rule schema. The workspace README records this honestly. Do not invent an inferred record class or treat standards as runtime evidence. Obtain the owner's location/revision for the third specification before creating inferred records.

The research captures retain their own completeness statuses: Smart-Mass-Mailer incomplete, Roundcube incomplete, and JMAP complete only for its narrow template-reuse scope. Schema/integrity validity does not convert any of those statuses into complete replication.


## Interim standards-backed inferred rules — 2026-12-12

Owner approved using agent discretion for the third derivation stage, provided the selected format is documented for later incorporation into the canonical Software Rules repository. The Simple Mailer workspace now contains a separate inferred-rule convention:
- `software-rules/inferred/FORMAT.md` — required record fields, provenance rules, template and explicit upstream-format boundary.
- `software-rules/inferred/rules.json` — initial inferred records and unresolved gap register.
- `software-rules/inferred/rule-format.schema.json` — local JSON Schema.

Initial rules:
- `INF-MESSAGING-001`: distinguish SMTP acceptance/relay handoff from final recipient delivery; IETF RFC 5321 §§6.1, 4.2.5.
- `INF-INTERFACE-001`: keyboard operability; W3C WCAG 2.2 SC 2.1.1 (Level A).
- `INF-INTERFACE-002`: focused components not entirely obscured by author-created content; W3C WCAG 2.2 SC 2.4.11 (Level AA).

All are explicitly inferred, unverified and awaiting owner decision. Their derivation and exact references are recorded. Unsupported/provider-dependent properties remain in the unresolved list rather than being guessed. Issue #10 comment 7652971781 records this update.

This local format is not asserted to be part of the upstream Software Rules schema. It is a reviewable bridge the owner can later incorporate or replace.
