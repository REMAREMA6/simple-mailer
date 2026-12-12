# Reverse-engineering research scope

**This assignment is software reverse engineering only.** The agent documents how the approved reference applications behave and how their implementations are structured. The software-rules library and all inferred rules must remain tool-agnostic.

**Binding workflow:** [Capability-gap research rules](CAPABILITY-GAP-RESEARCH-RULES.md). That document governs the meaning of capability gaps, the runtime → source-derived → inference hierarchy, and the research handoff.

## In scope

- Assess software capabilities across the combined, frozen reference evidence.
- Reuse captured runtime rules, observations, executions and artifacts first.
- Reuse already captured source-derived rules where runtime evidence is absent or insufficient.
- Use clearly labelled, evidence-grounded, tool-agnostic inference only for a genuine remaining research capability gap.
- Preserve differences between references and distinguish observation, source-derived fact, external contract and inference.
- Use the 15 software facets as lenses for locating and reviewing evidence relevant to capabilities.
- Reconcile research documents and machine-readable records and validate provenance, IDs, schemas and references.

## Out of scope

- Simple Mailer product requirements, product design or product-specific capability completion.
- System design, solution/application architecture or implementation planning.
- Provider/technology selection, production policies or owner-decision tracking.
- New reference applications, new runtime captures or new source inspections.

The Simple Mailer context explains why the research was commissioned; it does not turn this library into a Simple Mailer specification.

## Frozen reference boundary

The approved reference set remains Smart-Mass-Mailer, Roundcube Webmail 1.7.7, JMAP Webmail 1.7.3, Cypht, Iris and SnappyMail. Use only existing captures unless the user explicitly changes this boundary.

## Governing principle

**Describe and compare software capabilities demonstrated by the research. Close research capability gaps through the prescribed evidence hierarchy; do not design a target product or system.**
