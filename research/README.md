# Research: sending with a soft limit

Branch: `research/soft-limit-sending`. Owner: Victor.

## The goal

Build a way to send a lot of email where the limit is a **soft limit**: a ceiling that can be pushed higher when needed, not a hard cap. "Unlimited" here means "no ceiling built into the design", not "no provider rules".

## Two principles (these matter most)

1. **Work with the real-world rules. Do not break them.** Providers, laws and platforms all have rules. We find every rule we can, then design around it. The more rules we know, the better the design. We do not fight providers and we do not break into anything.
2. **Soft limit, not hard limit.** Prefer setups whose limit can be pushed (by earning trust, adding resources, or asking the provider) over setups with a fixed ceiling.

## Constraint

- **No money right now.** Every option must work at zero cost today. Paid options only count as a later way to push the limit.
- Constraints will not disappear as volume grows, so the design has to keep working under them.

## Method

- Research runs in GitHub Actions. A real browser (Playwright) loads public pages, so plain fetches are not blocked.
- If a page shows a CAPTCHA or a block, the script records that and moves on. It does not bypass it.
- Findings go to `research/rules-log.md` (rules) and `research/results/` (raw extracts with source URLs).
- What to look up is in `research/queries.json`. Add more and push to re-run.

## Questions the research must answer

- What are the rules of each sending route (limits, verification, content, consent)?
- Which limits are soft, and exactly how is each one pushed?
- What is free today, and what can be pushed without paying?
- What laws apply (CAN-SPAM, GDPR, Nigeria data protection) and what do they require?
- What do Render, Vercel and GitHub Actions allow for this kind of workload?
