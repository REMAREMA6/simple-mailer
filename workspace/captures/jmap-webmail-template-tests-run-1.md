# JMAP Webmail template utility test — GitHub Actions run #1

- Workflow: [JMAP Webmail template reference verification](https://github.com/REMAREMA6/simple-mailer/actions/runs/48802966339)
- Reference: `root-fr/jmap-webmail`
- Pinned revision: `fc7b22a74a50877c984b5e3427fe086a434d0ad0`
- Release: 1.7.3
- Licence: MIT
- Runner: GitHub Actions, Ubuntu 24.04
- Node.js: 22.23.5
- Vitest: 4.1.11 (resolved from the pinned lockfile)
- Install: `npm ci`
- Test command: `npx vitest run lib/__tests__/template-utils.test.ts`
- Result: **48 tests passed; 1 test file passed.**
- Artifact: [JMAP template reference evidence](https://github.com/REMAREMA6/simple-mailer/actions/runs/48802966339/artifacts/16532520063)
- Artifact SHA-256: `0cd23d75dc61d218cee64228c03b9c25926077c569a5970f9b381ef9304d0f90`

The test suite exercises placeholder extraction and substitution, unresolved-placeholder handling, sanitization, template-name validation, auto-filled placeholders, template filtering, and JSON import/export validation.

**Evidence boundary:** these are source-level unit tests executed in the pinned project. They do not demonstrate the full browser UI, browser localStorage persistence across reloads, authenticated JMAP server interaction, or sending. Those remain separate runtime scenarios.
