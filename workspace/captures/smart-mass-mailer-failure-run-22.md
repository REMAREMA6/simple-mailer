# Smart-Mass-Mailer — controlled SMTP partial-failure runtime capture

- Workflow: [Reference runtime capture run](https://github.com/REMAREMA6/simple-mailer/actions/runs/48806689253)
- Reference: `nakov/Smart-Mass-Mailer`
- Immutable source revision: `cd4a6e48eb314732bb20254fd77dd6ecc6c5369f`
- Licence: MIT
- Runner: GitHub Actions Ubuntu 24.04
- Application runtime: .NET SDK 8.0.x with `net8.0` target override (reference declares `netcoreapp2.0`)
- Failure sink: Python 3.12, `aiosmtpd 1.4.6`
- Fixture: two synthetic `.test` recipients; no real addresses or external mail provider.
- Artifact: [controlled SMTP failure evidence, artifact 16534848687](https://github.com/REMAREMA6/simple-mailer/actions/runs/48806689253/artifacts/16534848687)
- Artifact SHA-256: `53f7f262231f21368aab3b5d16807bc75cc5d0af415f6d159c5a4b01610b1880`
- Reproducibility rerun: [run 48807093245](https://github.com/REMAREMA6/simple-mailer/actions/runs/48807093245), [artifact 16534039669](https://github.com/REMAREMA6/simple-mailer/actions/runs/48807093245/artifacts/16534039669), SHA-256 `cc52d193150c7a4cdccc4a923020205db9ace514dd30a68e588cf8a60926c8da`.
- The repeat run used pinned harness dependencies: `aiosmtpd 1.4.6`, `atpublic 9.0.0`, and `openpyxl 3.1.5`; it reproduced the same accepted-first / rejected-second / non-zero-exit result.

## Injected condition

The local SMTP server accepted the first `MAIL FROM` and message transaction. It deliberately returned `451 4.3.0 Synthetic injected failure` for the second `MAIL FROM`.

## Observed result

1. `capture-one@example.test` was accepted; the application printed `Done.`.
2. The application attempted `capture-two@example.test`.
3. The second SMTP operation raised an unhandled `System.Net.Mail.SmtpException` with the injected 451 response.
4. The process exited non-zero.
5. The sink recorded exactly one accepted message and one rejected attempt.
6. The application printed no final completion line.

## Supported finding

For this pinned source and this controlled failure point, sending is synchronous and sequential. A later SMTP rejection terminates the process; earlier accepted messages remain accepted, no automatic retry/continuation occurs, and the application does not produce a final completion summary.

## Limits

- Only a rejection at the second `MAIL FROM` stage was exercised.
- DATA-stage rejection, connection loss/timeouts, later-recipient continuation, manual restart, duplicate prevention/idempotency, and durable resume were not tested.
- This runtime used the documented `net8.0` compatibility override, not the original .NET Core 2.0 runtime.
- This SMTP-only reference does not establish provider HTTP request limits or durable scheduling.
