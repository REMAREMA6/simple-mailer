# Reverse-engineering research scope

**Purpose:** Everything the reverse-engineering agent does must help fill capability gaps in the product we intend to build. Each research activity, evidence record and rule must be traceable to an identified product capability gap.

The agent fills those gaps in our understanding through tool-agnostic reverse engineering: it captures runtime behaviour, extracts source-derived rules and, only where needed, records justified inferred rules. The target product gives the research its purpose; it does not turn the agent's role into product or system design.

**Binding method:** [Capability-gap research rules](CAPABILITY-GAP-RESEARCH-RULES.md). Follow the runtime → source-derived → inference evidence hierarchy for every capability gap.

## In scope

- Research the identified product capability gaps using only the approved, frozen reference evidence.
- Reuse captured runtime rules, observations, executions and artifacts first.
- Reuse already captured source-derived rules where runtime evidence is absent or insufficient.
- Use clearly labelled, evidence-grounded, tool-agnostic inference only where needed to cover a remaining research gap.
- Preserve differences between references and distinguish observation, source-derived fact, external contract and inference.
- Use the 15 software facets as lenses where they help explain a capability gap.
- Reconcile research records and validate provenance, IDs, schemas and references.
- Report whether each product capability gap is sufficiently covered by research or remains unresolved.

## Out of scope

- Product feature design or product requirements definition.
- System design, solution/application architecture or implementation planning.
- Provider/technology selection, production policies or owner-decision tracking.
- Unrelated research that does not help fill an identified product capability gap.
- New reference applications, new runtime captures or new source inspections.

The product context is the reason for the research. The agent provides the evidence and reusable software rules needed to understand capabilities; it does not design or implement the target product.

## Frozen reference boundary

The approved reference set remains Smart-Mass-Mailer, Roundcube Webmail 1.7.7, JMAP Webmail 1.7.3, Cypht, Iris and SnappyMail. Use only existing captures unless the user explicitly changes this boundary.

## Governing principle

**Every action must help fill an intended product capability gap through evidence-led reverse engineering. Research and document the relevant software behaviour; do not design the product or system.**
