# Handoff to the OpenSpec architect

Date: 2026-12-12
Repo: REMAREMA6/simple-mailer, branch `architect/openspec-init`
Change: `openspec/changes/simple-mailer-system-architecture`
Full review: `reviews/2026-12-12-architecture-review.md`

## Your job

Update the architecture (proposal, specs, design, implementation outcomes and `openspec/outcomes-registry.md`) using what is below. Do not write application code. Stop when the documents are updated and ask the owner to review.

## Owner decisions (apply these)

1. **Login:** we build it ourselves. Email and password only.
2. **Database:** Neon.
3. **No unsubscribe link.** The product is not running campaigns or a newsletter. It is deferred and tracked in issue #11. Issue #7 is closed as not planned.
4. **Duplicate addresses:** show a pop-up with Allow or Reject. If the user allows, the address is emailed twice. If the user rejects, the duplicate is removed.

### What decision 4 changes

- It agrees with PM-SM-009.
- It overrides the always-deduplicate rule in SM-INF-RECIPIENT-VALIDATION-001.
- Design section 7 (unique operation/recipient identity) must still allow two attempts for an allowed duplicate.
- Consider BCC mode: two copies of an address in one message may arrive only once, so the two may need separate sends.

Decisions 1 and 2 are not yet in the PM rules. Record them as owner decisions dated 2026-12-12.

## Fix these gaps

- Add login to the specs, design and outcomes: protect every page and sending route. Suggested safeguards: hashed password, limit on wrong tries, secure session cookie, no public sign-up. Say how the one account is created.
- Use Neon for storage and remove the open question about the database. Hosting is still open.
- The suppression (do not email) list has no way to add an address. Define one.
- Recipient states: make all specs agree, including `unknown` and `delivered`. A recipient left in `submitting` after a crash must become `unknown`.
- A double click or two resumes must not send the same attempt twice.
- Say how an `unknown` outcome gets resolved.
- Add outcomes for login, drafts, sent items, individual sending, domain authentication (PM-SM-011), sender name and address, and preview before send (PM-SM-006).
- Give the outcomes register an order, dependencies and open decisions. Keep one wording for each outcome.
- Cite sources in the specs, as O-008 requires.
- Say whether messages are plain text or HTML, and whether attachments are supported.
- Add a Reply-To requirement to bulk composition (PM-SM-013).
- Add viewing, editing and deleting of groups and contacts, and adding a contact without CSV (confirm scope with the owner).
- Set `openspec/config.yaml` to the `simple-mailer-architecture` schema and add project context.
- Remove temporary workflow files and open a pull request to `main`.

## Suggested but NOT approved (ask the owner)

- Treat the design as the official plan and rewrite the GitHub issues. Issues #1 and #4 say no database, and #1 and #3 use a single app password. Both now conflict with decisions 1 and 2.
- Use Brevo's transactional API, one email per person. BCC in small batches with the owner's address in `to`. Confirm with Brevo that this bulk use is allowed.
- Run long sends on the server, not in the browser.
- At the daily limit, pause and keep the rest waiting until the user presses Continue.
- Add bounced addresses to the do not email list automatically.
- Ask the user before resending an `unknown` recipient.
- Approve the product inference register (the design depends on it).

## Known risk

Brevo's policy asks for an easy unsubscribe link on bulk email: https://www.brevo.com/legal/antispampolicy/ . Do not add one; see issue #11.
