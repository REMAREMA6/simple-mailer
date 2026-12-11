# Roundcube 1.7.7 — extended runtime attempt, Actions run #10

**Target:** Roundcube Webmail 1.7.7  
**Source commit:** 3b774bc6272db5eeb680a802d83eb75d86a6fbb6  
**Workflow:** [GitHub Actions run #10](https://github.com/REMAREMA6/simple-mailer/actions/runs/48795443769)  
**Artifact:** roundcube-1.7.7-runtime-capture (artifact ID 16526893086; SHA-256 0e777b22b415b4b73ae236425e806bbca54015c900af71ca1532b59fe1d8e56f).

## Confirmed runtime observations

The run repeated the previously observed login, Inbox, open-message, compose, draft-save/list, and saved-response creation workflows. It also confirmed:

### RC-07 — draft reopen restores fields

Following the Drafts row's compose link reopened the draft with:
- Recipient: recipient@example.test
- Subject: RC-DRAFT-001
- Body: Synthetic draft body created by the Roundcube runtime capture.

This is directly observed from the reopened compose form and its captured HTML/screenshot.

### RC-08 — saved response persists and inserts into a new compose

- The harness navigated away from the response editor, opened a fresh compose session, and selected the saved response from the toolbar's Insert a response menu.
- The body editor then contained the saved synthetic response text.
- Roundcube displayed the toast “Response inserted successfully.”
- The compose subject remained empty, consistent with a body-only response snippet rather than a complete subject/body template.

**Evidence:** 10-responses-menu, 11-response-inserted screenshots/HTML/control inventories and RC-08 in observations.json.

## Individual send attempt — not successful

The harness filled the To control and clicked Send, but Roundcube displayed the validation dialog “Please enter at least one recipient.” The compose screen remained open and the Sent folder was empty. Therefore:
- No successful individual send is claimed from this run.
- No Sent-folder persistence is established.
- The attempt does establish a runtime validation response for a recipient that the UI had not accepted as a valid committed recipient token.

The automation had filled the tokenized recipient control without explicitly committing it. The script has been corrected to press Enter after entering the address, use the mailbox identity's observed domain, and require the compose form to close before recording send success. The independent IMAP verification step will then require the sent copy to exist in the Sent folder.

## Harness corrections

- Corrected the Compose link selector using the observed Roundcube class.
- Corrected the Responses selector to target the toolbar popup (data-popup=responses-menu), not the separate Edit responses settings link.
- Recipient token commitment and send-success assertion are being corrected following the observed validation dialog.
- The failed send attempt is recorded as a validation observation, not a successful send.

## Remaining gaps

- Independent IMAP Seen flag transition.
- Successful SMTP send and Sent folder copy.
- Controlled SMTP/IMAP failure and recovery.
- Invalid-recipient and empty-recipient cases beyond the observed uncommitted token.
- Responsive/mobile UI, keyboard/accessibility, effective config, database persistence, security and performance facets.
- Full subject+body template remains unsupported by Roundcube's built-in saved responses; separate template reference required.
