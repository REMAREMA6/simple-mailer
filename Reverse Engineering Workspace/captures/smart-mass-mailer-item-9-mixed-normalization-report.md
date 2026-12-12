# Ordered work queue item 9 — mixed import rows and address normalization

<badge>Complete</badge>

**Reference:** Smart-Mass-Mailer, MIT, immutable commit `cd4a6e48eb314732bb20254fd77dd6ecc6c5369f`.
**Workflow:** [GitHub Actions run 48966278351](https://github.com/REMAREMA6/simple-mailer/actions/runs/48966278351).
**Environment:** Ubuntu 24.04, .NET SDK 8.0.x with `net8.0` target override, Python 3.12, Mailpit pinned image digest `sha256:e8e223dffcee725fc0e54371980e4c640a8994bcc38426a381f71988ef0749ec`.
**Safety:** synthetic `.test` addresses only; Mailpit local SMTP sink; no real provider or external delivery.

## Results

| Scenario | Process | Accepted | Observed result |
|---|---:|---:|---|
| Mixed valid / malformed / valid rows | non-zero | 1 | First row accepted; second row `not-an-email` raised `System.FormatException`; third row was never attempted. |
| Leading/trailing whitespace | 0 | 1 | Input `  spaced@example.test  ` was accepted; Mailpit parsed the recipient as `spaced@example.test`. |
| Mixed case | 0 | 1 | `Mixed.Case@Example.Test` was accepted and preserved with that exact casing in the captured recipient header. |
| Display name | 0 | 1 | `Display Person <display@example.test>` was accepted and parsed as display name `Display Person`, address `display@example.test`. |

## Interpretation

The mixed-row result confirms fail-fast processing: the reference sends a valid earlier row, then terminates on a malformed later row. It does not skip the invalid row, continue to later valid recipients, or provide a row-level recovery report. This is consistent with the earlier isolated blank/malformed/duplicate tests.

The address tests show that the reference passes imported cell strings into `.NET System.Net.Mail.MailAddressCollection` parsing. Surrounding whitespace is accepted and absent from the emitted address; mixed-case spelling is preserved; display-name syntax is parsed into a name and address. These are parser/runtime behaviours, not evidence of a separate application-level normalization pass. No lowercasing of the local part or de-duplication is demonstrated.

## Evidence artifacts

- [Mixed invalid row, artifact 16613481872](https://github.com/REMAREMA6/simple-mailer/actions/runs/48966278351/artifacts/16613481872), SHA-256 `fd9eadd5deba501e4401ace07b2dfa3259d71344171492fdf09b698a237264e6`.
- [Whitespace, artifact 16613312131](https://github.com/REMAREMA6/simple-mailer/actions/runs/48966278351/artifacts/16613312131), SHA-256 `94c8a562deaeadaf6f87a9493ff099aa07ee44e0f6b4456930f8326d13599060`.
- [Mixed case, artifact 16613640803](https://github.com/REMAREMA6/simple-mailer/actions/runs/48966278351/artifacts/16613640803), SHA-256 `798cc54c1ea2612c0e6d494f5d57f6a1d391ad395c3675b62c469ec31fdb0c63`.
- [Display name, artifact 16612943331](https://github.com/REMAREMA6/simple-mailer/actions/runs/48966278351/artifacts/16612943331), SHA-256 `43a9a083cdbf0db71ef3af0981cd40947958c110546711ebda0622748256d412`.

## Limitations

- The reference declares .NET Core 2.0, but the runtime used the documented `.NET 8` compatibility override because the original runtime image was unavailable. EPPlus 4.1.0 emitted a compatibility warning.
- Only one malformed-row position (middle) was tested; other malformed positions and blank rows are covered only by the prior isolated captures.
- The test records Mailpit's parsed recipient headers. It does not establish how every mail server canonicalizes addresses or how internationalized addresses behave.
- No CSV import behaviour is established; this reference uses Excel.
