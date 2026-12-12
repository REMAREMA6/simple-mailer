# Item 4 — Draft autosave, edit/re-save, deletion and reload persistence

**Status: complete.**

- Reference: Roundcube Webmail 1.7.7, source commit `3b774bc6272db5eeb680a802d83eb75d86a6fbb6`.
- Environment: GitHub Actions Ubuntu 24.04, Playwright 1.57.0 / Chromium, GreenMail 2.1.15; synthetic mailbox accounts only.
- Runtime workflow: [run #6](https://github.com/REMAREMA6/simple-mailer/actions/runs/48960482481) — passed.
- Evidence: [artifact 16610584709](https://github.com/REMAREMA6/simple-mailer/actions/runs/48960482481/artifacts/16610584709); SHA-256 `cf00e1d52bedef19ceb0eaeae3ef13bc08b57e3d4246477292d47a4a97f6ec27`.
- Committed observations: `Reverse Engineering Workspace/captures/roundcube/draft-lifecycle-evidence/run-6/draft-lifecycle-observations.json` and independent final mailbox snapshots in the same directory.

## Verified results

1. **Default autosave timing:** the settings UI showed 300 seconds and `rcmail.env.draft_autosave` was 300. A browser timer hook recorded the timer being armed; the framed draft-save POST occurred 300.006 seconds later, without navigation or activating Save Draft. The response was HTTP 200 and assigned draft UID 1. Independent IMAP confirmed the message in Drafts.
2. **Controlled timer calibration:** a separate test instance used a 20-second config override. Its framed save POST occurred 20.007 seconds after timer arming. This was a test-only acceleration, not the default setting.
3. **Unchanged draft:** manual Save on an unchanged saved form generated no draft POST; no autosave POST occurred over two additional intervals; the same single IMAP UID remained.
4. **Edit and autosave re-save:** editing the body caused a save after 14.41 seconds. The original Drafts UID was replaced, not duplicated; the new item contained the edited body.
5. **Manual re-save:** editing the subject and activating Save Draft produced a save in about 0.041 seconds. The previous UID was replaced and exactly one current draft remained.
6. **Browser reload and reopen:** reloading the compose page restored the saved recipient, subject and body. Reloading the Drafts list and reopening the row restored the same values. A later unsaved body edit did not survive reload; the browser's `beforeunload` warning was observed.
7. **Deletion:** the visible Delete control removed the message from Drafts. After reloading the list, no draft row remained. Independent IMAP found the message in Trash.

## Interpretation and limits

- The default timer is runtime-measured, not inferred only from a source default.
- The 20-second configuration override was used solely to make the edit/re-save scenarios efficient; the default 300-second instance was tested separately.
- Deleting a draft moves it to Trash. Permanent expunge was not tested.
- The test used a pinned Roundcube version and disposable local GreenMail; no real mailbox, provider credentials or external recipient was used.
- The full raw evidence, screenshots, rendered HTML, browser videos, request events, container logs and IMAP snapshots are retained in the Actions artifact and run-specific repository evidence directory.
