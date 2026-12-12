# Simple Mailer — Product Management Rules

**Record type:** Product Management rule collection (additive; separate from reference captures)  
**Product:** Simple Mailer  
**Author:** Product Management Agent  
**Owner decision:** Explicitly stated by the product owner in the product-design conversation  
**Status:** Approved  
**Created:** 2026-12-12

These rules describe Simple Mailer's intended product behaviour and scope. They are not observations of any reference application. Existing reference captures, rules, evidence, inventories and inference records remain unchanged.

## PM-SM-001 — Single-user product scope

- **Status:** Approved
- **Rule:** Design Simple Mailer for one user operating the application. Do not introduce multi-user accounts, roles, team collaboration, per-user data separation or related multi-user complexity unless the owner explicitly changes this decision.
- **Rationale:** The owner has explicitly chosen a single-user product to keep the scope simple and finish faster.
- **Source:** Direct owner decision, 2026-12-12.
- **Author:** Product Management Agent.
- **Product:** Simple Mailer.

## PM-SM-002 — Bulk email sending is the primary product purpose

- **Status:** Approved
- **Rule:** The central purpose of Simple Mailer is to let its single user send bulk email. Product decisions and prioritisation must keep the bulk-send workflow as the primary capability.
- **Rationale:** The owner explicitly identified bulk email sending as the main capability and confirmed the earlier recommendation only with the single-user constraint.
- **Source:** Direct owner decision, 2026-12-12.
- **Author:** Product Management Agent.
- **Product:** Simple Mailer.

## PM-SM-003 — Supporting email capabilities complete the user's workflow

- **Status:** Approved
- **Rule:** Supporting capabilities must make the bulk-email workflow a useful, complete email experience. The product must also support ordinary one-to-one email sending and handling replies to sent messages. Inbox, drafts, sent items and related email functions are supporting capabilities, not a change in the product's primary purpose.
- **Rationale:** Sending bulk email does not remove the user's need to send an individual message or read and respond when recipients reply. The owner explicitly explained that these capabilities exist to provide a good end-to-end experience.
- **Source:** Direct owner decision, 2026-12-12.
- **Author:** Product Management Agent.
- **Product:** Simple Mailer.

## PM-SM-004 — CSV is the bulk-recipient import format

- **Status:** Approved
- **Rule:** Simple Mailer must support importing bulk recipient lists from CSV files.
- **Rationale:** CSV was recommended as the simple starting format for bulk-recipient import, and the owner explicitly accepted that recommendation.
- **Source:** Direct owner decision accepting the CSV recommendation, 2026-12-12.
- **Author:** Product Management Agent.
- **Product:** Simple Mailer.

## PM-SM-005 — CSV recipient column structure

- **Status:** Approved
- **Rule:** An imported recipient CSV must contain an `email` column. A `name` column is optional.
- **Rationale:** The owner accepted the recommendation to keep the import structure minimal: require an email address and allow a name when available.
- **Source:** Direct owner decision accepting the recommendation, 2026-12-12.
- **Author:** Product Management Agent.
- **Product:** Simple Mailer.

## PM-SM-006 — Preview and flag recipient issues before bulk sending

- **Status:** Approved
- **Rule:** After CSV import, show the recipient list in a preview before sending. Identify invalid and duplicate email addresses in that preview so the user can review recipient issues before initiating the bulk send.
- **Rationale:** The owner accepted the recommendation to preview imported recipients and flag invalid or duplicate addresses before sending.
- **Source:** Direct owner decision accepting the recommendation, 2026-12-12.
- **Author:** Product Management Agent.
- **Product:** Simple Mailer.

## Interpretation and boundary

- “Single user” is an explicit product-scope decision, not a temporary assumption.
- “Bulk sending first” does not mean “bulk sending only.”
- Individual sending and reply handling are required supporting workflows.
- CSV is the agreed recipient-import format. Its required column is `email`; `name` is optional. Encoding and file-size limits remain unspecified.
- Imported recipients must be previewed and invalid or duplicate addresses flagged before a bulk send. Exact validation rules and how the user resolves flagged rows remain unspecified.
- Do not expand supporting capabilities into unrelated full-webmail, CRM, campaign-marketing or team-product requirements without a separate owner decision.
- These approved rules do not by themselves settle detailed workflow behaviour, provider choice, retention, or implementation design. Those decisions require separate recommendations and owner responses.
