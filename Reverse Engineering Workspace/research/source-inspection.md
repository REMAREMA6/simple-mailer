# Smart-Mass-Mailer source inspection

**Evidence class:** This file contains source-derived findings only. Runtime observations are recorded separately in `Reverse Engineering Workspace/software-rules/capture.json` and the linked capture reports.
**Target:** `nakov/Smart-Mass-Mailer`
**Revision:** `cd4a6e48eb314732bb20254fd77dd6ecc6c5369f`
**Files inspected:** `Smart-Mass-Mailer.csproj`, `SmartMassMailer.cs`, `appsettings-sample.json`.

## Relevant behaviour visible in source

1. **Contact input**
   - Reads an Excel workbook configured by `recipientsExcelFile`.
   - Uses the first worksheet.
   - Reads column names from row 1 and looks up `email` and `name` columns case-insensitively.
   - Starts processing at row 2 when configured `startRow` is below 2.
   - No explicit import preview, malformed-row collection, blank-row skip, or duplicate removal is visible in the inspected flow. Runtime confirmation: run 48809486489 observed blank and malformed email cells aborting with unhandled exceptions before SMTP acceptance; an exact duplicate address in two rows was sent twice.

2. **Message composition**
   - Uses one configured sender name/address and subject.
   - Reads one HTML template from disk.
   - Replaces `[name]` with the current row's name.
   - Builds a separate `MailMessage` for each recipient.

3. **Delivery**
   - Uses `System.Net.Mail.SmtpClient` with configured SMTP host and credentials.
   - Adds exactly the current row's email to the message's `To` collection.
   - Calls synchronous `SmtpClient.Send` before moving to the next row.
   - This one-recipient-per-message design does not expose the full recipient list to other recipients through a shared To/Cc list.

4. **Pacing**
   - Reads `delayBetweenEmailsMilliseconds`.
   - Calls `Thread.Sleep` after each send, including after the final recipient.
   - This is sequential per-message pacing, not batch-based pacing or a scheduled job.

5. **Progress and errors**
   - Prints a per-recipient progress line before sending and `Done.` after the synchronous send returns.
   - Prints a final `Done.` only after the loop finishes.
   - No explicit try/catch, retry policy, partial-success summary, durable checkpoint, or resume mechanism is visible in the inspected method.
   - Runtime confirmation: a controlled second-recipient SMTP 451 rejection terminated the process after the first message had been accepted; see `Reverse Engineering Workspace/captures/smart-mass-mailer-failure-run-22.md` and runs 48806689253/48807093245.

## Source-level issues to verify

- The estimated remaining count is calculated as `endRow - startRow`, while the loop processes both `startRow` and `endRow`. This appears to undercount by one when the start row is valid.
- The estimated duration multiplies this count by delay + 100ms; this is an estimate, not measured delivery latency.
- The configured sleep runs after the last email too, adding delay after all useful work is complete.
- Blank/malformed email values and duplicate addresses are not visibly normalized or filtered in the inspected path. Runtime probes confirmed an unhandled `ArgumentNullException` for a blank email, an unhandled `FormatException` for `not-an-email`, and two separate sends for two identical addresses; see `Reverse Engineering Workspace/captures/smart-mass-mailer-import-edge-cases-run-33.md`.

## Explicit limits

This code does not show:
- Provider HTTP API batching or per-request recipient limits.
- Provider-native scheduled delivery.
- Persistent scheduling across process restarts.
- Per-batch retry/checkpoint state.
- Robust partial-failure reporting.

These omissions are not necessarily defects in the reference's own intended scope; they simply mean it cannot establish those behaviours for Simple Mailer.

## Runtime correlation and compatibility boundary

- Happy path: [Actions run 48790407395](https://github.com/REMAREMA6/simple-mailer/actions/runs/48790407395), local Mailpit evidence and `Reverse Engineering Workspace/captures/smart-mass-mailer-run-7.md`.
- Controlled second-recipient SMTP 451 failure: [run 48806689253](https://github.com/REMAREMA6/simple-mailer/actions/runs/48806689253), reproduced with pinned harness dependencies in [run 48807093245](https://github.com/REMAREMA6/simple-mailer/actions/runs/48807093245); see `Reverse Engineering Workspace/captures/smart-mass-mailer-failure-run-22.md`.
- Blank, malformed and duplicate recipient rows: [run 48809486489](https://github.com/REMAREMA6/simple-mailer/actions/runs/48809486489); see `Reverse Engineering Workspace/captures/smart-mass-mailer-import-edge-cases-run-33.md`.
- Every execution used a `net8.0` target override because the pinned project declares `netcoreapp2.0`. The reference source was not modified. This is a compatibility caveat, not a native .NET Core 2.0 runtime reproduction.
