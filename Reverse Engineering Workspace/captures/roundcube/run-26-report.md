# Roundcube Webmail 1.7.7 — expanded runtime capture, run #26

- Workflow: [Roundcube runtime capture run #26](https://github.com/REMAREMA6/simple-mailer/actions/runs/48804147895)
- Source: roundcube/roundcubemail commit `3b774bc6272db5eeb680a802d83eb75d86a6fbb6`
- Licence: GPL-3.0
- Runtime image: `roundcube/roundcubemail:1.7.7-apache`, resolved digest `sha256:78658af19b96e0e82071f83e2de2ca5c398bb2157d342a7869fcd64a18c0515a`
- Test server: GreenMail 2.1.15, resolved digest `sha256:309ba544ea482e5d4265d09921cdab07c8dad2cc4481d715c9b8ff5d3f0a149f`
- Runner: GitHub Actions Ubuntu 24.04
- Browser automation: Playwright 1.57.0 + Chromium; Node.js 22; Python 3.12
- Safety: synthetic mailbox, synthetic messages and local GreenMail only; no external mail delivery.
- Artifact: [16534690468](https://github.com/REMAREMA6/simple-mailer/actions/runs/48804147895/artifacts/16534690468)
- Artifact SHA-256: `b34cccf9d4288250425ac14997d2f1a63744a916f1bbca186f9b60326250f51f`

## Runtime scenarios

All RC-01 through RC-16 scenarios passed and were recorded as observed.

| Scenario | Runtime result |
|---|---|
| RC-01/02 — login and Inbox | Synthetic seeded message appeared in Inbox |
| RC-03 — open/read message | Full message-show view rendered sender, subject and body; independent IMAP verification confirmed the Inbox item had `\\Seen` |
| RC-04/05 — save and list draft | RC-DRAFT-001 appeared in Drafts |
| RC-06 — create saved response | Named response RC reusable greeting created through the UI |
| RC-07 — reopen draft | Recipient, subject and body restored |
| RC-08 — insert saved response | Body inserted; subject remained empty, confirming Roundcube response is body-only |
| RC-09/10 — individual send and Sent | RC-SENT-001 submitted to local GreenMail and appeared in Sent |
| RC-11 — missing recipient | Roundcube blocked submission and displayed “Please enter at least one recipient.” Compose remained open |
| RC-12 — logout with unsaved compose | Roundcube displayed an unsaved-message discard confirmation; selecting Discard allowed logout and new login |
| RC-13 — draft after relogin | RC-DRAFT-001 remained in Drafts after logout/login |
| RC-14 — saved response after relogin | Saved response remained selectable and inserted its body |
| RC-15 — phone viewport | At 390×844, document/body scroll widths both equalled viewport width 390; accessibility snapshot saved |
| RC-16 — tablet viewport | At 768×1024, document/body scroll widths both equalled viewport width 768 |

## Independent IMAP verification

The workflow independently checked GreenMail after the browser run:
- INBOX seed RC-SEED-INBOX-001 found and marked `\\Seen`.
- Draft RC-DRAFT-001 found in Drafts.
- Sent message RC-SENT-001 found in Sent.

This proves the local GreenMail mailbox state and SMTP acceptance boundary only. It does not establish delivery to an external recipient.

## Interpretation

Run #26 closes the missing-recipient validation, logout discard confirmation, draft/response persistence across a new login, and phone/tablet horizontal-overflow observations for this reference. It does not close SMTP outage/recovery, autosave timing, edit/re-save/delete draft cases, full accessibility conformance, or the complete subject+body template gap. Roundcube saved responses remain body-only; JMAP Webmail is the subject+body template reference.
