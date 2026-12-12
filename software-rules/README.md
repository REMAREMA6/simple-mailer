# Simple Mailer — Software Rules

This folder is the **product-facing Software Rules deliverable**. It is deliberately outside `Reverse Engineering Workspace/`, which contains research notes, reference captures, scripts, raw evidence and validation artifacts.

## Files

- [SOFTWARE-RULES.md](SOFTWARE-RULES.md) — canonical rule set for Simple Mailer across all 15 Software Rules facets, including the target boundary, core workflows, state model, exclusions and completeness assessment.
- [EVIDENCE-REGISTER.md](EVIDENCE-REGISTER.md) — runtime/source/contract provenance, reference revisions, workflow runs, evidence gaps and validation boundary.

## Rule classes

- **RUNTIME** — directly observed in an executing reference application under stated conditions.
- **SOURCE** — inferred from a pinned source revision and identified source locations; not automatically runtime-verified.
- **CONTRACT** — declared by an external protocol/provider specification.
- **INFERRED** — deliberate design rule proposed for Simple Mailer where the reference/source evidence is insufficient or the product needs a decision.

Reference behaviour and Simple Mailer product rules are kept separate. A reference's behaviour is not automatically adopted as a product requirement.

## Coverage

The canonical specification addresses all 15 facets:

1. Interface
2. Behaviour
3. Business Rules
4. Data
5. Persistence
6. API
7. Messaging
8. Identity and Authentication
9. Authorization and Permissions
10. Security Controls
11. Background Processing
12. Errors and Recovery
13. Integrations
14. Configuration
15. Performance and Resource Behaviour

## Completeness statement

**Baseline rule-set coverage: complete across the currently declared product scope.** Each facet contains evidence-backed findings where available and explicit inferred rules where evidence is absent or insufficient. Provider-specific and owner-dependent decisions are listed as unresolved rather than guessed.

This is not a claim that all rules have been empirically verified against Simple Mailer. It is not a production-readiness or security sign-off. The reference captures under `Reverse Engineering Workspace/software-rules/` retain their own partial/unknown statuses.

## Change control

When changing a rule, preserve its ID unless its meaning materially changes. Record the reason and new evidence class. If runtime evidence later supports an inferred or source-derived proposition, add a separate runtime finding and link it; do not rewrite history to imply the earlier inference was observed.
