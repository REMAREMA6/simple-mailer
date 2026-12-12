# Roundcube 1.7.7 — extended runtime attempt, Actions run #7

**Target:** Roundcube Webmail 1.7.7  
**Source commit:** `3b774bc6272db5eeb680a802d83eb75d86a6fbb6`  
**Workflow:** [GitHub Actions run #7](https://github.com/REMAREMA6/simple-mailer/actions/runs/48794585960)  
**Artifact:** `roundcube-1.7.7-runtime-capture` (artifact ID 16527028381; SHA-256 `960dbc5e566c8eafc8fd8aaa4f52900248534aaeeb759e9ed5740a86c5d50818`).

## Purpose

Extend the initial successful run with independent draft-reopen checks, saved-response insertion, individual send, and IMAP verification.

## Runtime results

The following scenarios repeated successfully:
- Login and Inbox listing of the synthetic message.
- Open and render the seeded message.
- Compose and save `RC-DRAFT-001`.
- Observe the draft in Drafts.
- Create named response `RC reusable greeting`.

**Additional confirmed result — draft reopen (RC-07):**
- The Drafts row exposed a direct link to compose with its draft UID.
- Following that link reopened the compose form.
- The form restored recipient `recipient@example.test`, subject `RC-DRAFT-001`, and the original body exactly.
- This is a runtime observation supported by the run artifact's `observations.json` and `09-draft-reopened.png/html/controls.json`.

## Harness failure after RC-07

The script then failed when trying to reopen Compose for the saved-response insertion scenario. The locator expected `a.button.compose` or a title containing “Compose”, but the actual observed Roundcube link uses class `compose` and title “Create a new message”. The script therefore timed out before the response-insertion and send scenarios.

This is a browser automation selector error, not a Roundcube failure. The run does **not** establish response insertion, individual send, Sent folder behaviour, or IMAP Seen flags. Those scenarios remain pending.

## Evidence retained

The artifact contains the completed observations through RC-07, browser screenshots/HTML/control snapshots, browser video, and container/environment evidence. It is preserved as a partial runtime execution; it is not a complete run.
