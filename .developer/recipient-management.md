# O-004 — Contacts, imports and reusable recipient groups

## CSV contract

- CSV requires exactly one `Email` or `Email Address` header.
- One optional `Name`, `First Name` or `Display Name` column is accepted.
- Quoted commas, escaped quotes and CRLF are supported.
- Maximum file size: 2 MB. Maximum recipient rows: 5,000.
- Common address wrappers (`Name <address@example.com>`, `<address@example.com>`, `mailto:address@example.com`) are normalized.
- Email addresses are trimmed and lowercased before validation/deduplication.
- Invalid email rows and names longer than 120 characters are excluded and reported.
- Duplicate detection is case-insensitive and preserves CSV order. If the user chooses Allow, each duplicate becomes its own group membership occurrence. If Reject, only the first valid occurrence is kept.
- Preview is read-only. Finalization re-parses and validates the CSV on the server, then creates the group, upserts contacts and inserts ordered membership occurrences in one transaction.
- Existing contacts are reused by normalized email; a non-empty existing name is not overwritten by an import.

## Contacts and groups

- Contacts support create, read, search, edit and delete.
- Email uniqueness is enforced by Neon on the generated normalized address.
- Suppression status is displayed on contacts and group occurrences. Contact deletion removes group membership rows but deliberately retains suppression history.
- Groups can be created from selected contact occurrences or derived from existing groups plus selected contacts. Source groups are never changed.
- Duplicate contact IDs in a group are distinct occurrences with stable positions.
- Group membership is stored in Neon, not in browser state or process memory.

## Endpoints

- `GET/POST /api/contacts`
- `GET/PATCH/DELETE /api/contacts/:id`
- `GET /api/groups`, `GET /api/groups/:id`
- `POST /api/groups`, `POST /api/groups/derived`
- `POST /api/groups/import/preview`, `POST /api/groups/import`

All routes require the authenticated owner session.

## Verification

- Unit tests cover CSV parsing, quoting, normalization, invalid rows, duplicates and Allow/Reject policy.
- Neon integration test runs in a rollback-only transaction and verifies contact persistence, duplicate group occurrences, derived-group source preservation, suppression flags and suppression-history retention after contact deletion.
