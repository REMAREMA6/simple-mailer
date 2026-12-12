# Roundcube Webmail 1.7.7 — autosave runtime capture, run 28

- Workflow: [Actions run 48810493361](https://github.com/REMAREMA6/simple-mailer/actions/runs/48810493361) — successful.
- Artifact: [16537810505](https://github.com/REMAREMA6/simple-mailer/actions/runs/48810493361/artifacts/16537810505)
- Artifact SHA-256: `d730d4c8610b62ba6056719f72ab3aac14f265b92735330795fd863e8ebf0bb7`
- Source: `roundcube/roundcubemail@3b774bc6272db5eeb680a802d83eb75d86a6fbb6`
- Runtime: Roundcube 1.7.7, GreenMail 2.1.15, GitHub Actions, Playwright/Chromium.
- Safety: synthetic mailbox and recipient only; all mail remained in local GreenMail.

## Scenario

1. Open a new compose form.
2. Commit recipient `test1@example.com`.
3. Enter subject `RC-AUTOSAVE-001` and a synthetic body.
4. Leave the compose form open for 315079ms without activating Save Draft.
5. Open Drafts and locate the item.
6. Reopen the item and inspect its fields.
7. Independently query GreenMail's Drafts mailbox over IMAP.

## Result

| Check | Result |
|---|---|
| Draft visible after wait | Yes |
| Recipient restored | `test1@example.com` |
| Subject restored | `RC-AUTOSAVE-001` |
| Body restored | Exact synthetic body |
| Independent IMAP Drafts lookup | Found |
| IMAP flags | `\\Seen` |
| Explicit Save Draft activated in this scenario | No |

**Runtime finding:** In this tested session, Roundcube persisted the populated compose form as a Drafts item after the extended idle interval. The item reopened with recipient, subject and body intact, and the independent IMAP check found it in Drafts.

## Important limits

- Roundcube source declares a default autosave interval of 300 seconds, and this run waited 315079ms. The effective per-user preference was not independently read, so the exact effective interval is not established.
- The request recorder did not capture a matching autosave network request. The persisted UI item, reopened content and independent IMAP mailbox state are the evidence; the internal scheduler/request mechanism is not established.
- This item was not separately tested across browser reload or logout/login.
- GreenMail proves local mailbox persistence only, not external email delivery.

## Capture integrity

The run's artifact contains `observations.json`, screenshots/HTML/control snapshots for the pre-wait and post-wait states, browser video, container inspection, and `mailbox-verification.json`. The Software Rules record is `Reverse Engineering Workspace/software-rules/roundcube-capture.json`, observation `RC-OBS-AUTOSAVE-RUN28`.
