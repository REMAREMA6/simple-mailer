# Reference Software Rules Library

**Purpose:** Every reverse-engineering activity must help fill a capability gap in the product we intend to build, by capturing runtime rules, source-derived rules and justified inferred rules from the approved reference applications.

**Assignment:** [Issue #10](https://github.com/REMAREMA6/simple-mailer/issues/10)

**Scope is mandatory:** [Reverse-engineering research scope](REVERSE-ENGINEERING-SCOPE.md) and [capability-gap research rules](CAPABILITY-GAP-RESEARCH-RULES.md). The intended product's capability gaps define the research objective. The agent fills gaps in our understanding through tool-agnostic evidence and rules; it does not perform product or system design.

## Governing research boundary and method

The reference set is frozen at six applications: Smart-Mass-Mailer, Roundcube Webmail 1.7.7, JMAP Webmail 1.7.3, Cypht, Iris, and SnappyMail. Do not add another reference application or start new installations, runtime sessions, source inspections or test workflows to close evidence gaps. Use the existing approved captures.

For each software behaviour or facet:

1. Use existing runtime observations and rules.
2. Use already captured source-derived rules where runtime evidence is insufficient.
3. If neither establishes a general behaviour, report the evidence limitation. A tool-agnostic inference may be recorded only when useful, clearly labelled and grounded in the existing evidence.

Keep runtime, source-derived and inferred claims distinct. Preserve differences between references. A reference rule is a description of that reference, not a universal rule. Protocol/platform contracts are not proof that an application implements them.

## Explicit boundary

Do not convert research findings or evidence gaps into Simple Mailer requirements, product capabilities, product-specific rules, architecture, system design, implementation plans or owner-decision questions. The Simple Mailer context explains the research motivation only; it does not make this library a Simple Mailer specification.

The product capability gap is the reason for the research. Research coverage means the rules and evidence sufficiently explain the relevant behaviour; it does not mean the product capability has been implemented. The 15 facets are lenses for examining evidence relevant to those capabilities, not a separate product/system design exercise. Do not ask the user product/system design questions while acting as the reverse-engineering agent.

Earlier Simple Mailer-specific capability mapping, inference and gap-audit documents in this repository are outside the governing scope of this assignment. They must not be extended or treated as software-rules research deliverables unless the user explicitly changes the scope.

## Starting reference captures

| Reference | Pinned revision | Licence | Role | Current structured records |
|---|---|---|---|---|
| [Smart-Mass-Mailer](captures/smart-mass-mailer.capture.json) | `cd4a6e48eb314732bb20254fd77dd6ecc6c5369f` | MIT | Focused bulk-send reference | 11 runtime rules, 2 source rules, 14 observations, 14 evidence records |
| [Roundcube Webmail](captures/roundcube.capture.json) | `3b774bc6272db5eeb680a802d83eb75d86a6fbb6` | GPL-3.0 | Ordinary webmail reference | 35 runtime rules, 15 source rules, 72 observations, 18 evidence records |
| [JMAP Webmail](captures/jmap-webmail.capture.json) | `fc7b22a74a50877c984b5e3427fe086a434d0ad0` | MIT | Subject/body template reference | 2 runtime rules, 0 source rules, 4 observations, 2 evidence records |
| [Cypht](captures/cypht.capture.json) | `3020c01d54dd27d6ed7518d1579dad18ea6294a2` | LGPL-2.1 | Independent modular webmail reference | 6 runtime rules, 12 source rules, 9 observations, 10 evidence records |
| [Iris](captures/iris.capture.json) | `fd7ddb3f1ba735887be0a403aaea7df7769ddd58` | AGPL-3.0-or-later | Focused desktop batch sender | 11 runtime rules, 12 source rules, 8 observations, 9 evidence records |
| [SnappyMail](captures/snappymail.capture.json) | `0e1f52677e54c3caed7ca70120a22a8e058808d3` | AGPL-3.0 | Independent webmail client | 0 runtime rules, 10 source rules, 0 observations, 4 evidence records |

## Research records

- [Reverse-engineering research scope](REVERSE-ENGINEERING-SCOPE.md) — binding role and boundaries.\n- [Capability-gap research rules](CAPABILITY-GAP-RESEARCH-RULES.md) — required runtime → source-derived → inference hierarchy, inference metadata and reporting requirements.
- [Reference capture coverage](REFERENCE-CAPTURE-COVERAGE.md) — facet-by-facet view across the frozen reference set.
- [Frozen evidence inventory](FROZEN-EVIDENCE-INVENTORY.md) — exact IDs and counts from the six captures.
- [Reference inventory](../Reverse%20Engineering%20Workspace/research/software-inventory.md) — revisions, licences, tools and runtime boundaries.
- [Evidence register](EVIDENCE-REGISTER.md) — workflow runs, retained artifacts, observations and limitations.
- [Consolidated reference rules by facet](REFERENCE-RULES-BY-FACET.md) — readable index of captured runtime and source-derived rules.
- [Machine-readable reference rules index](reference-rules-index.json) — cross-reference lookup for agent/tooling use.
- [Declared protocol/platform contracts](DECLARED-CONTRACTS.md) — official external specifications kept separate from application behaviour.
- [Source inspections](../Reverse%20Engineering%20Workspace/research/) — existing source research and reports.
- `captures/` — structured Software Rules JSON captures.

## The 15 facets

Interface; Behaviour; Business Rules; Data; Persistence; API; Messaging; Identity and Authentication; Authorization and Permissions; Security Controls; Background Processing; Errors and Recovery; Integrations; Configuration; Performance and Resource Behaviour.

Every facet is considered against the frozen reference set. Coverage is based on actual property inventories and evidence—not on forcing every reference to implement every property.

## Validation

Structured captures are checked against the upstream Software Rules schema and cross-record integrity rules by [GitHub Actions](../.github/workflows/validate-capture.yml). Validation establishes record/schema integrity; it does not by itself prove that every reference property has been investigated.
