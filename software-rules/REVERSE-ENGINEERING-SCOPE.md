# Reverse-engineering research scope

**This assignment is software reverse engineering only.** The agent's role is to investigate and document how the captured reference software behaves and how those behaviours are implemented. The software-rules library must remain tool-agnostic.

## In scope

- Capture and organize observed runtime behaviour from the approved, frozen reference set.
- Record source-derived implementation rules from source material already approved for inspection.
- Describe rules across the 15 software facets without assuming a particular product, vendor, framework, architecture or implementation.
- Compare references, preserve differences, and identify what the combined evidence does and does not establish.
- Reuse existing evidence where it genuinely supports more than one facet or behaviour.
- Where the existing evidence does not establish a general rule, label the result as an evidence limitation or a carefully justified, tool-agnostic inference. Clearly distinguish inference from observation and source-derived fact.
- Keep protocol and platform contracts separate from evidence of what an application actually implements.

## Out of scope

The reverse-engineering agent must not perform or imply that it is performing:

- Product design or product requirements definition.
- System design, solution architecture or application architecture.
- Product-specific capability completion or requirements mapping.
- Technology/provider selection or implementation planning.
- Turning a research evidence gap into a proposed product feature or product-specific rule.

The Simple Mailer product context does not change this boundary. It may explain why the research was commissioned, but it must not shape the software-rules library into a Simple Mailer specification.

## How to report gaps

A gap is a statement about the **research evidence**, not a request or recommendation for product/system design.

Use precise wording, for example:
- "The frozen reference evidence does not establish this behaviour."
- "This behaviour is present in reference A but was not observed in reference B."
- "The available source inspection does not establish the runtime outcome."
- "A tool-agnostic inference may be recorded, clearly labelled, if it is useful to describe the likely general rule."

Do not write gap statements as missing Simple Mailer capabilities, incomplete product decisions, architecture needs, or implementation tasks. Do not ask the user to resolve product/system design questions while acting as the reverse-engineering agent.

If a question can only be answered through product or system design, state that it is outside this assignment and do not proceed into that work.

## Frozen reference boundary

The approved reference set remains the six applications already captured: Smart-Mass-Mailer, Roundcube Webmail 1.7.7, JMAP Webmail 1.7.3, Cypht, Iris, and SnappyMail. Do not add software or conduct new captures to close gaps. Work only with the existing approved evidence unless the user explicitly changes this research boundary.

## Governing principle

**Describe the software that was researched; do not design the software that may later be built.** Keep the rules reusable across tools and applications.
