# Proposed reference scope: Bulwark Webmail — full email templates

**Status:** Proposed secondary reference; owner approval required before running the application or inspecting its implementation source. Public documentation, repository metadata, package metadata and the licence file were screened only to assess suitability.

## Target identity

- Project: Bulwark Webmail
- Repository: https://github.com/bulwarkmail/webmail
- Proposed release: 1.22.2
- Immutable source commit: 334051febd29511740e770ed9ed47dec5bb5c5f2
- Tag: 1.22.2 (lightweight tag resolves directly to the commit)
- Licence: AGPL-3.0-only, verified in the release's LICENSE and package.json. GitHub repository metadata reports NOASSERTION, so the actual checked-in licence and package declaration are used as the evidence.
- Release published: 2026-12-02.
- Stack: TypeScript/Next.js 16, React, JMAP client.
- Project docs describe reusable full email templates, including subject/body, a template picker, management under Settings > Composing > Email templates, and saving a message as a template.
- Important scope boundary: Bulwark is a broader JMAP webmail suite for Stalwart (mail, calendar, contacts, files, SSO, 2FA, plugins). Only the mail composer/template workflows are included; other product areas are excluded.

## Why this candidate

Roundcube 1.7.7 has been useful for inbox, compose, drafts, and sent-message reference capture, but its built-in saved responses are body snippets without a subject field. Bulwark's official composing documentation describes complete reusable email templates and a composer picker, so it is a candidate to capture the missing subject-and-body template workflow.

Official feature documentation: https://bulwarkmail.org/docs/features/email/composing

## Proposed runtime environment

- GitHub Actions Ubuntu 24.04 runner.
- Pin the repository checkout to commit 334051febd29511740e770ed9ed47dec5bb5c5f2 and verify package version 1.22.2.
- Use Node 26 as required by the pinned Dockerfile base image / release stack.
- Proposed first-stage UI runtime: run the pinned application in its documented development mode using the built-in mock JMAP server (DEV_MOCK_JMAP=true, JMAP_SERVER_URL=/api/dev-jmap). The project supplies .env.dev.example and documents that this mode requires no external mail server.
- Use Playwright to interact with the actual running browser UI. Use a synthetic account and synthetic message content only.
- The mock JMAP server is a development/test dependency, not the production Stalwart backend. All resulting runtime rules must state this environment limitation. If the mock does not implement the required template operations or persistence, stop and propose a second-stage Stalwart JMAP test environment rather than pretending the mock represents production behaviour.
- No real user account, mailbox, provider credentials, or external mail delivery.

## Included study scope

1. Template management: open Settings > Composing > Email templates; create a named template; save; list; reopen/edit; delete if supported.
2. Template content: observe whether the saved object contains subject and body, and record supported body format.
3. Template selection: open a new compose form; open Templates picker; find/select the saved template; observe subject/body prefill.
4. Edit after selection: change the loaded subject/body for the current message; verify the saved template remains unchanged unless an explicit template update is performed.
5. Save-as-template: create a compose message, use Templates > Save as template, name it, save, and verify it appears in the template list/picker.
6. Persistence: reload the app and verify templates remain available; where the mock cannot establish cross-session persistence, record the limitation.
7. Scope-limited extras: observe categories/favourites/search/placeholders only as needed to explain basic template selection. Do not treat advanced variables, categories, favourites, or placeholder substitution as Simple Mailer requirements without separate owner approval.

## Explicit exclusions

- Calendar, contacts, file storage, SSO, 2FA, multi-account administration, admin dashboard, plugins, S/MIME, scheduled send, filters, analytics, and all non-template workflows.
- No copying of source code or adopting the full Bulwark architecture in Simple Mailer.
- No claim that the development mock proves Stalwart JMAP server semantics.

## Initial runtime scenarios

- BW-TPL-01: Start the pinned application in the documented mock-JMAP mode and authenticate with a synthetic account.
- BW-TPL-02: Navigate to Settings > Composing > Email templates and capture the empty/list state.
- BW-TPL-03: Create a template named BW-TEMPLATE-001 with a synthetic subject and body; capture validation and save feedback.
- BW-TPL-04: Open a new compose form, open the Templates picker, select BW-TEMPLATE-001, and verify subject and body values.
- BW-TPL-05: Edit the prefilled subject/body in the current compose form; navigate away and reopen the template list to see whether the saved template changed.
- BW-TPL-06: Save a composed message as a new template using Templates > Save as template; verify it appears in settings and the picker.
- BW-TPL-07: Reload the browser/session and verify saved template availability.
- BW-TPL-08: Exercise missing template name/empty content validation and a controlled save failure if the mock exposes a safe way to do so.
- BW-TPL-09: Record the mock JMAP requests/responses and mock state changes for template CRUD and template insertion.
- BW-TPL-10: Capture desktop and mobile composer/template picker layouts.

## Evidence plan

- Record exact Git commit, tag, package version, Node version, OS, environment variables and mock JMAP mode.
- Capture Playwright screenshots, browser video, rendered DOM/control inventories, accessibility tree where available, HTTP requests/responses, mock JMAP request/state evidence, logs, timings and failure cases.
- Preserve raw artifacts under Reverse Engineering Workspace/captures/bulwark-templates/ and upload them as GitHub Actions artifacts.
- Create separate runtime observations and runtime rules; keep source-derived rules and official documentation contracts distinct.
- Review all 15 Software Rules facets that apply to this bounded scope, with property statuses and evidence references.
- Validate the resulting capture against the Software Rules schemas and cross-record integrity validator.

## Approval requested

Approve or reject this exact secondary reference (Bulwark Webmail 1.22.2 / commit 334051febd29511740e770ed9ed47dec5bb5c5f2, AGPL-3.0-only) and the limited template workflow scope. If approved, proceed with GitHub Actions installation and runtime capture. Roundcube work continues independently.
