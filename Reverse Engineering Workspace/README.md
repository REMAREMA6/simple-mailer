# Simple Mailer — Reverse Engineering Workspace

This is the dedicated Reverse Engineering Workspace for issue #10. It contains the reverse-engineering agent's working notes, scripts, runtime captures, evidence, and Software Rules records. It is intentionally named to remain distinct from workspaces used by other agents.

## Product boundary

Simple Mailer is a personal tool with a deliberately narrow purpose:

- Import a list of email addresses.
- Compose one email (subject and message).
- Send the same email to the imported/selected recipients.
- Split recipient lists into provider-compliant batches and send sequentially.
- Support simple scheduling/delays between batches where useful.
- Report successful/failed sends and counts.

This is not a newsletter, CRM, marketing automation, or multi-user platform. Do not add unrelated features because a reference application has them.

## Working principles

- Prefer the smallest suitable reference or minimal provider example.
- Use GitHub Actions isolated runners for runtime work.
- Use synthetic addresses/messages and a local mail sink or provider sandbox only.
- Never send to real recipients.
- Keep runtime observations separate from source-derived findings, provider contracts, and unknowns.
- Cite exact repository revisions and evidence.
- Keep captures and rules bounded to the scenarios actually tested.

## Files

Research notes and artifacts will be added here as the work progresses. The issue #10 tracker is the progress index.

## Initial status

- Scope: confirmed.
- Provider documentation review: started.
- Reference selection: in progress.
- Runtime execution/capture: not started.
- Software Rules records: not started.
