# Proposed reference scope — JMAP Webmail email templates

**Status:** Selected autonomously under the owner's standing delegation; source inspection completed. Runtime execution remains pending.  
**Purpose:** Fill the known Roundcube gap for complete reusable email templates (not merely body snippets).

## Candidate identity

- Repository: https://github.com/root-fr/jmap-webmail
- Product: JMAP Webmail
- Proposed immutable revision: `fc7b22a74a50877c984b5e3427fe086a434d0ad0`
- Release reported in the pinned commit message: `v1.7.3`
- Licence reported by GitHub repository metadata and root LICENSE file: MIT
- Public project documentation describes reusable templates, categories, placeholder variables, a compose-toolbar template picker with search/filter, and a template manager in Settings.
- This candidate is a webmail client, but it uses JMAP and expects a JMAP-compatible mail server. The reference capture must use only a disposable test server or a purpose-built mock; no real mail accounts or recipients.

## Narrow investigation boundary

Investigate only the full reusable email-template workflow and the minimum surrounding email-client behaviour needed to understand it:

1. Open template management from settings.
2. Create a template and determine which fields are stored (at minimum subject and body; record recipient, sender, attachments, format, category and placeholders only if actually supported).
3. Name, categorize, save, edit, duplicate if supported, and delete a template.
4. Open the composer and discover the template picker.
5. Search/filter templates and select one.
6. Observe exactly which compose fields are populated (To/Cc/Bcc, subject, body, format, attachments) and which are left unchanged.
7. Exercise placeholder substitution, including known, missing and user-entered values.
8. Edit the inserted message and verify whether the saved template remains unchanged.
9. Reuse one template in a fresh compose session and verify persistence across reload/session boundaries.
10. Observe validation, errors and recovery for empty or invalid template data.

## Explicit exclusions

Calendar, contacts, filters, vacation responders, account administration, multi-account/shared-account workflows, bulk recipient import, bulk batching and scheduled bulk sending are not part of this reference scope. They are not needed to establish the template feature.

Do not infer that a JMAP implementation detail is required by Simple Mailer. Record protocol and server dependencies as reference-specific behaviour.

## Runtime execution plan

- Pin the exact commit above and record the MIT licence notice.
- Establish whether the repository's documented development/test setup provides a mock JMAP server or whether a compatible disposable JMAP server can be provisioned in GitHub Actions. This feasibility check must not connect to a real mailbox.
- Run the app in GitHub Actions with synthetic accounts and synthetic message data.
- Use browser automation to execute the scenarios above and capture screenshots, DOM/accessibility snapshots, network request metadata, application/server logs, and before/after template state where available.
- Save raw artifacts under `Reverse Engineering Workspace/captures/jmap-webmail-templates/`.
- Produce observations and a property coverage matrix before writing Runtime Software Rules.
- Source inspection has been completed for the template workflow; keep those source-derived findings explicitly separate from runtime observations.
- Validate the resulting structured capture using the repository's Software Rules schema and integrity validator.

## Known limitations

- The template functionality is documented by the project's README, but no runtime behaviour has been claimed or observed yet.
- The test-server / mock-server setup has not been verified. If it cannot be isolated in GitHub Actions, stop and report the blocker rather than connecting to any live mail service or inventing a substitute.
- This candidate is only intended to fill the full-template gap; it does not replace the Roundcube webmail reference.
- Source inspection report: [jmap-webmail-templates-source-inspection.md](../research/jmap-webmail-templates-source-inspection.md).
