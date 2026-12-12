# Simple Mailer — Software Rules Workspace

**Purpose:** Canonical workspace for the Software Rules captures and rule provenance assembled for Simple Mailer Issue #10.

**Governing specification:** [REMAREMA6/software-rules](https://github.com/REMAREMA6/software-rules) — Software Rules 0.3.0 Draft; JSON Schema 0.2.0 Draft. This workspace uses that repository's capture model and facet payloads. It does not define a replacement prose-only rule format.

## Required derivation order

1. **Runtime rules first.** Capture behaviour from the executing reference system through documented scenarios, actual executions, atomic observations and retained runtime evidence.
2. **Source-derived rules second.** Where runtime observation cannot establish a property, inspect pinned source artifacts. Record immutable revision, file/location, evidence, reasoning, assumptions, reachability/deployment/execution state and verification state. Never present source inference as runtime behaviour.
3. **Inferred rules third.** Only fill remaining gaps using recognised standards, published specifications or authoritative industry guidance. Each inferred proposition must cite its issuing body, exact reference/version, relevant clause or section, and explain the derivation and applicability. Personal opinion is not a source. If no authoritative basis exists, retain the gap as unresolved.

**Inferred-rule boundary:** The current main branch of the governing Software Rules repository defines runtime rules, source-derived rules and declared contracts, but no dedicated inferred-rule record class. With owner approval to use discretion for this third stage, this workspace now documents a separate interim format in [inferred/FORMAT.md](inferred/FORMAT.md), with its own [JSON Schema](inferred/rule-format.schema.json) and [standards-backed rule records](inferred/rules.json). This is a local bridge convention only; it does not modify or claim conformance to the upstream schema. It is documented so the owner can later incorporate or replace it in the canonical Software Rules repository.

## Captures

The following files are copies of the structured captures already completed in the research workspace. Their original copies remain in Reverse Engineering Workspace/software-rules/.

| Capture | Target | Runtime rules | Source-derived rules | Observations | Scope status |
|---|---|---:|---:|---:|---|
| [Smart-Mass-Mailer](captures/smart-mass-mailer.capture.json) | Smart-Mass-Mailer pinned commit cd4a6e48eb314732bb20254fd77dd6ecc6c5369f | 11 | 2 | 14 | Incomplete |
| [Roundcube](captures/roundcube.capture.json) | Roundcube 1.7.7 pinned commit 3b774bc6272db5eeb680a802d83eb75d86a6fbb6 | 35 | 15 | 60 | Incomplete |
| [JMAP Webmail](captures/jmap-webmail.capture.json) | JMAP Webmail 1.7.3 pinned commit fc7b22a74a50877c984b5e3427fe086a434d0ad0 | 2 | 0 | 4 | Complete only for its narrow template-reuse and browser-local data-model scope |

**Current imported totals:** 48 runtime rules, 17 source-derived rules, 5 inferred proposals, 78 observations, 21 scenarios, 26 executions and 33 evidence records. Counts are records in these three bounded captures, not claims of complete product coverage.

## Folder contents

- captures/ — schema-shaped Software Rules capture JSON files, preserving scenario, execution, observation, runtime-rule, source-rule, evidence, coverage and replication-scope records.
- [EVIDENCE-REGISTER.md](EVIDENCE-REGISTER.md) — provenance index, source locations, workflow evidence, limitations and validation boundary.
- [FACET-STAGE-COVERAGE.md](FACET-STAGE-COVERAGE.md) — human-readable 15-facet register with separate runtime, source-code and inferred-stage dispositions.
- [facet-stage-coverage.json](facet-stage-coverage.json) — machine-readable status register; [validator](validate-facet-stage-coverage.mjs) requires all 15 facets, all three stage rationales, and valid stage-specific references to the correct capture/inference record class and facet. Open statuses remain open and are not treated as completion.
- [OWNER-DECISIONS.md](OWNER-DECISIONS.md) — the 12 unresolved product/provider decisions that block full facet closure, ordered by dependency.
- [inferred/FORMAT.md](inferred/FORMAT.md) — documented interim inferred-rule format for later upstream incorporation.
- [inferred/rules.json](inferred/rules.json) — standards-backed inferred rules and explicitly unresolved gaps.
- [inferred/rule-format.schema.json](inferred/rule-format.schema.json) — validation schema for this local inferred-rule format.

## Canonical specification and facet requirements

- [Project specification and navigation](https://github.com/REMAREMA6/software-rules)
- [Core model](https://github.com/REMAREMA6/software-rules/blob/main/specification/CORE.md)
- [Principles](https://github.com/REMAREMA6/software-rules/blob/main/specification/PRINCIPLES.md)
- [Observation model](https://github.com/REMAREMA6/software-rules/blob/main/specification/OBSERVATION-MODEL.md)
- [Rule classification](https://github.com/REMAREMA6/software-rules/blob/main/specification/RULE-CLASSIFICATION.md)
- [Source-derived rules](https://github.com/REMAREMA6/software-rules/blob/main/specification/SOURCE-DERIVED-RULES.md)
- [Evidence and provenance](https://github.com/REMAREMA6/software-rules/blob/main/specification/EVIDENCE-AND-PROVENANCE.md)
- [Capture-agent guide](https://github.com/REMAREMA6/software-rules/blob/main/examples/CAPTURE-AGENT-GUIDE.md)
- [Facet catalogue and boundary rules](https://github.com/REMAREMA6/software-rules/tree/main/facets)
- [Draft schemas and fixtures](https://github.com/REMAREMA6/software-rules/tree/main/schemas/v1)
- [Schema validation instructions](https://github.com/REMAREMA6/software-rules/tree/main/conformance/validation)
- [Cross-record integrity validation](https://github.com/REMAREMA6/software-rules/tree/main/conformance/integrity)

The 15 facet specifications are Interface, Behaviour, Business Rules, Data, Persistence, API, Messaging, Identity and Authentication, Authorization and Permissions, Security Controls, Background Processing, Errors and Recovery, Integrations, Configuration, and Performance and Resource Behaviour. Every capture must use the relevant facet-specific inventory and payload schema; one scenario may produce linked observations across multiple facets.

## Completeness and uncertainty

- Runtime observations, source-derived rules, declared contracts and evidence artifacts remain distinct.
- A rule is a proposition, not an observation. Each runtime rule must link to supporting observations; source-derived rules must link to source-artifact evidence.
- Unknown, not observed, unavailable, partial, conflicting, not applicable and excluded are not interchangeable.
- A source-derived rule does not close a runtime coverage gap. A successful schema check does not prove empirical completeness.
- Capture completeness is assessed against the declared replication scope and property inventory, not by counting rules.

## Change control

Preserve stable IDs and existing evidence. Add a new runtime observation only after an actual execution; add a source-derived rule only with pinned source provenance. Do not silently promote either class. Add inferred rules only in the separate inferred record set, following inferred/FORMAT.md. Every rule must have a named authoritative source and exact clause, remain labelled inferred, and start unverified/unapproved. This local convention may be revised when the owner updates the canonical Software Rules repository.
