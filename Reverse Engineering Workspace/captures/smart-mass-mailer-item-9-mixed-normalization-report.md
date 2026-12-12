# Ordered work queue item 9 — mixed import rows and address normalization

**Status:** Awaiting GitHub Actions execution.

Reference: Smart-Mass-Mailer, MIT, commit `cd4a6e48eb314732bb20254fd77dd6ecc6c5369f`. Runtime: GitHub Actions Ubuntu 24.04, .NET 8 compatibility override for the reference's declared .NET Core 2.0 target, Python 3.12, Mailpit local SMTP sink. Synthetic `.test` recipients only.

Scenarios:
- `mixed-invalid-middle`: valid first row, malformed second row, valid third row. Observe whether the later valid row is processed.
- `leading-trailing-whitespace`: address surrounded by whitespace.
- `mixed-case`: mixed-case local part and domain.
- `display-name`: RFC-style display name plus address.

The report distinguishes input normalization performed by the application from parsing/canonicalization by .NET `MailAddress` and Mailpit. A Mailpit-rendered address alone does not prove the application rewrote the imported cell. Raw workbooks, application logs, captured recipient headers and structured outcomes will be retained as Actions evidence.
