# Reference Software Rules Library

**Purpose:** Capture evidence-backed rules from existing email-client and bulk-mailing software. These records describe what the reference applications actually do and how their implementations are structured. They are inputs to later product/system design; they are not Simple Mailer product requirements.

**Assignment:** [Issue #10](https://github.com/REMAREMA6/simple-mailer/issues/10)

**Governing specification:** [REMAREMA6/software-rules](https://github.com/REMAREMA6/software-rules), currently Software Rules 0.3.0 Draft / schema 0.2.0 Draft.

## Governing research boundary and method

**The reference set is frozen at six applications:** Smart-Mass-Mailer, Roundcube Webmail 1.7.7, JMAP Webmail 1.7.3, Cypht, Iris, and SnappyMail. Do not add another reference application. Do not start further installations, runtime sessions, source inspections, or test workflows to close evidence gaps. Existing captures are the complete reference evidence pool.

Use the following fallback order for every capability and facet:

1. **Existing runtime rules and observations.**
2. **Existing source-derived rules**, only where existing runtime evidence is insufficient.
3. **Justified inferred rules**, only where neither existing runtime nor source evidence establishes the behaviour.

Inferences must be labelled and include the exact gap, reasoning, evidence references, authoritative contracts where relevant, assumptions, confidence, and limitations. Contracts are not proof that an application implements a behaviour. Do not infer owner-controlled product decisions; list them as unresolved owner decisions.

Keep runtime, source-derived, and inferred claims distinct. Preserve differences between references. A reference rule is not automatically a Simple Mailer requirement.

**Out of scope:** adding reference software or gathering new reference evidence. Product/provider decisions remain owner-controlled and must not be silently invented. The remaining work is to reconcile the already captured evidence and justified inferences against the agreed Simple Mailer capabilities.

## Starting reference captures

| Reference | Pinned revision | Licence | Role | Current structured records |
|---|---|---|---|---|
| [Smart-Mass-Mailer](captures/smart-mass-mailer.capture.json) | `cd4a6e48eb314732bb20254fd77dd6ecc6c5369f` | MIT | Focused bulk-send reference | 11 runtime rules, 2 source rules, 14 observations, 14 evidence records |
| [Roundcube Webmail](captures/roundcube.capture.json) | `3b774bc6272db5eeb680a802d83eb75d86a6fbb6` | GPL-3.0 | Ordinary webmail reference | 35 runtime rules, 15 source rules, 72 observations, 18 evidence records |
| [JMAP Webmail](captures/jmap-webmail.capture.json) | `fc7b22a74a50877c984b5e3427fe086a434d0ad0` | MIT | Subject/body template reference | 2 runtime rules, 0 source rules, 4 observations, 2 evidence records |
| [Cypht](captures/cypht.capture.json) | `3020c01d54dd27d6ed7518d1579dad18ea6294a2` | LGPL-2.1 | Independent modular webmail reference | 6 runtime rules, 12 source rules, 9 observations, 10 evidence records |
| [Iris](captures/iris.capture.json) | `fd7ddb3f1ba735887be0a403aaea7df7769ddd58` | AGPL-3.0-or-later | Focused desktop batch sender | 11 runtime rules, 12 source rules, 8 observations, 9 evidence records |
| [SnappyMail](captures/snappymail.capture.json) | `0e1f52677e54c3caed7ca70120a22a8e058808d3` | AGPL-3.0 | Independent webmail client | 0 runtime rules, 10 source rules, 0 observations, 4 evidence records |

These six applications are the complete and frozen reference set for Issue #10. Their existing captured records are the only application evidence to be used in completing this research.

## Coverage and research records

- [Reference capture coverage](REFERENCE-CAPTURE-COVERAGE.md) — facet-by-facet view across the current reference set.
- [Reference inventory](../Reverse%20Engineering%20Workspace/research/software-inventory.md) — immutable revisions, licences, tools and runtime boundaries.
- [Evidence register](EVIDENCE-REGISTER.md) — workflow runs, retained artifacts, observations and limitations.
- [Consolidated reference rules by facet](REFERENCE-RULES-BY-FACET.md) — readable index of all captured runtime and source-derived rules.
- [Machine-readable reference rules index](reference-rules-index.json) — cross-reference lookup for agent/tooling use.\n- [Simple Mailer capability coverage](PRODUCT-CAPABILITY-COVERAGE.md) and [aggregate evidence-gap audit](PRODUCT-EVIDENCE-GAP-AUDIT.md) — map all 14 capabilities against the combined frozen evidence pool, including genuine gaps and justified inferences.
- [Declared protocol/platform contracts](DECLARED-CONTRACTS.md) — official external specifications kept separate from application behaviour.
- [Cypht source inspection](../Reverse%20Engineering%20Workspace/research/cypht-source-inspection.md), [Iris source inspection](../Reverse%20Engineering%20Workspace/research/iris-source-inspection.md), and [SnappyMail source inspection](../Reverse%20Engineering%20Workspace/research/snappymail-source-inspection.md).
- [Research handoff](../Reverse%20Engineering%20Workspace/handoff.md) — reference findings and evidence boundary.
- `captures/` — structured Software Rules JSON captures.
- `../Reverse Engineering Workspace/research/` — source inspections, runtime plans, reports and comparison matrices.

## The 15 facets

Interface; Behaviour; Business Rules; Data; Persistence; API; Messaging; Identity and Authentication; Authorization and Permissions; Security Controls; Background Processing; Errors and Recovery; Integrations; Configuration; Performance and Resource Behaviour.

Every facet is examined against the reference set. Coverage is based on the actual property inventories and evidence—not on forcing every reference to implement every property.

## Important boundary

A feature absent from one reference is recorded as absent or unavailable for that reference. It is not converted into a universal rule. Where references differ, preserve both rules and compare them. A gap across the combined existing evidence is handled through justified inference, not another application or another capture. Owner-controlled product decisions remain unresolved until the owner decides them.

The three-stage fallback is active for this completion work: existing runtime evidence → existing source-derived evidence → justified inference.

## Validation

Structured captures are checked against the upstream Software Rules schema and cross-record integrity rules by [GitHub Actions](../.github/workflows/validate-capture.yml). Validation establishes record/schema integrity; it does not by itself prove that every reference property has been investigated.


## Simple Mailer product capability coverage

- [14-capability coverage map](PRODUCT-CAPABILITY-COVERAGE.md) — maps each agreed product capability to the existing frozen runtime/source rules and evidence, with evidence-backed or inference-completed dispositions and separate owner decisions.
- [Product inference register](PRODUCT-INFERENCE-REGISTER.md) — records justified product rules for gaps without adding reference software or changing reference captures.
