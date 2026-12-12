# Item 5 — Cancel the unsaved-compose discard prompt

**Status: complete.**

- Reference: Roundcube Webmail 1.7.7, source commit `3b774bc6272db5eeb680a802d83eb75d86a6fbb6`.
- Runtime workflow: [Roundcube draft lifecycle run #6](https://github.com/REMAREMA6/simple-mailer/actions/runs/48960482481) — passed.
- Evidence: [artifact 16610584709](https://github.com/REMAREMA6/simple-mailer/actions/runs/48960482481/artifacts/16610584709); SHA-256 `cf00e1d52bedef19ceb0eaeae3ef13bc08b57e3d4246477292d47a4a97f6ec27`.
- Screenshot evidence inside the artifact: `dl-10-cancel-prompt.png` and `dl-10-after-cancel.png`.

## Verified results

1. A new compose form was populated with a synthetic recipient, subject and body.
2. Navigating away displayed the unsaved-changes dialog with **Discard** and **Cancel** controls.
3. Selecting **Cancel** closed the dialog and kept the compose form active.
4. The recipient, subject and body remained unchanged in the form. The screenshots show the prompt and the retained compose screen after cancellation.
5. Independent IMAP inspection confirmed that the cancelled compose was not added to Drafts and the previously saved draft remained unchanged.
6. The test then selected Discard only to clean up the unsaved synthetic compose; this cleanup did not alter the existing saved draft.

## Limits

This verifies the Cancel branch for the pinned Roundcube version using one synthetic mailbox. It does not claim behaviour for other webmail clients or every possible dialog dismissal method. No real recipient or external mail delivery was involved.
