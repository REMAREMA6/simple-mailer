# JMAP Webmail template utility test — GitHub Actions run #6

- Workflow: [JMAP Webmail template reference verification](https://github.com/REMAREMA6/simple-mailer/actions/runs/48802966339)
- Reference: `root-fr/jmap-webmail`
- Pinned revision: `fc7b22a74a50877c984b5e3427fe086a434d0ad0`
- Release: 1.7.3
- Licence: MIT
- Runner: GitHub Actions, Ubuntu 24.04
- Node.js: 22.23.5
- Vitest: 4.1.11 (resolved from the pinned lockfile)
- Install: `npm ci`
- Test command: `npx vitest run lib/__tests__/template-utils.test.ts workspace-template-ui.test.tsx`
- Result: **51 tests passed; 2 test files passed.**
- Artifact: [JMAP template reference evidence](https://github.com/REMAREMA6/simple-mailer/actions/runs/48802966339/artifacts/16531986902)
- Artifact SHA-256: `ef33e0bca16cc92073a5885a12bbf404af9ca207b26b1f58e55423969c9e45e5`

The tests exercise placeholder extraction/substitution, unresolved-placeholder handling, sanitization, name validation, autofill, filtering, JSON import/export, actual React template-picker interactions (placeholder prompt and direct selection), and Zustand localStorage persistence/rehydration.

**Evidence boundary:** the React picker and store were exercised in jsdom, including browser localStorage rehydration. This demonstrates component-level UI behaviour, not a full browser session or authenticated JMAP server interaction. Sending remains outside this template-only capture.
