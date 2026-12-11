# Smart-Mass-Mailer — recipient import edge-case runtime capture

- Reference: `nakov/Smart-Mass-Mailer`
- Immutable source revision: `cd4a6e48eb314732bb20254fd77dd6ecc6c5369f` (MIT)
- Workflow: [Reference runtime run 48809486489](https://github.com/REMAREMA6/simple-mailer/actions/runs/48809486489)
- Runner: Ubuntu 24.04; .NET SDK 8.0.x with `net8.0` target override; Python 3.12.
- SMTP sink: Mailpit, pinned image digest `sha256:e8e223dffcee725fc0e54371980e4c640a8994bcc38426a381f71988ef0749ec`.
- Safety: separate generated workbooks and local Mailpit service for each matrix case; synthetic `.test` addresses only.

## Results

| Case | Process exit | Mailpit accepted | Observed outcome |
|---|---:|---:|---|
| Blank email cell | 134 | 0 | Unhandled `ArgumentNullException`; row is not skipped and the run terminates before SMTP. |
| Malformed email `not-an-email` | 134 | 0 | Unhandled `FormatException`; row is not skipped and the run terminates before SMTP. |
| Same valid address in two rows | 0 | 2 | Two separate messages are accepted for the same address; no deduplication occurs. |

## Interpretation

The reference does not provide row-level validation or recovery for blank/malformed recipient addresses. A single such row aborts the sequential process rather than being skipped or reported as a recoverable row error. Exact duplicate addresses are treated as independent rows and each generates a message.

This matters for the target application's bulk-import rules: validation should be explicit before sending begins, and duplicate handling should be an intentional, documented policy rather than an accidental side effect.

## Evidence artifacts

- Blank email: [artifact 16536935162](https://github.com/REMAREMA6/simple-mailer/actions/runs/48809486489/artifacts/16536935162), SHA-256 `7eb4579c68f6714af4385ecd4d5e9399e57a5981fba8bbd81a8d6abc8a0a3dd8`.
- Malformed email: [artifact 16536920140](https://github.com/REMAREMA6/simple-mailer/actions/runs/48809486489/artifacts/16536920140), SHA-256 `8882ee3467f20b6b81b872be523eb592e49a4f8600fb0d9d9ddaab38d3b7d631`.
- Duplicate address: [artifact 16536065858](https://github.com/REMAREMA6/simple-mailer/actions/runs/48809486489/artifacts/16536065858), SHA-256 `42e33f5efbe60d7cd7a54b16c8b36497c8f96b7669d883bc1bd4df61b0f20fa8`.

## Limits

- The three cases were isolated; mixed valid/invalid row ordering and whether later valid rows are processed after an invalid row were not tested.
- Address normalization (case, whitespace, display-name variants) was not tested.
- Exit behaviour is from the documented .NET 8 compatibility run, not the project's declared .NET Core 2.0 runtime.
