# Ordered work queue item 10 — bulk recovery, restart, resume and duplicate prevention

<badge>Complete</badge>

**Reference:** Smart-Mass-Mailer, MIT, immutable commit `cd4a6e48eb314732bb20254fd77dd6ecc6c5369f`.
**Workflow:** [GitHub Actions run 48968269541](https://github.com/REMAREMA6/simple-mailer/actions/runs/48968269541) — both matrix jobs passed.
**Evidence:** [restart-from-start artifact 16614600561](https://github.com/REMAREMA6/simple-mailer/actions/runs/48968269541/artifacts/16614600561) · [resume-from-next-row artifact 16614158533](https://github.com/REMAREMA6/simple-mailer/actions/runs/48968269541/artifacts/16614158533).
**Environment:** Ubuntu 24.04, .NET SDK 8.0.x with the existing net8.0 compatibility override, Python 3.12, aiosmtpd 1.4.6 local SMTP sink.
**Safety:** Three synthetic `.test` recipients only. SMTP traffic was confined to 127.0.0.1:25. No external relay or real recipients were configured.

## Test design

A three-row workbook contained, in order, `first@example.test`, `second@example.test`, and `third@example.test`. The deterministic SMTP sink accepted the first message and injected a one-time `451 4.3.0` response to the second recipient's MAIL FROM command. The process was then restarted in two isolated modes. An independent sink ledger recorded accepted messages rather than relying on application console output.

## Results

| Probe | Process / acceptance result | Finding |
|---|---|---|
| Later-recipient continuation | Initial process exited non-zero after first recipient acceptance and second recipient rejection. Third recipient was not attempted. | No automatic continuation after the temporary SMTP rejection. |
| Restart from original row | Restart completed. Accepted counts: first 2, second 1, third 1. | Restart replays the whole workbook from row 2 and duplicates the already accepted first message. |
| Manual resume at failed row | Restart with configured `startRow=3` completed. Accepted counts: first 1, second 1, third 1. | An operator can resume from the failed recipient row without replaying the earlier accepted row. This is a manual cursor edit, not automatic recovery. |

## Interpretation

The reference has no automatic checkpoint, persisted progress ledger, idempotency key, or duplicate-send prevention. A restart from the original start row is unsafe after partial success because it resubmits previously accepted recipients. An operator can avoid that specific duplicate by identifying the failed worksheet row and changing `startRow` before restart, but this requires external knowledge and manual intervention. The tested path does not protect against an incorrect cursor, ambiguous SMTP acceptance, or concurrent restarts.

For Simple Mailer research, the relevant distinction is:
- **Continuation:** absent; an explicit SMTP 451 aborts the current process before later recipients.
- **Restart:** starts at the configured row; the default/original row replays earlier recipients.
- **Resume:** possible only as operator-managed row selection in this reference.
- **Duplicate prevention:** absent automatically; manual row selection avoided a duplicate in this controlled case only.

## Evidence and structured records

- Machine-readable scenario, execution, observations, runtime rules and evidence records are in `Reverse Engineering Workspace/software-rules/capture.json`.
- Runtime records are linked to the two artifacts above. Each artifact retains the workbook, appsettings, process logs, exit codes, independent SMTP ledger and `recovery-result.json`.
- The capture records the two restart modes separately and does not claim automatic durable resume.

## Limitations

- The reference declares .NET Core 2.0; the runtime used the established .NET 8 compatibility override because the retired legacy runtime image was unavailable. EPPlus 4.1.0 compatibility warning remains.
- The injected 451 is an explicit rejection before DATA acceptance. Ambiguous post-DATA acceptance is a separate SMTP failure class and is not inferred from this test.
- The manual resume case proves only the configured `startRow` behaviour for this three-row workbook.
