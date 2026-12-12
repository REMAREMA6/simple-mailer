# Interim inferred-rule record format

**Format ID:** `simple-mailer-inferred-rules/1.0.0`  
**Status:** Workspace convention, not an upstream Software Rules specification.  
**Owner:** Reverse-engineering work for Simple Mailer Issue #10.  
**Purpose:** Preserve a repeatable, auditable way to record rules inferred from authoritative industry standards where runtime and source evidence are insufficient.

This format is deliberately separate from the upstream runtime-rule and source-derived-rule records. It must not be represented as part of the canonical `REMAREMA6/software-rules` schema until the owner chooses to incorporate it there.

## Derivation order

For every property, first check runtime evidence. If that cannot establish it, inspect pinned source code. Only if both stages are insufficient may an inferred rule be created from a recognised standard, published protocol/specification, or authoritative industry guidance.

An agent's preference, intuition, convenience, or unsupported design judgement is never a valid reference.

## Required record fields

Each record in `rules.json` must contain:

| Field | Requirement |
|---|---|
| `id` | Stable unique ID, prefixed `INF-` |
| `facet` | One of the 15 Software Rules facets using the existing kebab-case facet ID |
| `title` | Short name of the proposed rule |
| `rule` | Testable normative statement using MUST/SHOULD/MAY deliberately |
| `classification` | Always `inferred`; never runtime/source/contract |
| `gap` | What runtime/source could not establish, with capture/property references where possible |
| `derivation` | Explicit reasoning from the cited authority to the proposed product rule; distinguish direct standard requirement from product-level application |
| `references` | One or more named authorities with issuing organisation, exact title, version/date, URL, exact clause/criterion, and the relevant principle |
| `applicability` | Why the source applies to this Simple Mailer behaviour and any scope boundary |
| `assumptions` | Explicit assumptions; use an empty array when none |
| `verification` | How the rule will be tested; status must remain `not-verified` until implementation is actually tested |
| `ownerDecision` | `not-requested`, `approved`, `rejected`, or `needs-clarification`; inferred rules are proposals until approved |

## Evidence and wording rules

1. Cite the primary standard or its issuing authority, not an unsourced summary, whenever possible.
2. Include exact clause, section, or WCAG success-criterion identifier. A homepage link alone is insufficient.
3. Explain the inference. Do not imply that the standard dictates product details it does not cover.
4. State assumptions and applicability limits, including conformance level where relevant.
5. Keep a standard's normative strength intact. Do not turn SHOULD into MUST or an AAA criterion into an AA requirement.
6. A standard supports the proposed design rule; it does not prove the reference application implements it.
7. Keep inferred rules outside runtime/source capture arrays. Never manufacture observations, executions, or evidence artifacts for an inferred rule.
8. If no authoritative source can support a property, record it in the unresolved register instead of creating an inferred rule.
9. Every inferred rule starts `not-verified` and `not-requested`. Implementation tests and owner decisions update these fields without changing its evidence class.
10. Stable IDs must not be reused, even if a rule is later rejected or superseded.

## Record template

```json
{
  "id": "INF-<FACET>-001",
  "facet": "<existing-facet-id>",
  "title": "Short rule title",
  "classification": "inferred",
  "rule": "The product MUST ...",
  "gap": "Runtime/source gap and relevant capture/property reference.",
  "derivation": "Explain exactly how the authority supports this product-level rule and identify any additional design choice.",
  "references": [
    {
      "authority": "Issuing organisation",
      "title": "Exact standard or specification title",
      "version": "Version or publication date",
      "url": "https://...",
      "clause": "Exact section, clause, or success criterion",
      "principle": "Short faithful statement of the cited requirement."
    }
  ],
  "applicability": "Why it applies and its scope.",
  "assumptions": [],
  "verification": {
    "method": "How implementation conformance will be tested.",
    "status": "not-verified"
  },
  "ownerDecision": "not-requested"
}
```

## Relationship to the upstream Software Rules repository

This is a documented local bridge format for the third derivation stage. The existing upstream schema currently distinguishes runtime rules, source-derived rules and declared contracts; this workspace convention does not modify that repository or claim upstream schema conformance. When the owner updates the canonical Software Rules repository, this format can be mapped or revised deliberately. Until then, inferred records remain separately labelled and auditable.
