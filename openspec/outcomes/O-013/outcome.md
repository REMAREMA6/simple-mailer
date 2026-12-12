# Outcome O-013 — Evidence provenance and operational verification

### Observable result

Every material product and architecture requirement identifies its authority class: product-management requirement, dated owner decision, accepted inference, or declared external provider/platform contract. Runtime observations are recorded separately from source-derived rules and declared contracts. Architecture documents, issue closure, static validation and intended behaviour are never presented as proof that application behaviour exists.

Each outcome is declared complete only when its acceptance evidence is produced from the running system or the relevant authoritative external service. Provider and hosting assumptions remain explicitly marked as unverified until confirmed.

### Acceptance evidence

- Requirement-to-authority traceability is complete and references the relevant source.
- Runtime acceptance evidence is retained for every outcome before it is marked complete.
- Evidence records identify environment, test conditions, observed result and relevant build/version.
- Provider and deployment verification records link to the actual account/plan/configuration evidence.
- Declared contracts, source-derived rules and runtime observations are distinguishable in project records.
- No unsupported exactly-once, compliance, provider-approval or delivery claim is made.

### Authority

Architect boundary rules and the accepted software-rule evidence model; owner-approved architecture proposal and outcome register.

### Dependencies / open decisions

Depends on all other outcomes. Verification scope follows each outcome's acceptance evidence; unresolved external provider/platform questions remain visible rather than being silently assumed.

### GitHub Actions completion gate

This outcome is not complete when implementation is merely reported as finished. At the end of its implementation, a dedicated GitHub Actions outcome-acceptance run MUST execute against the exact implementation commit. Every bullet in the Acceptance evidence section above MUST map to an executable check in this outcome's acceptance suite; checks must exercise the running application and relevant external service/runtime behaviour where applicable, not only source structure, types, linting or declared contracts. The run must publish test results and supporting runtime evidence as a retained workflow artifact. The workflow must fail if a required check or required evidence is missing or fails. The outcome may be marked complete/closed only after that outcome-specific GitHub Actions run succeeds and its run URL, commit SHA and evidence artifact are recorded. A passing OpenSpec/document-format check alone does not satisfy this gate. Implementation pull requests must also run the relevant outcome checks on proposed changes; the final completion run is the explicit end-of-outcome verification.