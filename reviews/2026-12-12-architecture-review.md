# Architecture review: Simple Mailer (branch architect/openspec-init, commit b3967fb9)

Reviewed 2026-12-12 against the PM rules, software rules, inference register, the OpenSpec architect definition and GitHub issues 1-9. Review only; no design files or code changed.

## Verdict: not ready for development

The outline is sound, but there are gaps a developer would have to guess at.

## Must fix before development

1. **No login.** No spec, design section or outcome protects the app. Anyone with the URL could send from your domain and read your contacts. (Issue #3 asks for one; the PM rules never mention it.)
2. **Two conflicting plans.** Issues 1-9 say: no database, Brevo stores contacts and history, Brevo campaigns, unsubscribe link, opens and bounces on a history page. The design says: own durable storage, per-recipient submissions, own history. Pick one and close or rewrite the other.
3. **Suppression list has no way in.** Specs cover enforcing and removing, never adding. No unsubscribe link, no manual add, no bounce or complaint intake. Brevo's policy requires an easy unsubscribe link on bulk email: https://www.brevo.com/legal/antispampolicy/ . A per-person link does not work with one shared BCC message.
4. **How sending works is not decided.**
   - Brevo transactional API or campaigns? Brevo describes transactional mail as user-triggered to one recipient: https://help.brevo.com/hc/en-us/articles/7922954371858 . Confirm your bulk use is allowed.
   - BCC: the send endpoint requires a `to` address unless message versions are used (max 99 recipients per version): https://developers.brevo.com/reference/send-transac-email . The design does not say what goes in `to` or how large lists are split.
   - Daily quota (issue #6: 300 a day on free) is absent: no warning, no behaviour for the rest of the list.
   - Brevo idempotency keys last 15 minutes: https://developers.brevo.com/changelog/email-api-now-supports-idempotency . They do not cover later recovery.
5. **No runtime or storage choice.** Database, hosting and how a long batch keeps running after the browser closes are all deferred. These shape the recovery design.
6. **Recipient states disagree.** bulk-execution lists queued, submitting, accepted, failed, not-attempted. Other specs require unknown and delivered. Nothing says a recipient left in `submitting` after a crash becomes unknown. No requirement stops a double click or two resumes sending twice. No way to reconcile an unknown is defined.
7. **Duplicates are contradictory.** PM-SM-009 keeps duplicates if the user declines removal; SM-INF-RECIPIENT-VALIDATION-001 always deduplicates; design section 7 wants unique operation/recipient identity. Does a kept duplicate get one email or two?
8. **Inferences treated as accepted.** Design and outcomes O-003 to O-007 rest on the inference register. I found no owner approval of it, and the software rules README puts it outside research scope. Approve them or have the PM agent adopt them as rules.

## Implementation outcomes and register

- No outcome covers drafts or sent items; individual sending has no acceptance evidence.
- No outcome covers login, domain authentication (PM-SM-011), sender name and address, or preview before send (PM-SM-006).
- The register gives no order, dependencies or per-outcome open decisions.
- The same outcomes are written twice (change file and register) with different wording.
- O-008 says every requirement names its source. The specs name none, so the design fails its own outcome.

## Other gaps

- Message format (plain text or HTML) and attachments are not stated.
- Bulk composition spec has no Reply-To requirement of its own (PM-SM-013).
- No requirement to view, edit or delete groups and contacts, or to add one without CSV.

## Process

- openspec/config.yaml still says `schema: spec-driven` with empty context, so a new change would use the default task workflow and get no project rules.
- The design is on a branch with no pull request; an agent working from main will not see it.
- Skills were generated into `.agents/skills`, and temporary workflow files remain.
- The openspec-architect repo still names the Ontology Manager and uses tasks-registry wording.
- CI validation passed (1 passed, 0 failed, 4/4 artifacts). It checks format only, and `continue-on-error` can hide a failure.

## What is good

The outbound-only boundary matches PM-SM-015; acceptance is kept separate from delivery; ambiguous sends are not blindly retried; the send snapshot is immutable; no exactly-once claim.

## Owner decisions needed

1. Which plan wins: the issues or the design?
2. Database and hosting.
3. Unsubscribe link, and whether BCC mode stays.
4. Kept duplicates: one email or two?
5. Approve the seven inferences?
