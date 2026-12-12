# Outcome O-004 — Contact and group management

### Observable result

The owner can manually create, view, edit and delete contacts. CSV import is also supported; email is required and name is optional. Import preview identifies invalid rows and duplicate addresses before changes are committed. For duplicate addresses, the owner can choose Allow or Reject: Reject removes duplicate occurrences; Allow preserves every occurrence as a separate recipient occurrence for later sending. Named groups and reusable subsets/combined groups can be maintained without mutating their source groups.

Suppression is independent of contact membership and cannot be cleared by editing, importing, deleting/recreating a contact or changing group membership.

### Acceptance evidence

- Manual contact create/view/edit/delete operations persist and enforce normalized email identity.
- CSV preview identifies missing/invalid email values and duplicates before import.
- Allow preserves each duplicate occurrence; Reject removes duplicate occurrences according to the documented import decision.
- Group membership and derived subsets persist; changes to a derived/combined group do not mutate source groups.
- Suppressed addresses remain suppressed after edits, imports, deletion/recreation and group changes.
- Import limits and encoding behaviour are explicitly recorded when verified.

### Authority

PM-SM-004 through PM-SM-009; owner decision dated 2026-12-12 confirming manual contact management and duplicate handling.

### Dependencies / open decisions

Depends on O-001 and O-002. CSV encoding and size limits remain verification items; do not invent fixed limits before they are established.