# Smart-Mass-Mailer runtime capture — run #7

**Result:** passed.
**GitHub Actions:** https://github.com/REMAREMA6/simple-mailer/actions/runs/48790407395
**Artifact:** `smart-mass-mailer-runtime-capture` (artifact ID `16524821804`).
**Reference:** `nakov/Smart-Mass-Mailer` at `cd4a6e48eb314732bb20254fd77dd6ecc6c5369f`.
**Reference licence:** MIT.
**Environment:** GitHub-hosted Ubuntu 26.04 runner; .NET SDK 11.0.100; original project source compiled/run with an MSBuild `TargetFramework=net8.0` override; Mailpit local SMTP sink listening on port 25.
**Safety:** two synthetic `.test` recipients; no real recipient, provider account, or external SMTP delivery.

## Scenario

A synthetic Excel workbook contained two rows with `email` and `name` columns. The reference was configured with one sender, one subject, one HTML template, and a 50ms delay between emails. The SMTP host was the local Mailpit test service.

## Runtime observations

1. The app read both rows and sent two separate SMTP messages.
2. Each message had only its corresponding row's address in the `To` field; recipients were not placed together in one shared To list.
3. Both messages used the same sender and subject.
4. The body snippet contained the name from the corresponding row (`Capture One` or `Capture Two`), showing the template's `[name]` substitution.
5. Console output showed one progress line per recipient, `Done.` after each send, and a final `Done.`.
6. Mailpit reported `total=2`.
7. Mailpit timestamps were `13:17:19.322Z` and `13:17:19.416Z`, approximately 94ms apart with a configured 50ms sleep. The observed difference includes processing/SMTP overhead and is not the exact sleep duration.
8. The console printed `Estimated time: 00:00:00.1500000 hours`. Source inspection indicates the estimate count is one lower than the two rows actually processed, and the output's appended `hours` label is misleading because the value is formatted as a TimeSpan.

## Important capture limitation

The reference declares `netcoreapp2.0`, but the official .NET Core 2.0 container images attempted were unavailable. To run without changing source files, the capture used the current SDK and overrode the target framework to `net8.0`. Restore emitted an EPPlus 4.1.0 compatibility warning. Therefore the application-level control flow was executed, but framework/package behaviour is not a faithful .NET Core 2.0 reproduction. Keep this caveat attached to all observations.

## Not established by this run

- CSV import behaviour (reference uses Excel).
- Blank, malformed, or duplicate contact handling.
- Failure/retry/resume behaviour.
- Provider API recipient limits or HTTP request batching.
- Durable scheduled sending or scheduling after process restart.
- Whether the selected Simple Mailer provider offers a particular send schedule.
