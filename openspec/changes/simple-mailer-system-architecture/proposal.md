# Proposal

## Why

Simple Mailer has an approved product boundary and a completed 14-capability evidence map, but it lacks a coherent system architecture that turns those decisions into durable system contracts. The architecture must establish safe outbound sending, recipient management, provider integration, recoverable batch execution and operational visibility without expanding the product into webmail or campaign automation.

## What Changes

- Establish the architecture and boundaries for a single-user, outbound-only email application.
- Define system contracts for all 14 approved capabilities, keeping observed evidence, product requirements and accepted inferences distinct.
- Establish durable recipient/group, template, send-operation, per-recipient outcome, suppression and provider-reference concepts.
- Define Brevo as the selected outbound provider and preserve per-send Reply-To.
- Define privacy-safe individual delivery and user-selected BCC delivery.
- Define safe partial-batch recovery and suppression enforcement.
- Create an architecture outcome register using **Implementation Outcomes** terminology. This register states architectural outcomes, not developer task checklists.
- Exclude inbox, inbound processing, in-app reply viewing, reply tracking, CRM, campaign automation and analytics expansion.

## Capabilities

### New Capabilities

- `inbox`: Explicitly excluded product boundary; no inbox capability will be implemented.
- `individual-composition`: Compose and submit one message.
- `recipient-management`: Import, validate, organize and reuse recipient groups.
- `bulk-composition`: Prepare one shared composition for a selected recipient set.
- `email-templates`: Create and maintain named reusable subject/body templates.
- `template-reuse`: Apply templates to individual and bulk composition without mutating saved templates.
- `drafts`: Save and restore unfinished compositions.
- `sent-items`: Preserve provider-accepted individual sent copies where supported by the selected architecture.
- `provider-submission`: Submit outbound messages through Brevo and distinguish acceptance from delivery.
- `recipient-validation`: Validate and report invalid/duplicate recipients before sending.
- `bulk-execution`: Track per-recipient progress, partial outcomes and cancellation.
- `send-recovery`: Resume safely without blindly resubmitting ambiguous attempts.
- `suppression`: Enforce a persistent address-level suppression set before every send.
- `send-history`: Persist compact operation and recipient outcome history.

### Modified Capabilities

None. The OpenSpec capability directory is currently empty.

## Impact

Architecture and planning records under `openspec/` only. Existing product-management rules, frozen reference evidence, inference records and research artifacts remain authoritative and unchanged. No application code, provider credentials, live sending configuration or production data is changed.
