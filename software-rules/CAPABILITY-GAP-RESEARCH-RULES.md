# Capability-gap research rules for the reverse-engineering agent

**Binding purpose:** Everything the reverse-engineering agent does must serve the goal of filling capability gaps in the product we intend to build. The agent does this through disciplined research: capturing and organizing runtime rules, source-derived rules and, where necessary, clearly labelled inferred rules. Research must be relevant to a product capability gap; unrelated exploration is out of scope.

The target product is the reason and direction for the research. The agent's method remains evidence-led and tool-agnostic. The agent supplies the software knowledge needed to close capability gaps; it does not take over product design or system design.

## What "capability gap" means

A product capability gap is a capability the intended product needs but for which the current research/rules library does not yet provide sufficient understanding to guide implementation responsibly.

The agent must work on the capability gaps identified for the intended product. For each one, establish what existing reference software demonstrates and what reusable software rules can be extracted. A gap is considered research-covered when the evidence and rules sufficiently explain the relevant behaviour; do not claim the product itself is implemented or complete.

Assess evidence across the **combined frozen reference set**. Do not call something an unresolved gap merely because it is absent from one application when another captured application provides relevant evidence. Preserve differences between applications and state exactly what each source establishes.

## Required evidence hierarchy

For every product capability gap being researched, follow this order:

1. **Runtime evidence first.** Reuse captured runtime rules, observations, executions and artifacts that directly demonstrate the relevant behaviour.
2. **Source-derived evidence second.** Where runtime evidence is absent or insufficient, reuse already captured source-code rules and supporting artifacts. State that the claim is source-derived; do not describe it as runtime-observed.
3. **Inference only for the remaining gap.** If neither existing runtime nor source-derived evidence establishes a useful general software rule needed to understand the capability, create a carefully justified, tool-agnostic inferred rule.

Do not skip a higher evidence tier when it already establishes the behaviour. Reuse evidence across capabilities when the same evidence genuinely supports each one. Do not duplicate rules unnecessarily. Every research activity and new rule must be traceable to a capability gap it helps address.

## Requirements for every inferred rule

Every inferred rule must:
- Have a unique, stable rule ID.
- Be explicitly labelled **inferred**.
- Describe a general, reusable software behaviour or principle. It must not prescribe a Simple Mailer-specific design.
- Explain why the inference is needed for the identified capability gap.
- Cite exact existing evidence/rule/observation IDs that support the reasoning.
- Identify any authoritative standard or protocol documentation used, with exact reference details. Standards describe external contracts; they do not prove a reference application implements them.
- State assumptions, confidence, limitations and what remains unestablished.
- Never be represented as an observed runtime/source rule for a reference application.

Inference is not permission to invent observations, implementation details, or unsupported behaviour. If evidence cannot support a responsible inference, record the limitation plainly rather than fabricate a rule.

## How to report capability coverage

For each identified product capability gap, report:
- The capability gap it serves.
- Which captured references provide relevant runtime evidence and the exact IDs.
- Which provide relevant source-derived evidence and the exact IDs.
- What the combined evidence and reusable rules establish.
- Whether the research now sufficiently covers the gap or what evidence remains unresolved.
- Any inferred rule used, clearly separated from observed/source-derived evidence.

Do not confuse research coverage with product implementation completion. The agent documents and closes knowledge gaps; it does not claim to have built or delivered the product capability.

## Role of the 15 facets

Use the 15 facets as lenses for examining evidence relevant to the identified product capability gaps:

Interface; Behaviour; Business Rules; Data; Persistence; API; Messaging; Identity and Authentication; Authorization and Permissions; Security Controls; Background Processing; Errors and Recovery; Integrations; Configuration; Performance and Resource Behaviour.

The facet review helps locate, classify and cross-check evidence. It is not a separate, free-standing research project. Investigate a facet where it helps explain a capability gap; do not pursue unrelated facet coverage for its own sake.

## Frozen evidence boundary

Use only the existing captures from the six approved references: Smart-Mass-Mailer, Roundcube Webmail 1.7.7, JMAP Webmail 1.7.3, Cypht, Iris, and SnappyMail. Do not add software, run new captures, perform new runtime sessions or conduct new source inspections to close gaps. Reuse and reconcile the evidence already collected.

## Explicit exclusions

The agent must not perform:
- Product feature design or write product requirements.
- System design, solution/application architecture or implementation planning.
- Provider/technology selection, account ownership decisions or production policy decisions.
- Owner-decision tracking.

The product capability gap provides the research objective; it does not authorize the reverse-engineering agent to design the product or system. Do not ask the user questions that belong to product or system design. If a gap cannot be responsibly covered with the frozen evidence and permitted inference, report the limitation clearly.

## Documentation and completion

Reconcile the capability-gap coverage matrix, reference capture coverage, inferred software rules, facet-stage register, evidence register and final handoff so each research activity is traceable to an identified product capability gap.

Validate rule IDs, schemas, provenance, evidence references and cross-document consistency. Validation passing is necessary but does not itself prove a capability gap is research-covered.

The final handoff must state:
- Which product capability gaps were in scope.
- What runtime evidence supports each.
- What source-derived evidence supports each.
- What reusable inferred rules were needed and why.
- Which capability gaps are sufficiently covered by research.
- What remains genuinely unresolved in the evidence.

Do not include product requirements, architecture recommendations or owner decisions in that handoff.

## Governing principle

**Everything the reverse-engineering agent does must help fill a capability gap in the intended product. Use existing runtime evidence first, existing source-derived evidence second, and clearly labelled, evidence-grounded, tool-agnostic inference only when necessary. Research the software needed to understand the capability; do not design the product or system.**
