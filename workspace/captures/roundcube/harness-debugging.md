# Roundcube follow-up capture harness debugging record

The following failures were in the research automation, not in Roundcube itself. They are retained so future captures do not repeat the same mistakes.

## Run #23 — recursive scenario recorder

- Run: [#23](https://github.com/REMAREMA6/simple-mailer/actions/runs/48802769714)
- Artifact: [16531946129](https://github.com/REMAREMA6/simple-mailer/actions/runs/48802769714/artifacts/16531946129)
- Defect: the RC-11 to RC-16 follow-up scenario body was accidentally nested inside `recordScenario()`. It then called `recordScenario()` recursively rather than recording and returning, so the helper did not have a single responsibility.
- Correction: `recordScenario()` now only appends an observation. Follow-up actions live in a separate `runFollowupScenarios()` function called once after the original RC-01 to RC-10 scenarios.
- Classification: harness implementation error; no Roundcube product failure was established.

## Run #24 — incorrect missing-recipient dialog assertion

- Run: [#24](https://github.com/REMAREMA6/simple-mailer/actions/runs/48803226981)
- Artifact: [16531946129](https://github.com/REMAREMA6/simple-mailer/actions/runs/48802769714/artifacts/16531946129) (run #24 retained the same failure shape; the linked artifact is the inspected dialog screenshot from run #23's retained artifact)
- Observation: Roundcube displayed its expected jQuery UI Attention dialog containing “Please enter at least one recipient.” The initial automation incorrectly treated it like a browser JavaScript dialog. It then dismissed the in-page dialog before checking the body text, so the post-dismissal assertion could not find the message.
- Correction: wait for the actual `.ui-dialog-content` element containing the expected text, capture that text before dismissal, and click the visible OK button. Reuse the same synthetic GreenMail username on relogin.
- Classification: harness selector/assertion-order error; the screenshot itself is evidence that Roundcube blocked sending without a recipient.

## Run #25 — logout blocked by unsaved-compose confirmation

- Run: [#25](https://github.com/REMAREMA6/simple-mailer/actions/runs/48803607590)
- Artifact: [16534115206](https://github.com/REMAREMA6/simple-mailer/actions/runs/48803607590/artifacts/16534115206)
- Observation: after the invalid-recipient check, the test intentionally left the unsent compose form open. Clicking Logout caused Roundcube to display its expected confirmation that the message had unsaved changes and asked whether to discard them. The harness waited for the login form without handling this confirmation.
- Correction: capture the confirmation text and screenshot, select the visible Discard button, then wait for the login form and continue the new-session checks.
- Product finding: Roundcube protects unsent compose content by prompting before discarding it during logout. This is a runtime-observed behavior once the corrected scenario passes.
- Classification: harness omitted a real application state transition; not a product defect.

## Prevention

- Keep scenario execution and observation recording as separate functions.
- Assert against the actual rendered UI mechanism (native browser dialog versus in-page modal).
- Capture the evidence text before dismissing transient UI.
- Use the same exact synthetic credentials for initial login and relogin.
- Inspect failure screenshots/DOM before changing selectors or claiming a product defect.

The corrected capture is [run #25](https://github.com/REMAREMA6/simple-mailer/actions/runs/48803607590); its outcome is pending at the time this record was written.
