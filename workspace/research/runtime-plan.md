# Runtime capture plan

## Reference

- Repository: https://github.com/nakov/Smart-Mass-Mailer
- Revision: `cd4a6e48eb314732bb20254fd77dd6ecc6c5369f`
- Licence: MIT
- Candidate reason: narrow console bulk sender with spreadsheet recipients, one message per recipient, configurable delay.
- Known limitation: targets .NET Core 2.0 and was last pushed in February 2022.

## Scope to observe

1. Load a synthetic spreadsheet containing two recipients.
2. Compose the configured subject and HTML body.
3. Send one separate SMTP message to each recipient.
4. Observe recipient order and configured inter-message delay.
5. Observe completion output and Mailpit's captured message count.

## Environment and safety

- Run only on a GitHub Actions hosted runner.
- Route SMTP to a Mailpit service container listening on localhost port 25.
- Use reserved `.test` email addresses and synthetic content.
- No provider API key, external SMTP server, or real recipient.
- Pin the reference checkout to the exact revision above.
- Upload raw Mailpit response and command output as workflow evidence.

## Expected limits of this capture

This reference sends one message at a time over SMTP; it does not model an HTTP provider's multi-recipient request limit or provider-native scheduled-send API. Its delay is an application-side pacing mechanism, not a persistent scheduled campaign. Those behaviours must not be conflated.

## Capture status

The happy path and a controlled second-recipient SMTP failure have both been executed in GitHub Actions. The happy-path run is recorded in `../captures/smart-mass-mailer-run-7.md`; the failure run is recorded in `../captures/smart-mass-mailer-failure-run-22.md`. The integrated Software Rules capture contains both executions. The failure scenario proved that the first message can be accepted while a later 451 rejection terminates the process without a final completion line. Retry, manual restart/idempotency, malformed import, DATA-stage failure, and durable resume remain untested.
