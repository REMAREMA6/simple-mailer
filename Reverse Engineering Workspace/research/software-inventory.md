# Simple Mailer research — inspected software and tool inventory

This is the authoritative inventory of software actually selected, installed, run, or inspected during this research. A tool used only to support a capture is listed separately from a reference application. Every row records its role and the evidence boundary; inclusion does not mean every feature of that software is adopted by Simple Mailer.

## Reference applications

| Software | Exact version / immutable revision | Licence | How used | Evidence / status |
|---|---|---|---|---|
| Smart-Mass-Mailer (`nakov/Smart-Mass-Mailer`) | commit `cd4a6e48eb314732bb20254fd77dd6ecc6c5369f` | MIT | Focused reference for import + per-recipient sequential bulk sending | Installed/executed in GitHub Actions with synthetic workbook and Mailpit sink; [run #7](https://github.com/REMAREMA6/simple-mailer/actions/runs/48790407395); report `Reverse Engineering Workspace/captures/smart-mass-mailer-run-7.md`; source review `Reverse Engineering Workspace/research/source-inspection.md`. Runtime only establishes its tested happy path. |
| Roundcube Webmail | 1.7.7; source commit `3b774bc6272db5eeb680a802d83eb75d86a6fbb6`; image `roundcube/roundcubemail:1.7.7-apache` with digest retained in capture | GPL-3.0 | Core webmail reference: login, inbox, reading, compose, drafts, sent, saved responses | Installed and exercised in isolated GitHub Actions with GreenMail and Playwright. [Run #21](https://github.com/REMAREMA6/simple-mailer/actions/runs/48798843190) is the successful baseline. Expanded follow-up [run #23](https://github.com/REMAREMA6/simple-mailer/actions/runs/48802769714) failed; it is not used to support any new claim. The later expanded 29-scenario regression [run #24 / workflow #48993595185](https://github.com/REMAREMA6/simple-mailer/actions/runs/48993595185) passed and retained artifact [16624867329](https://github.com/REMAREMA6/simple-mailer/actions/runs/48993595185#artifacts), covering auth/session expiry, mail workflows, persistence, responsive states and SMTP/IMAP recovery. Source review: `Reverse Engineering Workspace/research/roundcube-source-inspection.md`. |
| JMAP Webmail | 1.7.3; source commit `fc7b22a74a50877c984b5e3427fe086a434d0ad0` | MIT | Complete subject+body reusable-template reference, filling Roundcube's saved-response gap | Source inspected and recorded in `Reverse Engineering Workspace/research/jmap-webmail-templates-source-inspection.md`. Pinned-source unit test workflow [run #1](https://github.com/REMAREMA6/simple-mailer/actions/runs/48802966339) passed. The real React template picker and composer were mounted in jsdom; subject/body prefill, placeholder selection, editing without changing the saved template, and localStorage rehydration were tested. No full authenticated JMAP-server browser session is claimed. |
| Cypht | Source snapshot at commit `3020c01d54dd27d6ed7518d1579dad18ea6294a2` (2026-12-11) | LGPL-2.1 | Independent modular webmail reference for IMAP/SMTP mail workflows, scheduling, authentication, session handling and configuration | Pinned source inspected; nine formal source-derived rules and five runtime rules recorded in `software-rules/captures/cypht.capture.json`. Login/logout, HTTP redirect, Home and responsive UI were captured in workflow [#48991613192](https://github.com/REMAREMA6/simple-mailer/actions/runs/48991613192). GreenMail mailbox/SMTP workflow is running in [#48992736621](https://github.com/REMAREMA6/simple-mailer/actions/runs/48992736621). |
| Iris | Source snapshot at commit `fd7ddb3f1ba735887be0a403aaea7df7769ddd58` (2026-09-23) | AGPL-3.0-or-later | Focused desktop batch sender with document parsing, templates, SMTP delivery, progress, recovery and offline .eml/.msg generation | Pinned source inspected; eleven source-derived and eleven runtime rules recorded in `software-rules/captures/iris.capture.json`. Workflow [#48991344243](https://github.com/REMAREMA6/simple-mailer/actions/runs/48991344243) passed 384 tests including local SMTP integration and GUI smoke/screenshot tests; [performance workflow #48993229443](https://github.com/REMAREMA6/simple-mailer/actions/runs/48993229443) profiled 1–5,000 recipient batches and verified the DOCX parser with a synthetic table probe. |
| SnappyMail | Source snapshot at commit `0e1f52677e54c3caed7ca70120a22a8e058808d3` (2026-12-11) | AGPL-3.0 | Independent actively maintained webmail reference and secured RainLoop fork | Pinned SMTP/IMAP/account/message-action source inspected; ten formal source-derived rules recorded in `software-rules/captures/snappymail.capture.json` and `Reverse Engineering Workspace/research/snappymail-source-inspection.md`. GreenMail runtime workflow [#48992742016](https://github.com/REMAREMA6/simple-mailer/actions/runs/48992742016) is building the pinned application. |

## Additional reference selection notes

Cypht was added because it is an independent webmail implementation with modular IMAP/SMTP support and source-visible scheduled-send, session and configuration paths. It is pinned to an immutable commit and is being studied only for relevant email-client behaviours; unrelated feeds, calendar and groupware modules are excluded. Its first runtime pass captured login, invalid credentials, Home, logout confirmation/termination and responsive geometry. A separate GreenMail workflow is now exercising mailbox, draft and SMTP behaviour.

## Test services and infrastructure

| Software | Exact version / pin | Role | Evidence boundary |
|---|---|---|---|
| GreenMail | 2.1.15; image `greenmail/standalone:2.1.15` | Disposable local IMAP/SMTP test mailbox for Roundcube |
| GreenMail | 2.1.3; image `greenmail/standalone:2.1.3` | Disposable local IMAP/SMTP test mailbox for Cypht and SnappyMail | Synthetic messages only; independently queried over IMAP. SMTP acceptance/storage does not prove external delivery. |
| Mailpit | Workflow used mutable tag `axllent/mailpit:latest`; resolved image digest in run #7: `sha256:e8e223dffcee725fc0e54371980e4c640a8994bcc38426a381f71988ef0749ec` | Local SMTP sink for Smart-Mass-Mailer bulk-send test | Captured two synthetic messages; no external delivery. The tag was not pinned in the original workflow, so conclusions are tied to the recorded digest, not a future `latest` image. See raw JSON, run #7 report and Actions log. |
| GitHub Actions | Ubuntu 24.04 runner | Isolated reproducible installation/execution environment | Workflows and logs are linked per capture. |
| Docker Engine | Runner-provided version; record exact runtime metadata in each workflow artifact | Runs disposable reference/test-service containers | Used for Roundcube + GreenMail. |
| Chromium | Playwright-managed browser build; version captured by Roundcube runtime environment | Real browser interaction and UI evidence | Browser automation is evidence for the scenarios actually executed, not a claim of exhaustive accessibility conformance. |
| Playwright | 1.57.0 in Roundcube capture workflow | Browser automation, screenshots, DOM/control/accessibility snapshots | Roundcube capture scripts and uploaded artifacts. |
| Node.js | 22 in JMAP verification workflow; Roundcube workflow uses Node 22 | Runs browser automation and JMAP Webmail's JavaScript test tooling | Exact runtime recorded by workflow artifact. |
| Python | 3.12 in Roundcube workflow | IMAP/SMTP seeding and independent mailbox verification | Exact runtime recorded in workflow metadata. |
| .NET SDK/runtime | .NET 8 compatibility override for the legacy Smart-Mass-Mailer project | Executes legacy reference under available runner runtime | Not a faithful reproduction of the project's original .NET Core 2.0 runtime; compatibility limitation remains attached to the evidence. |

## JMAP Webmail source-declared dependencies inspected

At the pinned JMAP Webmail commit, `package.json` and `package-lock.json` declare the dependency graph. The key components relevant to this research are:

| Software | Declared version | Role |
|---|---|---|
| Next.js | `^16.3.5` | Web framework |
| React / React DOM | `^19.3.0` | UI runtime |
| Zustand | `^5.0.9` | Template state store and persistence middleware |
| DOMPurify | `^3.4.15` | Sanitization of imported/substituted values |
| Vitest | `^4.0.18` | Unit test runner |
| Playwright test | `^1.63.0` | Project browser test framework; no test execution claimed merely from inspecting its declaration |

The lockfile pins resolved dependency versions; the JMAP workflow records its SHA-256 and installs using `npm ci`. Declared package ranges are not substitutes for the resolved lockfile or runtime version record.

## Protocols and provider contracts

| Contract / standard | Use in research | Evidence boundary |
|---|---|---|
| IMAP | Mailbox listing, folders, flags, message persistence checks | GreenMail test service behaviour and official protocol semantics must remain distinct. |
| SMTP | Submission from the reference app to local test sink | Local acceptance only; not delivery confirmation. |
| JMAP (RFC 8620) | JMAP Webmail's mail protocol boundary | README/source declares implementation; no runtime JMAP server interaction has yet been captured. |
| SendGrid Mail Send API | Example provider-specific batching/scheduling contract | Documentation example only; SendGrid is not selected as Simple Mailer's provider. `Reverse Engineering Workspace/research/provider-contracts/sendgrid-example.md`. |

## Research software and methodology

- Reverse-Engineering Agent repository: `REMAREMA6/reverse-engineering-agent`, branch `refine/reverse-engineering-agent`; skills used: `re-scope`, `re-capture`, `re-rules`.
- Software Rules specification: `REMAREMA6/software-rules`; schema v0.2.0 and its integrity validation workflow.
- GitHub Actions workflows in this repository: `.github/workflows/reference-capture.yml`, `.github/workflows/roundcube-runtime.yml`, `.github/workflows/validate-capture.yml`, and `.github/workflows/jmap-template-reference.yml`.

## Rules for maintaining this inventory

1. Add every reference application, test server, browser, runtime, database, proxy, mock, protocol simulator, or other software actually used.
2. Pin versions/commits/images wherever possible. If not possible, explicitly record why and preserve runtime version output.
3. Record licence and source URL for each reference application.
4. Record whether each item was merely inspected, installed, executed, or independently verified.
5. Link each item to raw artifacts, reports, and Actions runs.
6. Do not imply a reference's unrelated features are in Simple Mailer's scope.
7. Do not label source inspection or unit tests as runtime UI observations.
8. Keep this file synchronized as research continues; the inventory is not complete until all final research software and test dependencies are listed.
