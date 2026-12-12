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

## PM-SM-007 — Every import is saved as a named recipient group

- **Status:** Approved
- **Rule:** Every recipient import must be given a group name and saved as a reusable recipient group. The user must be able to maintain multiple named groups and select one or more groups as the recipient source for a bulk email.
- **Rationale:** The owner described importing recipient lists as persistent groups that can be selected later for bulk emailing.
- **Source:** Direct owner decision, 2026-12-12.
- **Author:** Product Management Agent.
- **Product:** Simple Mailer.

## PM-SM-008 — Users can create combined groups and subsets

- **Status:** Approved
- **Rule:** The user must be able to create a new group by combining existing recipient groups, and create a new subset group by selecting some recipients from an existing group. These new groups must be saved and reusable for bulk emailing. Creating a combined or subset group must not be treated as replacing the source groups.
- **Rationale:** The owner explicitly described combining groups and selecting recipients from an existing group to form a new group, so recipients can be organised flexibly for different bulk sends.
- **Source:** Direct owner decision, 2026-12-12.
- **Author:** Product Management Agent.
- **Product:** Simple Mailer.

## PM-SM-009 — Duplicate removal requires user confirmation

- **Status:** Approved
- **Rule:** When duplicate email addresses are detected during import or recipient review, show a prompt explaining that duplicates were found and ask whether to exclude them. Exclude duplicates only if the user confirms. If the user declines, keep the duplicate entries in the group.
- **Rationale:** The owner explicitly rejected automatic duplicate exclusion and specified a confirmation prompt. The user's choice determines whether duplicate entries remain.
- **Source:** Direct owner decision, 2026-12-12.
- **Author:** Product Management Agent.
- **Product:** Simple Mailer.

## PM-SM-010 — Brevo is the selected email-sending platform

- **Status:** Approved
- **Rule:** Simple Mailer must use Brevo as its email-sending platform for the planned bulk-email workflow. Treat Brevo as the owner's selected provider, not as an open provider recommendation.
- **Rationale:** The owner explicitly selected Brevo as the platform through which Simple Mailer will send mass emails.
- **Source:** Direct owner decision, 2026-12-12.
- **Author:** Product Management Agent.
- **Product:** Simple Mailer.

## PM-SM-011 — Use an owner-created domain with Brevo

- **Status:** Approved
- **Rule:** The owner intends to create a domain and use that domain as the sending identity for emails sent through Brevo. Simple Mailer must support the setup needed to connect and authenticate that domain with Brevo before sending from it. Domain authentication must follow the DNS records and instructions provided by Brevo.
- **Rationale:** The owner described the intended sending setup as creating a domain, connecting it to Brevo, and using that combination to send mass emails.
- **Source:** Direct owner decision and stated plan, 2026-12-12.
- **Author:** Product Management Agent.
- **Product:** Simple Mailer.

## PM-SM-012 — Route recipient replies to the user's existing email address

- **Status:** Approved
- **Rule:** Emails sent through Simple Mailer using the owner's authenticated custom domain must use the user's existing personal email address (for example, Gmail or Yahoo) as the reply destination. Set the message's `Reply-To` header to the address supplied by the user. The custom domain is used as the sending identity; Simple Mailer does not require a separate incoming mailbox on that domain for this reply workflow. Replies are received in the user's existing email inbox.
- **Rationale:** The owner explicitly clarified that the domain is only for sending. Recipients' replies should go to the user's own existing Gmail, Yahoo or other email address, avoiding a separate mailbox setup for the custom domain.
- **Source:** Direct owner decision and clarification, 2026-12-12.
- **Author:** Product Management Agent.
- **Product:** Simple Mailer.


## PM-SM-013 — Collect a reply address for each bulk-email send

- **Status:** Approved
- **Rule:** During bulk-email preparation, ask the user to provide or confirm the email address where replies to that bulk email should be received. Use the supplied address as the message's `Reply-To` destination. This is a per-send workflow input; do not assume that the address used for one bulk send must be reused for every later send.
- **Rationale:** The owner explicitly said that when a user is preparing a bulk email, Simple Mailer should ask which email address can receive replies.
- **Source:** Direct owner decision and clarification, 2026-12-12.
- **Author:** Product Management Agent.
- **Product:** Simple Mailer.

## PM-SM-014 — Let the user choose BCC or individual-recipient delivery

- **Status:** Approved
- **Rule:** During bulk-email preparation, provide a delivery choice between:
  1. **BCC delivery:** Send the bulk message with recipients placed in the blind-copy recipient field so recipients cannot see the other recipients' email addresses.
  2. **Individual delivery:** Send a separate recipient-specific email to each recipient, without exposing the other recipients in the message's recipient fields.
- The user must be able to choose the delivery mode for the bulk send. Do not silently choose one mode on the user's behalf.
- **Rationale:** The owner explicitly requested a BCC option so recipients' addresses are not exposed to one another, and wants the option to choose individual delivery instead.
- **Source:** Direct owner decision and clarification, 2026-12-12.
- **Author:** Product Management Agent.
- **Product:** Simple Mailer.

## Interpretation and boundary

- “Single user” is an explicit product-scope decision, not a temporary assumption.
- “Bulk sending first” does not mean “bulk sending only.”
- Individual sending and reply handling are required supporting workflows.
- CSV is the agreed recipient-import format. Its required column is `email`; `name` is optional. Encoding and file-size limits remain unspecified.
- Every import creates a named, saved recipient group. Groups can be selected for bulk sending, combined into new groups, and used as the source for subset groups. Source groups remain available when a new group is created from them.
- Imported recipients must be previewed and invalid or duplicate addresses flagged before a bulk send. Duplicate exclusion requires an explicit user confirmation; declining leaves duplicates in the group.
- The user has not yet specified how invalid email addresses are resolved or whether they can be retained in a group.
- Do not expand supporting capabilities into unrelated full-webmail, CRM, campaign-marketing or team-product requirements without a separate owner decision.
- Brevo is the selected sending platform. The owner intends to create a domain and authenticate it with Brevo; the exact domain name and domain registrar have not been specified.
- Domain authentication depends on configuring the DNS records Brevo requires. The exact setup steps should be taken from the owner's Brevo account when implementation begins.
- The selection of Brevo for bulk sending does not by itself settle how incoming replies are received or whether a separate mailbox/inbound-email setup is required. Preserve reply handling as a product requirement and resolve its technical setup during integration planning.
- **Owner clarification recorded by PM-SM-012:** For the chosen reply workflow, use the user's existing email address as `Reply-To`. No separate incoming mailbox on the custom sending domain is required. This clarification resolves the earlier open implementation question about whether the custom domain needs its own incoming mailbox; the older note above is retained as historical context and must not override PM-SM-012.
- These approved rules do not by themselves settle detailed workflow behaviour, retention, or implementation design. Those decisions require separate recommendations and owner responses.


## PM-SM-015 — Simple Mailer is outbound-only; replies are handled externally

- **Status:** Approved
- **Rule:** Simple Mailer is an application for sending email, with bulk sending as its primary purpose. It must not provide an in-app inbox, receive incoming email, display recipient replies, or track/manage reply conversations. The user reads and responds to replies in their existing email application (such as Gmail or Yahoo). Simple Mailer's responsibility is to set the `Reply-To` address supplied for the send so recipients' replies are routed to that external mailbox.
- **Rationale:** The owner clarified that Simple Mailer is for sending email, not for managing an inbox or tracking replies. The custom domain is only a sending domain. The owner does not want an additional Gmail/Yahoo integration or another inbox integration.
- **Source:** Direct owner clarification, 2026-12-12.
- **Author:** Product Management Agent.
- **Product:** Simple Mailer.

## Updated interpretation and boundary

- **PM-SM-015 supersedes the inbox and in-app reply-handling portion of PM-SM-003.** PM-SM-003 remains applicable to individual sending, but its references to an in-app inbox and handling replies inside Simple Mailer are no longer current product requirements.
- Replies are routed to the per-send `Reply-To` address and handled in the user's existing email application. Do not build an in-app inbox, inbound-email integration, Gmail/Yahoo connection, or reply-tracking feature.
- This explicit owner clarification supersedes earlier notes in this document that described inbox or in-app reply handling as supporting capabilities. Those historical entries are retained rather than deleted.
