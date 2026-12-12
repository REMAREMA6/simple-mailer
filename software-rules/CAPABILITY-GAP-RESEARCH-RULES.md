# Capability-gap research rules for the reverse-engineering agent

**Binding instruction:** The agent's task is to identify and document **software capability gaps in the research evidence** across the approved reference applications. This is tool-agnostic reverse engineering. It is not Simple Mailer product design or system design.

## What "capability gap" means in this assignment

A capability gap is a behaviour or capability that the combined evidence from the frozen reference set does not establish sufficiently.

It is a gap in what the research can demonstrate—not a missing feature in Simple Mailer, not a product requirement, and not an architecture or implementation task.

Assess capabilities across the **combined reference set**. Do not call something a research-wide gap merely because it is absent from one application when another captured application provides relevant evidence. Preserve differences between applications and state exactly what each source establishes.

## Required evidence hierarchy

For every capability under review, follow this order:

1. **Runtime evidence first.** Reuse captured runtime rules, observations, executions and artifacts that directly demonstrate the behaviour.
2. **Source-derived evidence second.** Where runtime evidence is absent or insufficient, reuse already captured source-code rules and supporting artifacts. State that the claim is source-derived; do not describe it as runtime-observed.
3. **Inference only for the remaining gap.** If neither existing runtime nor source-derived evidence establishes a useful, general software rule, create a carefully justified, tool-agnostic inferred rule to fill that research capability gap.

Do not skip a higher evidence tier when it already establishes the behaviour. Reuse evidence across capabilities when the same evidence genuinely supports each one. Do not duplicate rules unnecessarily.

## Requirements for every inferred rule

Every inferred rule must:

- Have a unique, stable rule ID.
- Be explicitly labelled **inferred**.
- Describe a general software behaviour or principle, not a Simple Mailer requirement or design.
- Explain the rationale for the inference.
- Cite exact existing evidence/rule/observation IDs that support the reasoning.
- Identify any authoritative standard or protocol documentation used, with exact reference details. Standards describe external contracts; they do not prove a reference application implements them.
- State assumptions.
- State confidence.
- State limitations and what remains unestablished.
- Never be inserted into or represented as an observed runtime/source rule for a reference application.

Inference is not permission to invent observations, implementation details, or unsupported behaviour. If evidence cannot support a responsible inference, record the research limitation plainly rather than fabricate a rule.

## How to report capability coverage

For each capability, report:
- Which captured references provide relevant runtime evidence and the exact IDs.
- Which provide relevant source-derived evidence and the exact IDs.
- What the combined evidence establishes.
- Whether a genuine research capability gap remains.
- Any inferred rule used to address that gap, clearly separated from observed/source-derived evidence.

Use the term **research capability gap** where needed to avoid confusion. Never describe it as a Simple Mailer capability gap.

## Role of the 15 facets

Use the 15 facets as lenses for examining the evidence relevant to the capabilities:

Interface; Behaviour; Business Rules; Data; Persistence; API; Messaging; Identity and Authentication; Authorization and Permissions; Security Controls; Background Processing; Errors and Recovery; Integrations; Configuration; Performance and Resource Behaviour.

The facet review helps locate, classify and cross-check evidence for capability coverage. It does not create a separate product/system design exercise. A facet with little or no evidence is an evidence limitation only where that absence affects the ability to establish a capability or meaningful software rule.

## Frozen evidence boundary

Use only the existing captures from the six approved references: Smart-Mass-Mailer, Roundcube Webmail 1.7.7, JMAP Webmail 1.7.3, Cypht, Iris, and SnappyMail. Do not add software, run new captures, perform new runtime sessions or conduct new source inspections to close gaps. Reuse and reconcile the evidence already collected.

## Explicit exclusions

Do not perform or imply:
- Simple Mailer product requirements or feature design.
- Simple Mailer product capability mapping or product-specific inference.
- System design, solution/application architecture or implementation planning.
- Provider/technology selection, account ownership decisions or production policy decisions.
- Owner-decision tracking as part of this reverse-engineering task.

Do not ask the user questions that belong to product or system design. If an issue requires such a decision, it is outside this assignment and must not be turned into a research deliverable.

## Documentation and completion

Reconcile the research feature/capability coverage matrix, reference capture coverage, inferred software rules, facet-stage register, evidence register and final handoff so they all follow this policy. Remove or clearly mark as superseded any instructions that redirect the agent into product/system design or owner decisions.

Validate rule IDs, schemas, provenance, evidence references and cross-document consistency. Validation passing is necessary but does not itself prove evidence coverage.

The final handoff must state:
- What was captured in the frozen reference set.
- What each capability is supported by in runtime evidence.
- What is supported by source-derived evidence.
- Which research capability gaps were addressed through justified inference.
- What remains genuinely unresolved in the research evidence.

Do not include product requirements, architecture recommendations or owner decisions in that handoff.

## Governing principle

**Close research capability gaps with existing runtime evidence first, existing source-derived evidence second, and clearly labelled tool-agnostic inference only when necessary. Describe what the researched software demonstrates; do not design the software that may later be built.**
