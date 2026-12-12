# Simple Mailer — Software Rules

**Deliverable status:** Baseline specification drafted from completed research and explicit engineering inference.  
**Target:** Simple Mailer — a single-owner personal email application whose primary workflow is safe, controlled bulk sending.  
**Scope authority:** GitHub issue [#10](https://github.com/REMAREMA6/simple-mailer/issues/10).  
**Version:** 1.0.0-draft  
**Last assessed:** 2026-12-12

## 1. Purpose and authority

This document defines the software rules Simple Mailer should follow when it is designed and implemented. It is the product-facing deliverable; it is not merely a report about the reference applications.

Every rule is labelled by its basis:

- **[RUNTIME]** — behaviour directly observed while a named reference application was executing. The rule is transferable only to the extent stated; it is not automatically a Simple Mailer requirement.
- **[SOURCE]** — behaviour or constraints inferred from inspected source code at an immutable revision. Execution/reachability limitations remain attached.
- **[INFERRED]** — a reasoned design rule for Simple Mailer. It is an intentional product decision/recommendation, not a claim about an existing reference application.
- **[CONTRACT]** — a protocol or provider contract declared by an identified authoritative specification. A contract is not proof that a particular implementation conforms.

A Simple Mailer rule may be informed by more than one evidence class. The labels are never merged. Where a reference finding informs a product rule, both the finding and the product inference are stated.

## 2. Product boundary

Simple Mailer is a single-owner personal email application. Its primary feature is controlled bulk sending. The ordinary email-client features support correspondence management.

### In scope

1. Receive, list, open and read incoming mail.
2. Compose and send an individual email.
3. Create, save, reopen, edit and delete drafts.
4. Browse and open sent messages.
5. Import recipient addresses from a supported file.
6. Prepare one message for multiple recipients and send through provider-compliant batches.
7. Show progress, accepted/failed/unknown/remaining outcomes.
8. Schedule a send or introduce deliberate delays where supported and useful.
9. Create multiple named reusable templates containing subject and body.
10. Use a template in individual or bulk composition; edit the loaded copy without silently changing the saved template.

### Out of scope unless separately approved

Newsletter subscription pages, marketing automation, drip campaigns, CRM/contact relationship management, segmentation, open/click tracking, analytics dashboards, multi-user administration, enterprise-scale architecture, elaborate queue infrastructure, template sharing, drag-and-drop email design, advanced merge-variable systems and unrelated reference-platform features.

### Scope constraints

- One owner; do not design multi-tenant administration.
- Provider-specific quotas, rate limits, payload ceilings, scheduling horizon and delivery-event semantics must remain configurable until a provider is selected.
- The import format is not yet owner-confirmed. CSV is a candidate, not a settled contract.
- No real recipients are used in research or test automation.
- Provider acceptance is not the same as final delivery.
- A successful local SMTP sink test is not proof of external email delivery.

## 3. Cross-cutting rules

### SM-GEN-001 — Evidence provenance

**[INFERRED]** Every product rule, implementation decision and verification result must retain its evidence class. Runtime observations, source-derived findings, external contracts and design inferences must not be described interchangeably.

### SM-GEN-002 — Explicit state

**[INFERRED]** The application must represent materially different states distinctly. In particular, a send attempt can be pending, accepted by the submission service, rejected, failed before acceptance, or of unknown outcome. Unknown must never be silently converted to failed or accepted.

### SM-GEN-003 — Single-owner simplicity

**[INFERRED]** Prefer the smallest design that reliably supports one owner's mail workflows. Do not add multi-tenant roles, campaign management, analytics or distributed infrastructure without a demonstrated requirement.

### SM-GEN-004 — No silent data loss

**[INFERRED]** User-authored recipients, subject, body, selected template, imported recipient list and draft content must not disappear silently after validation errors, network failures, navigation warnings or recoverable send failures.

### SM-GEN-005 — Explicit user action for sending

**[RUNTIME: Roundcube template/compose and individual-send flows demonstrate selection and Send as separate actions.] [INFERRED]** Loading or selecting a template, importing recipients, preparing batches or scheduling a message must never submit a message by itself. Sending requires an explicit user action or an explicitly confirmed scheduled-send action.

### SM-GEN-006 — No unsupported guarantees

**[INFERRED]** Do not promise exactly-once delivery, inbox placement, recipient reading, or final delivery when the selected provider does not expose evidence for those outcomes.

---

# 4. The 15 Software Rules facets

## Facet 1 — Interface

### SM-UI-001 — Separate primary work areas
**[INFERRED]** Provide clear destinations for Inbox, Compose, Drafts, Sent, Bulk Send and Templates. Keep the bulk workflow discoverable without turning the application into a campaign-management product.

### SM-UI-002 — Message list and message detail
**[RUNTIME: Roundcube 1.7.7]** A mailbox list exposes message sender and subject; opening a message exposes its subject, sender, date and body. The tested message view also exposed reply, forward, delete and mark actions.  
**[INFERRED]** Simple Mailer should show enough sender, recipient, subject, date and read-state information to identify a message in a list, and provide a separate readable message-detail view.

### SM-UI-003 — Empty, loading and error states
**[RUNTIME: Roundcube 1.7.7]** An empty Inbox displayed explicit empty-list/mailbox feedback with zero message rows.  
**[INFERRED]** Every mailbox, draft, sent, template and bulk-recipient list must distinguish loading, populated, empty and failed states. An empty list must not look like an indefinitely loading or broken screen.

### SM-UI-004 — Compose fields remain editable
**[RUNTIME: Roundcube 1.7.7]** The tested compose form exposed From, To, Subject and body controls.  
**[INFERRED]** Simple Mailer compose and bulk-compose forms must expose editable recipients, subject and body before submission. Read-only previews must be visually distinguishable from editable fields.

### SM-UI-005 — Recipient entry feedback
**[RUNTIME + SOURCE: Roundcube 1.7.7]** Roundcube uses a visible tokenized recipient control and a separate serialized form value. Filling the hidden field alone did not establish a valid recipient. Its source parses separators and autocomplete state.  
**[INFERRED]** Use an explicit recipient-entry component that shows committed addresses as removable tokens, identifies invalid entries, and does not treat uncommitted text as a validated recipient.

### SM-UI-006 — Responsive layout
**[RUNTIME: Roundcube 1.7.7]** Four tested viewport widths (390, 768, 1440 and 1920 CSS px) showed no horizontal overflow in the tested views.  
**[INFERRED]** All in-scope screens must remain usable on narrow and wide viewports. Test actual interaction and content wrapping, not only container width.

### SM-UI-007 — Keyboard and assistive technology
**[RUNTIME: Roundcube 1.7.7]** Thirty keyboard Tab steps, an accessibility tree and axe-core checks were captured; six violation categories were reported. Orca 46.1 sessions in Chromium and Firefox Nightly did not capture Roundcube control utterances.  
**[INFERRED]** Simple Mailer must use semantic controls, accessible names, visible focus, logical keyboard order, labelled validation, and announced asynchronous status. Automated accessibility scans are necessary but insufficient; test with a human-operated screen reader before claiming screen-reader support.

### SM-UI-008 — Bulk-send review screen
**[INFERRED]** Before a bulk send, show the message subject/body, recipient count, batch count, selected sender/account, schedule/delay and any excluded/invalid/duplicate rows. Require explicit confirmation before the first submission.

### SM-UI-009 — Progress and outcomes
**[INFERRED]** During bulk sending, show processed, accepted, failed, unknown and remaining counts separately. Do not label provider acceptance as delivery.

## Facet 2 — Behaviour

### SM-BEH-001 — Open and read a message
**[RUNTIME: Roundcube 1.7.7]** Selecting a tested Inbox row opened a full message view. Independent IMAP inspection confirmed the message acquired the `\\Seen` flag after the full-message show action.  
**[INFERRED]** Opening a message should display its content and update read state according to the mailbox protocol/provider semantics. Previewing a row and opening the full message may have different read-state effects; define and test the intended behaviour.

### SM-BEH-002 — Compose and individual send
**[RUNTIME: Roundcube 1.7.7]** A valid recipient committed through the visible tokenized control, followed by Send, resulted in SMTP submission to the local test service and a Sent copy in GreenMail.  
**[INFERRED]** Individual sending must validate the message, submit through the selected provider, show the resulting submission state, and preserve a Sent record when the provider/application contract supports it.

### SM-BEH-003 — Draft save and reopen
**[RUNTIME: Roundcube 1.7.7]** Save Draft created a Drafts item; reopening restored recipient, subject and body.  
**[INFERRED]** Drafts must preserve the editable message fields and restore them when reopened.

### SM-BEH-004 — Unsaved compose navigation
**[RUNTIME: Roundcube 1.7.7]** Navigating away with unsaved changes displayed a discard prompt. Cancel retained the compose form and all tested values without creating a new Drafts item.  
**[INFERRED]** Warn before discarding unsaved content. Cancel must leave the current form and values intact.

### SM-BEH-005 — Reusable subject-and-body templates
**[RUNTIME: JMAP Webmail 1.7.3 component-level Chromium/jsdom tests]** The tested template picker/store populated subject and body; editing the current message did not mutate the saved template. A research harness also used the same template in individual and bulk composition while preserving the recipient list. This was not a full authenticated JMAP server session.  
**[INFERRED]** A saved template must contain a recognisable name, subject and body. Selecting it copies subject/body into the current composer; the copy remains editable and does not mutate the saved template unless the owner explicitly edits/saves the template in the manager. Template selection never sends a message or changes the recipient list.

### SM-BEH-006 — Bulk send is sequential and controlled
**[RUNTIME: Smart-Mass-Mailer]** The tested reference sent one separate message per recipient row sequentially, with a configured delay.  
**[INFERRED]** Simple Mailer must process batches in a deterministic order and respect selected-provider request and recipient limits. It must not launch an unbounded parallel send loop.

### SM-BEH-007 — Import before send
**[RUNTIME: Smart-Mass-Mailer]** The tested reference imported workbook rows and sent one message per row; blank/malformed values failed the process and duplicate exact addresses were sent twice.  
**[INFERRED]** Import must be a preparation step. Show the parsed recipient set and validation results before any message is submitted.

### SM-BEH-008 — Scheduled send is distinct from immediate send
**[INFERRED]** A scheduled bulk send must persist its intended time and time zone, remain visibly scheduled until execution, and allow cancellation before the execution boundary. Selecting a delay is not the same as durable scheduling.

## Facet 3 — Business Rules

### SM-BR-001 — Recipient validity
**[SOURCE: Roundcube 1.7.7, `program/include/rcmail_sendmail.php`]** To/Cc/Bcc values are parsed; invalid parsed addresses are rejected for non-draft submissions.  
**[RUNTIME: Smart-Mass-Mailer]** Blank and malformed imported values caused fail-fast errors in the tested reference; mixed valid/invalid/valid rows stopped at the malformed row.  
**[INFERRED]** Simple Mailer must validate each imported address independently, preserve its source row, and report row-level results. One invalid row must not silently invalidate or discard unrelated valid rows.

### SM-BR-002 — Duplicate recipient policy
**[RUNTIME: Smart-Mass-Mailer]** Two identical valid rows generated two separate messages; automatic duplicate suppression was not observed.  
**[INFERRED]** Detect duplicates after normalization and make the policy explicit before sending. Default to warning and excluding exact normalized duplicates from a single bulk job unless the owner explicitly chooses to send duplicates. Preserve original imported values for audit/display.

### SM-BR-003 — Recipient privacy
**[RUNTIME: Roundcube/SMTP test boundary]** The Smart-Mass-Mailer happy path used one separate message per contact, with only that contact in the To field.  
**[INFERRED]** Bulk recipients must not see other recipients' addresses. Prefer one message per recipient or a provider-supported private-recipient mechanism whose privacy semantics are verified. Never expose the full imported list in To/Cc.

### SM-BR-004 — Provider limits are configuration, not assumptions
**[CONTRACT/INFERRED]** Limits differ by provider, account, endpoint, message size and time window.  
**[INFERRED]** Resolve applicable per-message recipient cap, request-rate limit, account quota, payload ceiling and scheduling horizon from the selected provider's current official contract. Store them as provider configuration and do not hardcode SendGrid values as universal rules.

### SM-BR-005 — Template semantics
**[INFERRED]** Template selection replaces the current subject/body with a copy of the selected template. The recipient list and sender selection remain unchanged. The owner reviews and edits the copy before sending. Advanced merge fields, categories and rich design are excluded until requested.

### SM-BR-006 — Accepted is not delivered
**[CONTRACT/INFERRED]** SMTP positive completion after message data indicates acceptance of responsibility by the receiving SMTP server; it does not establish final delivery to the recipient's inbox.  
**[INFERRED]** Product wording must use precise states such as submitted/accepted, rejected, deferred, unknown or delivered only when a provider delivery event supports that claim.

## Facet 4 — Data

### SM-DATA-001 — Message data
**[INFERRED]** A message record should preserve, at minimum, stable local identity, sender/account identity, To/Cc/Bcc recipient sets, subject, body representation, creation/update times, submission state, provider identifiers where available, and links to draft/sent/mailbox state. Do not conflate local message identity with provider Message-ID.

### SM-DATA-002 — Template data shape
**[SOURCE: Roundcube 1.7.7]** Roundcube's saved response record stores id, name, data and is_html; it does not include a subject field and is therefore not a complete subject-and-body template.  
**[RUNTIME: JMAP Webmail component tests]** The tested template workflow supports subject/body prefill and message-local editing.  
**[INFERRED]** Simple Mailer template records require stable ID, name, subject, body, body format (plain text/HTML if supported), created time and updated time. Keep template content separate from the current message copy.

### SM-DATA-003 — Imported recipient record
**[INFERRED]** Preserve original cell/text, parsed address, optional display name, source file/row, normalized comparison key, validation state and duplicate relationship. Do not discard malformed rows before the user can inspect the import report.

### SM-DATA-004 — Send attempt record
**[INFERRED]** Store job ID, recipient identity, batch number, attempt number, start/end times, provider response/status, acceptance certainty, error category and provider message identifier where available. The record must support recovery without guessing which recipients were already accepted.

### SM-DATA-005 — Minimise personal data
**[INFERRED]** Keep only recipient and message data needed for the stated workflows. Avoid retaining imported workbooks or raw credentials longer than necessary. Redact secrets and message bodies from operational logs unless explicitly required for a protected diagnostic purpose.

## Facet 5 — Persistence

### SM-PER-001 — Draft durability
**[RUNTIME: Roundcube 1.7.7]** The default autosave preference and runtime value were 300 seconds. A timer-triggered save request occurred 300.006 seconds after arming; IMAP independently showed the Drafts item.  
**[INFERRED]** Draft autosave should be enabled with a clear save indicator and a bounded interval. The application must not imply that a draft is saved until the persistence operation succeeds.

### SM-PER-002 — Draft edit/re-save
**[RUNTIME: Roundcube 1.7.7]** Editing a saved draft replaced its prior Drafts item; manual re-save replaced it again. One current draft remained.  
**[INFERRED]** Update the existing draft identity when editing; avoid creating duplicate draft records for each autosave. Handle concurrent or stale edits explicitly.

### SM-PER-003 — Draft reload and deletion
**[RUNTIME: Roundcube 1.7.7]** Browser reload and Drafts-list reopen restored the latest saved fields. Deleting a draft removed it from Drafts and moved it to Trash, not permanent expunge.  
**[INFERRED]** Saved drafts must survive reload/session restoration. Define whether delete means soft-delete/trash or permanent deletion and communicate it accurately.

### SM-PER-004 — Sent copy
**[RUNTIME: Roundcube 1.7.7]** The sent item appeared in Sent; browser-visible subject, recipient and body matched an independent IMAP RFC822 fetch.  
**[INFERRED]** Preserve a sent copy when supported, and distinguish the provider's accepted submission from successful persistence of the Sent copy. Surface a partial outcome if submission succeeds but Sent persistence fails.

### SM-PER-005 — Durable bulk progress
**[RUNTIME: Smart-Mass-Mailer]** Restarting from the original row after a partial run duplicated the previously accepted first recipient. Manually changing the start row avoided replay in one controlled case; the reference had no automatic durable checkpoint.  
**[INFERRED]** Persist recipient-level progress and attempt state before allowing a job to be resumed. Resume must not depend on editing a spreadsheet row number or guessing from console output.

### SM-PER-006 — Scheduled jobs
**[INFERRED]** Persist scheduled-send time in UTC plus the originating time-zone context, selected provider/account, message snapshot, recipient snapshot or stable import reference, and cancellation state. A restart must not silently lose or duplicate a scheduled job.

## Facet 6 — API

### SM-API-001 — Explicit application boundary
**[RUNTIME: Roundcube 1.7.7]** Browser instrumentation captured login POST/redirect and authenticated mail/list and unread-count request/response metadata. Request bodies and secrets were intentionally excluded.  
**[INFERRED]** Simple Mailer must define a small, explicit application API for mailbox operations, drafts, templates, import validation, bulk-job creation, progress and cancellation. Do not expose provider credentials or raw provider administration endpoints to the browser.

### SM-API-002 — Validate at the server boundary
**[INFERRED]** Validate recipient addresses, template identifiers, message sizes, batch requests, schedule times and ownership on the server even when the UI performs equivalent checks.

### SM-API-003 — Idempotent job creation
**[INFERRED]** Creating a bulk job must support a client-generated idempotency key or equivalent unique request identity so that a retried create request does not create two independent jobs.

### SM-API-004 — Safe response model
**[INFERRED]** API responses must return stable identifiers, explicit status and actionable validation/error details without leaking credentials, session tokens, raw stack traces or other recipients' personal data.

## Facet 7 — Messaging

### SM-MSG-001 — Separate mailbox retrieval and message submission
**[CONTRACT/INFERRED]** Receiving/listing mail and submitting outbound mail are distinct protocol responsibilities.  
**[INFERRED]** Use the selected mailbox/provider's supported receive/sync interface for Inbox/Drafts/Sent state and a verified submission interface for outbound mail. Do not assume SMTP submission itself updates every mailbox view.

### SM-MSG-002 — Recipient privacy
**[RUNTIME: Smart-Mass-Mailer]** The tested bulk sender emitted one message per recipient with only that recipient in To.  
**[INFERRED]** Ensure each recipient receives only the intended recipient headers. Verify privacy at the receiving test sink, not only in the UI preview.

### SM-MSG-003 — Sequential batches and pacing
**[RUNTIME: Smart-Mass-Mailer]** The tested application processed recipients sequentially with a configured inter-message delay.  
**[INFERRED]** Process batches sequentially by default, applying provider limits and backoff. Concurrency may be introduced only if the provider contract and duplicate/recovery model support it.

### SM-MSG-004 — Acceptance certainty
**[RUNTIME: Roundcube SMTP fault matrix]** Explicit MAIL/RCPT/DATA rejections produced stage-specific feedback. A lost final SMTP acknowledgement after the sink had stored the message produced an apparent send error; manual retry stored a second copy with the same Message-ID.  
**[INFERRED]** Record ambiguous post-submission outcomes as unknown. Never blindly retry an ambiguous accepted-or-not-accepted send without a provider-supported idempotency/reconciliation mechanism or explicit owner decision.

### SM-MSG-005 — Delivery status semantics
**[INFERRED]** Report local queueing, provider submission/acceptance, provider rejection and downstream delivery events separately. Do not manufacture delivery status when the provider supplies no event.

## Facet 8 — Identity and Authentication

### SM-ID-001 — Single-owner identity
**[INFERRED]** The application has one owner identity. Do not add public registration or multi-user administration. Authenticate the owner before exposing mailbox content, templates, imports or send controls.

### SM-ID-002 — Credential protection
**[RUNTIME: Roundcube]** Tested session cookies were HttpOnly and SameSite=Lax; the isolated HTTP test did not set Secure.  
**[SOURCE: Roundcube 1.7.7]** Source defaults and session code define cookie/session behaviour, but defaults are not a production security assessment.  
**[INFERRED]** Store provider credentials only in a protected server-side secret store or encrypted equivalent. Never put provider passwords/API keys in browser storage, URLs, source control or logs.

### SM-ID-003 — Session expiry and reauthentication
**[RUNTIME: Roundcube]** Invalid credentials retained the login form and showed failure feedback. With a controlled session lifetime override and keep-alive interception, an expired session redirected to login and valid reauthentication restored access.  
**[INFERRED]** Expired or revoked sessions must stop protected operations and require reauthentication. Preserve unsent compose data locally only under an explicit safe policy; do not expose it to an unauthenticated user.

### SM-ID-004 — Session lifecycle
**[INFERRED]** Use secure, HttpOnly, appropriately SameSite cookies over HTTPS; rotate session identifiers after authentication and privilege changes; invalidate sessions on logout and credential revocation. Set production timeout from a documented threat/usability decision.

## Facet 9 — Authorization and Permissions

### SM-AUTHZ-001 — Owner-only access
**[RUNTIME: Roundcube cross-cutting run]** Two separately authenticated synthetic mailbox principals each saw their own Inbox marker and not the other principal's marker. This is a bounded mailbox-isolation result, not an exhaustive authorization audit.  
**[INFERRED]** Every mailbox, draft, template, import, attachment, send job and provider configuration record must be scoped to the authenticated owner. Check ownership server-side on every read, update, delete, download and send action.

### SM-AUTHZ-002 — No client-trusted ownership
**[INFERRED]** Never trust an owner/account identifier supplied by the browser as proof of access. Derive the effective owner from the authenticated session and verify resource ownership.

### SM-AUTHZ-003 — No accidental cross-recipient disclosure
**[INFERRED]** Bulk-job progress and error screens must not expose other recipients' addresses or message content in public links or client-visible identifiers.

## Facet 10 — Security Controls

### SM-SEC-001 — Unauthenticated route protection
**[RUNTIME: Roundcube]** An unauthenticated request to the tested mail route returned the login form and no mailbox content.  
**[INFERRED]** Protect all private pages and API routes, including attachment downloads, import files, templates and bulk-job status.

### SM-SEC-002 — CSRF protection
**[RUNTIME: Roundcube]** A CSRF token field was present in the tested form. Rejection of invalid/missing tokens was not runtime-tested.  
**[INFERRED]** Protect state-changing browser requests with an effective CSRF defence and test both valid and invalid/missing-token cases. Presence of a token field alone is not proof of enforcement.

### SM-SEC-003 — Transport and cookie security
**[RUNTIME: Roundcube]** Secure was false because the isolated capture used HTTP.  
**[INFERRED]** Production access must use HTTPS; production session cookies must be Secure, HttpOnly and appropriately SameSite. Do not copy the test environment's HTTP cookie setting into production.

### SM-SEC-004 — Output encoding and content handling
**[INFERRED]** Escape untrusted sender names, subjects, recipient display names, imported cells and message-derived text in the UI. Sanitize HTML email content under a deliberate policy; do not execute imported or message HTML as application code.

### SM-SEC-005 — Secret and log hygiene
**[INFERRED]** Redact provider secrets, authentication tokens, session cookies and unnecessary message/recipient data from logs, screenshots, test artifacts and issue comments. Restrict access and retention for any raw mailbox evidence.

### SM-SEC-006 — Security verification gaps remain
**[RUNTIME STATUS: PARTIAL]** Invalid-CSRF rejection, XSS, credential-at-rest, live security headers, HTTPS behaviour and broad direct-object authorization were not established by the Roundcube capture.  
**[INFERRED]** These must be tested against Simple Mailer before a security-complete claim. The current reference evidence is not a security sign-off.

## Facet 11 — Background Processing

### SM-BG-001 — Draft autosave timer
**[RUNTIME: Roundcube 1.7.7]** The default 300-second autosave timer produced a save request 300.006 seconds after arming; the saved draft was independently found in Drafts.  
**[INFERRED]** Autosave must be bounded, observable and recoverable. Avoid redundant writes for unchanged drafts; show when content is saved and when a save is pending/failed.

### SM-BG-002 — Keep-alive and refresh are separate
**[RUNTIME: Roundcube]** The authenticated browser generated keep-alive and refresh requests during an idle interval. The capture intercepted them to isolate session expiry.  
**[INFERRED]** Any background mailbox refresh must respect provider limits, session state and user-visible freshness. Do not assume a refresh request proves new mail was retrieved.

### SM-BG-003 — Bulk worker lifecycle
**[INFERRED]** A bulk job must have explicit queued/running/paused/completed/failed/cancelled states. A worker must persist progress between recipients and stop safely when cancellation or a non-retryable error is reached.

### SM-BG-004 — Scheduling
**[INFERRED]** Scheduled jobs must be durable across application restarts. If a lightweight scheduler is sufficient for a single-owner app, use it rather than introducing a distributed queue without evidence of need.

## Facet 12 — Errors and Recovery

### SM-ERR-001 — Validation errors do not destroy user work
**[RUNTIME: Roundcube]** Missing-recipient validation kept the composer open; SMTP failures retained the recipient and subject.  
**[INFERRED]** Validation and recoverable submission errors must preserve the message and allow correction without retyping.

### SM-ERR-002 — Distinguish transient and permanent SMTP responses
**[RUNTIME + CONTRACT]** The Roundcube fault matrix captured MAIL FROM 451/550, RCPT TO 450/550 and DATA 554 outcomes. RFC 5321 distinguishes 4yz transient negative completion from 5yz permanent negative completion.  
**[INFERRED]** Classify provider errors using the provider's documented semantics. Retry transient failures only under a bounded policy; do not automatically retry permanent validation/policy rejections.

### SM-ERR-003 — Ambiguous acceptance is not a normal failure
**[RUNTIME: Roundcube SMTP fault matrix]** A sink stored a message and dropped the connection before final 250. Roundcube showed a generic send error; manual retry accepted a duplicate.  
**[INFERRED]** Keep an unknown-outcome state and reconcile with provider identifiers/events where possible before retrying. Make uncertainty visible to the owner.

### SM-ERR-004 — Bulk partial failure
**[RUNTIME: Smart-Mass-Mailer]** A 451 on the second recipient terminated the process after the first was accepted; the third was not attempted. Restarting from the beginning duplicated the first. Manually moving the start row avoided that duplicate in the tested case but was not durable automatic resume.  
**[INFERRED]** A bulk job must isolate recipient outcomes. Preserve successful earlier recipients, identify the failed and unattempted recipients, and resume only recipients whose state permits a safe retry.

### SM-ERR-005 — Retry bounds and backoff
**[INFERRED]** Apply bounded retries with provider-aware exponential backoff and jitter for retryable errors. Stop on permanent errors, exhausted quota, authentication failure or cancellation. Persist each attempt and do not retry unknown outcomes blindly.

### SM-ERR-006 — Recovery report
**[INFERRED]** After a job stops, show the accepted, rejected, unknown and unattempted recipients, the reason for stopping, whether retry is safe, and the next permitted action.

## Facet 13 — Integrations

### SM-INT-001 — Mailbox protocol/provider boundary
**[RUNTIME: Roundcube + GreenMail]** The reference used IMAP for mailbox state and SMTP for individual submission; local test services allowed independent mailbox verification.  
**[INFERRED]** Encapsulate provider operations behind a small adapter boundary for mailbox listing/read state, draft/sent persistence and outbound submission. Avoid leaking provider-specific behaviour throughout the UI/domain model.

### SM-INT-002 — Provider selection is a dependency
**[CONTRACT/INFERRED]** The actual provider is not yet selected. No numeric quotas, rate limits, API batch caps or scheduling horizon can be finalized.  
**[INFERRED]** Keep a provider-neutral policy interface and require a provider-specific capability/limit profile before enabling bulk send in production.

### SM-INT-003 — Local test sinks
**[RUNTIME: Research environment]** GreenMail and Mailpit/custom SMTP sinks were used with synthetic addresses and isolated networks. Acceptance was independently checked at the local sink.  
**[INFERRED]** Continue using isolated local mail services or provider sandbox facilities for automated tests. Tests must fail closed if an external relay or real recipient route is configured.

### SM-INT-004 — Provider events
**[INFERRED]** Consume delivery/bounce/deferred events only if the selected provider exposes an authenticated, verifiable event interface. Validate event signatures and deduplicate event IDs. Without such an interface, do not invent downstream delivery status.

## Facet 14 — Configuration

### SM-CFG-001 — Effective configuration is authoritative
**[RUNTIME: Roundcube]** The running container's effective IMAP/SMTP endpoints and SQLite setting were inspected; they differed from source defaults because the test harness overrode them.  
**[SOURCE: Roundcube 1.7.7, `config/defaults.inc.php`]** Source defaults included localhost IMAP/SMTP endpoints, Sent/Drafts folders, zero send delay and zero application-level max-recipient cap. These were not the effective test values.  
**[INFERRED]** Distinguish defaults, environment overrides, user preferences and effective runtime configuration. Display or log safe effective values for diagnostics without exposing secrets.

### SM-CFG-002 — Provider policy configuration
**[INFERRED]** Store provider limits, retry rules, allowed batch size, request pacing, message-size ceiling and scheduling horizon in a validated provider profile. Refresh these values from official provider documentation when a provider is selected.

### SM-CFG-003 — Secrets are not ordinary configuration
**[INFERRED]** Keep credentials and API keys in a secret store or protected encrypted configuration. Do not commit them or include them in client bundles.

### SM-CFG-004 — Test and production separation
**[INFERRED]** Use distinct test and production provider configurations. Test configuration must point only to local sinks/sandbox endpoints; make accidental production delivery difficult by default.

## Facet 15 — Performance and Resource Behaviour

### SM-PERF-001 — Bounded measurements
**[RUNTIME: Roundcube]** One 22-message Inbox sample captured navigation timing, resource count, browser heap and container CPU/memory. It is a single bounded sample, not a capacity benchmark.  
**[INFERRED]** Measure representative Inbox, message-open, compose, import and bulk-progress operations under declared data sizes. Record environment, sample count and distribution; do not convert one local timing into a product SLO.

### SM-PERF-002 — Import scalability
**[INFERRED]** Parse recipient files without freezing the interface. For large imports, process incrementally or in a worker and provide progress while preserving deterministic row ordering and validation results.

### SM-PERF-003 — Batch throughput under provider limits
**[INFERRED]** Optimize throughput only within provider limits and the application's recovery guarantees. Correctness, recipient privacy and duplicate safety take priority over parallelism.

### SM-PERF-004 — Mailbox rendering
**[INFERRED]** Load mailbox lists in bounded pages or provider-supported windows; avoid fetching every message body just to render a list. Open full content on demand.

### SM-PERF-005 — Resource limits and observability
**[INFERRED]** Record import duration, send-job throughput, provider latency, memory use and error rates for representative workloads. Define budgets after measurement rather than inventing arbitrary capacity claims.

---

# 5. Required state model

## 5.1 Bulk job

The product must distinguish at least:

- **Draft** — message/recipient preparation is not submitted.
- **Scheduled** — confirmed for a future execution time.
- **Queued** — eligible for processing.
- **Running** — recipients are being processed.
- **Paused** — processing is deliberately suspended.
- **Completed** — all eligible recipients reached a terminal, known result.
- **Completed with issues** — processing ended with a mixture of accepted and failed/unknown outcomes.
- **Failed** — job-level failure prevents further safe processing.
- **Cancelled** — owner cancelled before all eligible recipients were attempted.

## 5.2 Per-recipient attempt

- **Pending** — not yet attempted.
- **In progress** — submission is underway.
- **Accepted** — provider/test sink positively accepted submission.
- **Rejected** — provider explicitly rejected submission.
- **Failed before submission** — known failure before acceptance could occur.
- **Unknown outcome** — acceptance cannot be established because the acknowledgement/connection was lost or the provider result is ambiguous.
- **Deferred/retryable** — provider explicitly indicates a temporary condition and retry is permitted.
- **Delivered** — only when an authoritative provider event supports that state.

A job is not complete merely because the worker process exited. Its recipient ledger must be reconciled.

---

# 6. Core workflow rules

## 6.1 Inbox and reading

1. Authenticate the owner.
2. Load the configured mailbox/folder.
3. Render loading, empty, populated or error state.
4. Open a selected message without losing list context.
5. Mark read only according to the chosen full-open/preview policy and provider semantics.
6. Preserve the provider's message identity and folder state.

## 6.2 Individual compose and send

1. Start a new message or load a template.
2. Enter and commit recipients.
3. Validate recipient syntax and required fields.
4. Preserve the compose form if validation fails.
5. Submit only after explicit Send.
6. Record the provider response and acceptance certainty.
7. Save/refresh the Sent representation when supported.
8. If submission is ambiguous, show unknown outcome and avoid blind retry.

## 6.3 Draft lifecycle

1. Create compose state.
2. Autosave after the configured idle interval or explicit Save.
3. Show saving/saved/failed state.
4. Update the existing draft rather than creating a new duplicate for each save.
5. Restore the last successfully saved version after reload.
6. Warn before discarding unsaved changes.
7. Define deletion semantics (Trash or permanent delete).

## 6.4 Template lifecycle

1. Create a template with a unique name, subject and body.
2. Validate required template fields.
3. Save and list templates.
4. Select a template in individual or bulk composition.
5. Copy subject/body into the active composer.
6. Keep the copied content editable.
7. Do not mutate the stored template when editing the message.
8. Update/delete the stored template only through explicit template-manager actions.
9. Never send solely because a template was selected.

## 6.5 Bulk-send lifecycle

1. Import recipient source.
2. Parse rows and preserve row identity.
3. Normalize for comparison without destroying original display values.
4. Validate each row and identify duplicates.
5. Show valid, invalid, duplicate and excluded counts.
6. Compose or select a subject/body template.
7. Confirm sender/account, recipient privacy strategy, batch policy, pacing and schedule.
8. Snapshot the confirmed job inputs.
9. Create a durable job and recipient ledger.
10. Process batches sequentially by default under the selected provider's current limits.
11. Persist each recipient outcome before moving the cursor.
12. On transient rejection, apply bounded provider-aware retry or pause.
13. On permanent rejection, record and continue/stop according to explicit job policy.
14. On ambiguous acceptance, mark unknown and pause/reconcile; do not blindly resend.
15. On restart, resume from durable recipient state, not the original spreadsheet start row.
16. Show a final outcome summary with accepted, rejected, unknown and unattempted counts.

---

# 7. Explicit exclusions and unresolved decisions

These are intentionally not fabricated as settled product facts:

1. **Provider:** no actual provider selected. Provider-specific numeric quotas, request caps, scheduling horizon, retry guidance, delivery events and authentication method remain unresolved.
2. **Import format:** CSV is a candidate; the owner has not confirmed the required file format.
3. **Template body format:** plain text is sufficient for the minimum template model; whether HTML authoring is required remains a product decision.
4. **Attachments:** ordinary mail references expose attachment controls, but complete attachment upload/download/forwarding behaviour was not captured in the current evidence set. Treat attachment support as a separate scoped decision.
5. **Multiple sender identities:** not established as required for the single-owner product.
6. **Mailbox sync/push:** tested refresh behaviour does not establish provider push/IDLE semantics or a production polling interval.
7. **Human screen-reader conformance:** automated Orca runs did not capture control utterances; manual assistive-technology verification is still required.
8. **Security completeness:** invalid-CSRF rejection, XSS, credential-at-rest, production TLS/security headers and exhaustive object-level authorization are not established by the reference captures.
9. **Performance budgets:** only bounded samples exist; no product SLO or capacity threshold is claimed.
10. **Advanced templates/marketing features:** variables, categories, rich drag-and-drop design, analytics, CRM and campaign automation are excluded.

These decisions do not prevent this baseline rule set from being used as a design/implementation guide. They do prevent claims that the corresponding untested or provider-dependent behaviours have already been verified.

## 8. Rule-set completeness assessment

**Status: Complete as a baseline design rule set for the currently declared Simple Mailer scope; not a claim that every rule has been empirically verified.**

The declared scope has been addressed across all 15 facets. Where the reference evidence is unavailable or insufficient, an explicit inferred product rule has been supplied. Provider-specific and owner-dependent decisions remain identified rather than silently guessed.

This is different from saying the reference captures are complete. The research captures remain bounded and retain their own partial/unknown statuses. The product-facing inferred rules are the deliberate design choices that bridge those gaps.

A rule can be changed only with an explicit reason: new runtime evidence, source evidence, an authoritative provider contract, a changed owner requirement, or a documented engineering decision. Keep the evidence class and revision history when updating it.
