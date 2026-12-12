# Reference Software Rules Library

**Purpose:** Capture evidence-backed rules from existing email-client and bulk-mailing software. These records describe what the reference applications actually do and how their implementations are structured. They are inputs to later product/system design; they are not Simple Mailer product requirements.

**Assignment:** [Issue #10](https://github.com/REMAREMA6/simple-mailer/issues/10)

**Governing specification:** [REMAREMA6/software-rules](https://github.com/REMAREMA6/software-rules), currently Software Rules 0.3.0 Draft / schema 0.2.0 Draft.

## Research method

1. **Runtime first:** exercise the reference application with controlled scenarios and retain the actual observations and evidence.
2. **Source second:** inspect pinned source code to establish implementation details or explain properties that runtime cannot expose. Keep source-derived findings explicitly separate from runtime rules.
3. **Declared contracts separately:** record official protocol, API, framework and dependency contracts as contracts—not as evidence that an application implements them.

Every rule remains attributed to its reference application, immutable revision, scenario or source location, and evidence. Differences between references are preserved. A reference rule is not automatically a Simple Mailer requirement.

**Out of scope:** designing Simple Mailer, selecting its provider, defining its business policies, deciding its architecture/data model/API, setting product targets, or writing inferred Simple Mailer rules. Those activities belong to later product/system design.

## Starting reference captures

| Reference | Pinned revision | Licence | Role | Current structured records |
|---|---|---|---|---|
| [Smart-Mass-Mailer](captures/smart-mass-mailer.capture.json) | `cd4a6e48eb314732bb20254fd77dd6ecc6c5369f` | MIT | Focused bulk-send reference | 11 runtime rules, 2 source rules, 14 observations, 14 evidence records |
| [Roundcube Webmail](captures/roundcube.capture.json) | `3b774bc6272db5eeb680a802d83eb75d86a6fbb6` | GPL-3.0 | Ordinary webmail reference | 35 runtime rules, 15 source rules, 72 observations, 18 evidence records |
| [JMAP Webmail](captures/jmap-webmail.capture.json) | `fc7b22a74a50877c984b5e3427fe086a434d0ad0` | MIT | Subject/body template reference | 2 runtime rules, 0 source rules, 4 observations, 2 evidence records |
| [Cypht](captures/cypht.capture.json) | `3020c01d54dd27d6ed7518d1579dad18ea6294a2` | LGPL-2.1 | Independent modular webmail reference | 6 runtime rules, 12 source rules, 9 observations, 10 evidence records |
| [Iris](captures/iris.capture.json) | `fd7ddb3f1ba735887be0a403aaea7df7769ddd58` | AGPL-3.0-or-later | Focused desktop batch sender | 11 runtime rules, 12 source rules, 8 observations, 9 evidence records |
| [SnappyMail](captures/snappymail.capture.json) | `0e1f52677e54c3caed7ca70120a22a8e058808d3` | AGPL-3.0 | Independent webmail client | 0 runtime rules, 10 source rules, 0 observations, 4 evidence records |

These are the initial references, not a declaration that the reference landscape has been exhausted. Additional suitable applications must be investigated where they add evidence or cover missing facets.

## Coverage and research records

- [Reference capture coverage](REFERENCE-CAPTURE-COVERAGE.md) — facet-by-facet view across the current reference set.
- [Reference inventory](../Reverse%20Engineering%20Workspace/research/software-inventory.md) — immutable revisions, licences, tools and runtime boundaries.
- [Evidence register](EVIDENCE-REGISTER.md) — workflow runs, retained artifacts, observations and limitations.
- [Consolidated reference rules by facet](REFERENCE-RULES-BY-FACET.md) — readable index of all captured runtime and source-derived rules.
- [Machine-readable reference rules index](reference-rules-index.json) — cross-reference lookup for agent/tooling use.
- [Declared protocol/platform contracts](DECLARED-CONTRACTS.md) — official external specifications kept separate from application behaviour.
- [Cypht source inspection](../Reverse%20Engineering%20Workspace/research/cypht-source-inspection.md), [Iris source inspection](../Reverse%20Engineering%20Workspace/research/iris-source-inspection.md), and [SnappyMail source inspection](../Reverse%20Engineering%20Workspace/research/snappymail-source-inspection.md).
- [Research handoff](../Reverse%20Engineering%20Workspace/handoff.md) — reference findings and evidence boundary.
- `captures/` — structured Software Rules JSON captures.
- `../Reverse Engineering Workspace/research/` — source inspections, runtime plans, reports and comparison matrices.

## The 15 facets

Interface; Behaviour; Business Rules; Data; Persistence; API; Messaging; Identity and Authentication; Authorization and Permissions; Security Controls; Background Processing; Errors and Recovery; Integrations; Configuration; Performance and Resource Behaviour.

Every facet is examined against the reference set. Coverage is based on the actual property inventories and evidence—not on forcing every reference to implement every property.

## Important boundary

A feature absent from one reference is recorded as absent or unavailable for that reference. It is not converted into a universal rule. Where references differ, preserve both rules and compare them later. Do not choose which behaviour Simple Mailer should adopt during this research.

The previous three-stage/inferred-product-rule register and owner-decision list are historical artifacts from an earlier, incorrectly scoped interpretation. They are not acceptance gates for this reference-capture assignment. See [the scope correction](REFERENCE-CAPTURE-COVERAGE.md#scope-correction).

## Validation

Structured captures are checked against the upstream Software Rules schema and cross-record integrity rules by [GitHub Actions](../.github/workflows/validate-capture.yml). Validation establishes record/schema integrity; it does not by itself prove that every reference property has been investigated.
