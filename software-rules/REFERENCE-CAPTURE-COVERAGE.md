# Reference Software Rules — 15-facet capture coverage

**Assignment:** capture rules from existing software only. This is a research coverage document, not a Simple Mailer product specification.

The Software Rules model distinguishes runtime rules and source-derived rules. Official protocol/specification/API documentation is recorded separately as declared contracts. A source-derived finding is not a runtime observation. A behaviour absent from one reference is not assumed absent from every reference.

## Research boundary: freeze the six captured reference applications

**Owner decision:** do not add, substitute, or begin capturing any additional reference software. The reference set is frozen at these six applications: Smart-Mass-Mailer, Roundcube 1.7.7, JMAP Webmail 1.7.3, Cypht, Iris, and SnappyMail.

From this decision onward, do not start new runtime sessions, source-code investigations, installations, or test workflows for these or other applications merely to close a gap. Use only evidence already captured in the repository from the six-reference set.

For any behaviour not established by the existing captured runtime or source evidence, use a clearly labelled **inferred rule** as the final fallback. Each inference must:
- identify the capability/facet and the exact gap it addresses;
- state that it is inferred, not observed or source-confirmed;
- explain the reasoning from the existing captured evidence and cite authoritative protocol, standards, or platform documentation where relevant;
- state assumptions, confidence, and limitations;
- avoid claiming that any reference application implements the inferred behaviour.

Do not invent provider selection, product policy, or other owner decisions. If a matter cannot responsibly be inferred, record it as an unresolved owner decision rather than adding software or pretending it is known.

This freeze supersedes every earlier work-queue item or “remaining investigation” note that proposes additional reference runtime/source capture. The six existing references and their already captured evidence remain the complete evidence pool.

## Decision: aggregate research coverage must account for all 14 Simple Mailer capabilities

The combined rules from the selected reference applications are expected to cover the agreed Simple Mailer scope in aggregate. The 14 capabilities are: Inbox; individual compose/send; bulk recipient management/import; bulk composition; named subject/body templates; template reuse in individual and bulk composition; drafts; Sent items; provider submission; invalid/duplicate recipient handling; bulk progress and partial-failure reporting; duplicate-send prevention and retry/recovery; suppression/unsubscribe compliance; and minimal send history/status.

Evidence follows this fallback order: **runtime rules first; source-code rules when runtime cannot establish a behaviour; justified inferred rules only when neither runtime nor source can establish it.** This is not a requirement to capture all three evidence types for every capability or facet. A single adequate runtime rule can cover a behaviour. Complementary references are combined; no single reference is expected to implement all Simple Mailer capabilities.

The research is complete only when a 14-row capability-to-evidence map links each capability to the relevant rule IDs, observations and evidence across the reference set, and identifies any genuinely uncovered behaviour. Distinguish missing reference evidence from product decisions that cannot be inferred (for example, provider selection or the exact production suppression/retry policy). Do not call a capability uncovered simply because one reference does not implement it.

## Reference set currently captured

The six-reference set remains frozen. The current structured inventory contains **65 runtime rules + 61 source-derived rules = 126 rules**, across 15 facets. The 10 JMAP source-derived rules below formalize the already-existing 2026-12-11 source inspection note; no new source inspection, runtime session, test workflow, installation or reference capture was performed.

| Reference | Role in research | Runtime evidence | Source-derived evidence |
|---|---|---|---|
| Smart-Mass-Mailer | Focused spreadsheet-driven sequential bulk sender | Happy path, SMTP partial failure, malformed/blank/duplicate imports, mixed rows, restart/resume scenarios | 2 source rules |
| Roundcube 1.7.7 | Full webmail client: inbox, read, compose, send, drafts, sent, saved responses | Extensive browser + IMAP/SMTP evidence, failure/recovery, auth/session, responsive/accessibility and cross-cutting probes | 15 source rules |
| JMAP Webmail 1.7.3 | Reusable subject/body template manager and picker | Component/browser harness for template create/use/edit-isolation and local persistence; no full JMAP server session | 10 source rules formalized from the existing pinned source inspection note |
| Cypht (pinned source snapshot) | Independent modular webmail implementation with IMAP/SMTP/JMAP/EWS support | Login, invalid credentials, Home, logout confirmation/termination and responsive UI captured | 12 source rules; mailbox workflows are source-only |
| Iris (pinned source snapshot) | Focused desktop batch sender with document import, templates, SMTP and offline message export | 384 upstream tests passed; local SMTP integration + GUI smoke/screenshot captured | 12 source rules |
| SnappyMail (pinned source snapshot) | Independent webmail client and secured RainLoop fork | No runtime execution recorded | 10 source rules |

Cypht source: [repository](https://github.com/cypht-org/cypht), commit `3020c01d54dd27d6ed7518d1579dad18ea6294a2`, LGPL-2.1. Iris source: [repository](https://github.com/MarcoLombardoDev/Iris), commit `fd7ddb3f1ba735887be0a403aaea7df7769ddd58`, AGPL-3.0-or-later. SnappyMail source: [repository](https://github.com/the-djmaze/snappymail), commit `0e1f52677e54c3caed7ca70120a22a8e058808d3`, AGPL-3.0. JMAP source: [repository](https://github.com/root-fr/jmap-webmail), commit `fc7b22a74a50877c984b5e3427fe086a434d0ad0`, with the existing inspection note at [jmap-webmail-templates-source-inspection.md](../Reverse%20Engineering%20Workspace/research/jmap-webmail-templates-source-inspection.md). The JMAP rules are explicitly source-derived; only the linked picker, placeholder and browser-local persistence behaviour has runtime support.

## 14-capability evidence map

This is a research cross-reference to the 14 capability areas named in Issue #10, not a product specification or a decision about implementation. Evidence is aggregated across references. Runtime evidence is preferred; source-derived rules supplement it. No inferred rules have been added because the existing evidence is sufficient to describe the observed behaviours and limitations, while the remaining compliance/policy gaps cannot responsibly be inferred.

| # | Capability area | Existing evidence across the frozen references | Disposition and boundary |
|---:|---|---|---|
| 1 | Inbox and message navigation | Runtime: `RC-RULE-INBOX-001`, `RC-RULE-INBOX-EMPTY-001`, `RC-RULE-MESSAGE-OPEN-001`, `RC-RULE-READ-FLAG-001`, `RC-RULE-INBOX-REFRESH-001`. Source: `RC-SRC-READ-001`, `CYPHT-SRC-IMAP-SEARCH-001`, `CYPHT-SRC-IMAP-HEADERS-001`, `SNAPPY-SRC-MESSAGE-LIST-API-001`. | **Covered, bounded.** Roundcube supplies direct inbox/open/read/refresh runtime evidence. Cypht and SnappyMail add source-level protocol/message-list details; no full runtime mailbox session was captured for those two. |
| 2 | Individual compose and send | Runtime: `RC-RULE-COMPOSE-001`, `RC-RULE-RECIPIENT-CONTROL-001`, `RC-RULE-INDIVIDUAL-SEND-001`, `IRIS-RT-SMTP-SESSION-001`. Source: `RC-SRC-SEND-001`, `RC-SRC-RECIPIENT-001`, `SNAPPY-SRC-SMTP-ENVELOPE-001`, `SNAPPY-SRC-SMTP-TRANSPORT-001`. | **Covered.** Roundcube demonstrates the browser compose/send path; Iris and SnappyMail add SMTP/session/envelope implementation details. These observations do not establish external-provider delivery. |
| 3 | Bulk recipient management and import | Runtime: `SMM-RULE-ADDRESS-PARSER`, `SMM-RULE-IMPORT-FAILFAST-MIXED`, `IRIS-RT-IMPORT-001`, `IRIS-RT-DOCX-001`. Source: `SMM-SRC-001`, `IRIS-SRC-IMPORT-001`, `IRIS-SRC-IMPORT-VALIDATION-001`. | **Covered.** Existing runs establish blank/malformed/duplicate/mixed-row handling and Iris parser formats. Duplicate handling differs by reference; Smart-Mass-Mailer sends duplicate valid rows rather than suppressing them. |
| 4 | Bulk composition | Runtime: `SMM-RULE-001`, `SMM-RULE-002`, `IRIS-RT-BULK-CONTROL-001`, `JMAP-RULE-ITEM8-REUSE`. Source: `IRIS-SRC-MESSAGE-BUILD-001`, `IRIS-SRC-BULK-SESSION-001`, `JMAP-SRC-TEMPLATE-APPLY-001`. | **Partially covered.** Smart-Mass-Mailer and Iris show one-message-per-recipient batch construction; JMAP shows template reuse in a research-owned bulk consumer. No single captured webmail application demonstrates a complete import-to-personalized-bulk-send workflow. |
| 5 | Named subject/body templates | Runtime: `JMAP-RULE-DATA-001`. Source: `JMAP-SRC-TEMPLATE-MODEL-001`, `JMAP-SRC-TEMPLATE-VALIDATION-001`, `IRIS-SRC-TEMPLATE-PROFILE-001`, `RC-SRC-RESP-001`. | **Covered for subject/body template structures.** JMAP and Iris provide named template structures; Roundcube saved responses are body-oriented and are not equivalent to a complete subject/body template. |
| 6 | Template reuse in individual and bulk composition | Runtime: `JMAP-RULE-ITEM8-REUSE`. Source: `JMAP-SRC-TEMPLATE-PICKER-001`, `JMAP-SRC-TEMPLATE-APPLY-001`, `JMAP-SRC-TEMPLATE-PLACEHOLDERS-001`, `IRIS-SRC-TEMPLATE-PROFILE-001`. | **Covered in a bounded component harness.** The same saved template is reused in individual and research-owned bulk consumers without mutating the saved template. This is not evidence of a native JMAP bulk-send feature. |
| 7 | Drafts | Runtime: `RC-RULE-DRAFT-001`, `RC-RULE-DRAFT-REOPEN-001`, `RC-RULE-AUTOSAVE-001`. Source: `RC-SRC-DRAFT-001`, `CYPHT-SRC-DRAFT-RESTORE-001`, `SNAPPY-SRC-DRAFT-APPEND-001`. | **Covered across runtime and source.** Roundcube supplies save/reopen/autosave runtime behaviour; Cypht and SnappyMail describe source-level draft persistence/append paths only. |
| 8 | Sent items | Runtime: `RC-RULE-SENT-LIST-001`. Source: `RC-SRC-SENT-001`, `SNAPPY-SRC-SEND-SENT-COPY-001`. | **Covered, bounded.** Roundcube verifies one sent message in Sent; SnappyMail source describes a sent-copy append path. No broad multi-account or long-term history claim is made. |
| 9 | Provider submission | Runtime: `RC-RULE-INDIVIDUAL-SEND-001`, `SMM-RULE-001`, `IRIS-RT-SMTP-SESSION-001`, `IRIS-RT-SMTP-RECONNECT-001`. Source: `CYPHT-SRC-SMTP-TRANSACTION-001`, `CYPHT-SRC-SMTP-CONNECT-001`, `IRIS-SRC-SMTP-CONNECTION-001`, `SNAPPY-SRC-SMTP-TRANSPORT-001`, `SNAPPY-SRC-SMTP-ENVELOPE-001`. | **Covered for SMTP submission and local acceptance.** No reference run establishes external recipient delivery, provider reputation, or provider-specific rate limits. |
| 10 | Invalid and duplicate recipient handling | Runtime: `RC-RULE-INVALID-RECIPIENT-001`, `RC-RULE-BUSINESS-RECIPIENT-REQUIRED-001`, `SMM-RULE-ADDRESS-PARSER`, `SMM-RULE-006`, `IRIS-RT-IMPORT-001`. Source: `IRIS-SRC-IMPORT-VALIDATION-001`, `SMM-SRC-001`. | **Covered, with deliberate cross-reference differences.** Blank/malformed values, recipient-required validation and duplicate rows are represented. Smart-Mass-Mailer does not deduplicate valid repeated addresses; no universal duplicate policy is inferred. |
| 11 | Bulk progress and partial-failure reporting | Runtime: `SMM-RULE-002`, `SMM-RULE-004`, `IRIS-RT-BULK-CONTROL-001`, `IRIS-RT-GUI-STATE-001`. Source: `IRIS-SRC-GUI-WORKER-001`, `IRIS-SRC-BULK-OUTCOME-001`. | **Covered.** Iris records per-recipient progress/failure and cancellation; Smart-Mass-Mailer reports sequential completion and terminates on a later SMTP error. The presentation is reference-specific. |
| 12 | Duplicate-send prevention and retry/recovery | Runtime: `SMM-RULE-BULK-RECOVERY-RESTART-DUPLICATE`, `SMM-RULE-BULK-RECOVERY-MANUAL-RESUME`, `RC-RULE-SMTP-AMBIGUOUS-ACCEPTANCE-001`, `RC-RULE-SMTP-FAILURE-RECOVERY`, `IRIS-RT-SMTP-RECONNECT-001`. Source: `IRIS-SRC-BULK-SESSION-001`. | **Partially covered; exactly-once behaviour is not established.** Restarting Smart-Mass-Mailer from the original cursor duplicates earlier accepted recipients; manual resume requires an operator-edited cursor. Roundcube demonstrates ambiguous SMTP acceptance and retry risk. No universal idempotency rule is inferred. |
| 13 | Suppression and unsubscribe compliance | No runtime or source rule in the six captures establishes recipient opt-out/suppression enforcement for bulk campaigns. | **Uncovered by the frozen references; unresolved policy boundary.** This is a compliance and owner-policy area. No rule is inferred from unrelated mailbox deletion, folder subscription or authentication behaviour. |
| 14 | Minimal send history and status | Runtime: `RC-RULE-SENT-LIST-001`, `IRIS-RT-GUI-STATE-001`, `IRIS-RT-BULK-CONTROL-001`, `SMM-RULE-002`, `SMM-RULE-004`. Source: `IRIS-SRC-BULK-OUTCOME-001`, `SNAPPY-SRC-SEND-SENT-COPY-001`, `RC-SRC-SENT-001`. | **Partially covered.** References expose Sent-folder presence, GUI Log tab, per-recipient outcomes and console completion/failure. A durable, queryable, recipient-level bulk history across restarts is not established by the reference set. |

**Capability-map conclusion:** 10 areas are covered by direct runtime evidence supplemented where useful by source rules; 3 are partially covered (integrated bulk composition, exactly-once/recovery semantics, and durable recipient-level send history); 1 (suppression/unsubscribe compliance) is not established by the frozen references. No inferred rules were added: the remaining compliance and exactly-once policy decisions cannot be responsibly inferred from these references.

## 15-facet evidence disposition

The index contains at least one runtime or source-derived rule in each facet. Counts below are from the six structured captures after formalizing the existing JMAP source note: 65 runtime rules and 61 source-derived rules.

| Facet | Runtime rules | Source rules | Evidence-backed disposition |
|---|---:|---:|---|
| Interface | 9 | 4 | **Covered.** Inbox/compose/recipient controls, template picker/manager, Cypht responsive Home, Iris GUI and accessibility probes. Screen-reader utterance evidence remains limited and one Cypht 390px Home layout overflow was observed. |
| Behaviour | 15 | 10 | **Covered with boundaries.** Mailbox, compose, draft, response, bulk import/send, template reuse and recovery behaviours are represented. Some template management/import/search details are source-only. |
| Business Rules | 1 | 3 | **Partial.** Recipient-required validation, import validation and template-name constraints are represented; this is not a universal policy catalogue. |
| Data | 1 | 5 | **Partial.** Template record, IMAP headers/flags and message/response structures are represented; no universal multi-account or campaign data model is established. |
| Persistence | 1 | 7 | **Partial.** Roundcube draft/session and JMAP browser-local template persistence have runtime evidence; other draft/sent/config paths are source-only. |
| API | 1 | 2 | **Partial.** Login/list API and source handler registrations are represented; compose/send/draft/folder API coverage is not comprehensive. |
| Messaging | 7 | 5 | **Covered for tested SMTP/IMAP behaviours.** Local SMTP acceptance, failure classes, message construction and protocol adapters are represented; external delivery is not. |
| Identity and Authentication | 5 | 4 | **Covered for bounded login/session flows.** Valid/invalid login, expiry and logout are represented; not every reference has runtime auth evidence. |
| Authorization and Permissions | 1 | 2 | **Partial.** Roundcube two-account Inbox isolation and source authorization checks are represented; broad resource-level authorization is not. |
| Security Controls | 2 | 4 | **Partial.** Cookie/CSRF metadata and source controls are represented; no comprehensive penetration or transport-security audit is claimed. |
| Background Processing | 4 | 3 | **Covered for observed mechanisms.** Autosave, refresh/keepalive, Iris worker/cancellation and scheduled-message source paths are represented; effective scheduler cadence is not established. |
| Errors and Recovery | 14 | 2 | **Covered for tested failure classes.** SMTP/IMAP errors, partial failure, retry/restart and reconnect behaviours are represented; no universal exactly-once guarantee exists. |
| Integrations | 0 | 5 | **Source-only facet evidence.** Protocol adapters and integration paths are documented in source; runtime SMTP/IMAP integrations are recorded under Messaging/Behaviour rather than this facet. |
| Configuration | 2 | 4 | **Partial.** Effective Roundcube settings, Iris configuration and Cypht source config are represented; precedence and invalid/missing settings are not exhaustively exercised. |
| Performance and Resource Behaviour | 2 | 1 | **Partial.** One Roundcube message/resource sample and Iris batch/resource profile exist; they are bounded observations, not capacity targets. |

**Facet-map conclusion:** all 15 facets have an evidence-backed disposition; none is silently treated as fully covered solely because it has a rule. No inferred rules are present. Source-only, partial and unresolved areas are explicitly labelled.

## Declared protocol/platform contracts

The external RFC, W3C and security specifications relevant to these references are indexed separately in [DECLARED-CONTRACTS.md](DECLARED-CONTRACTS.md). They are not evidence that an application implements the contract.

## Governing decision: existing evidence only; inference is the final fallback

The six-reference set is frozen. No further runtime sessions, source inspections, installations, test workflows, or reference applications may be started for this assignment. Earlier work-queue suggestions in this document are historical and are superseded.

For each capability or facet, use this order:

1. **Existing runtime evidence** — use an observation already captured in the repository.
2. **Existing source-derived evidence** — use a source rule already captured when runtime evidence does not establish the behaviour.
3. **Justified inference** — only when neither existing runtime nor existing source evidence establishes the behaviour. Label it as inferred, identify the precise gap, cite the captured evidence and authoritative contracts used in the reasoning, and record assumptions, confidence, and limitations.

A protocol or standards contract can support an inference but must not be presented as proof that a reference application implements it. Do not create an inferred rule to decide an owner-controlled product policy. Record such matters as unresolved owner decisions.

The facet table above is an inventory of existing evidence and limitations, not a queue for further reference investigation. The 14-capability matrix is the place to determine whether the combined evidence and justified inferences adequately account for Simple Mailer's agreed scope.
