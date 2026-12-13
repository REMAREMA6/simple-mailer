# O-011 — Render deployment

## Target service

- Render web service: `simple-mailer`
- Runtime: Node.js 22.19.0
- Region: Frankfurt, matching the Neon project in `aws-eu-central-1`
- Compute plan: `0.5c-512mb` (legacy name: Starter), 0.5 CPU / 512 MB RAM
- Current published compute price: **$7/month per instance**, prorated by the second. The plan provides 0.5 CPU and 512 MB RAM. Paid web services do not spin down due to inactivity; free web services can spin down after 15 minutes without traffic.
- Workspace plan: Hobby is $0/month; compute charges are separate.
- Background worker capability: Render supports continuously running background workers on the same `0.5c-512mb` plan. A separate worker instance would add its own compute charge (currently $7/month). Do not create it until O-007 implements the durable worker; the queue state must remain in Neon.
- Render's service filesystem is ephemeral. Do not store application data, queue state or send progress in process memory or local files; Neon remains the durable source of truth.
- Health check: `GET /health`
- Build: `npm install --include=dev && npm run build`
- Start: `npm start`
- Auto-deploy: only after GitHub checks pass; source/build filters prevent documentation-only commits from deploying.
- Database: existing Neon project only. Do not create a Render Postgres database.

Sources:
- Render compute plans and plan IDs: https://render.com/docs/compute-plans
- Render pricing: https://render.com/pricing
- Render Blueprint reference: https://render.com/docs/blueprint-spec
- Health checks: https://render.com/docs/health-checks
- Background workers: https://render.com/docs/background-workers
- Free vs paid spin-down behaviour: https://render.com/docs/faq
- Environment variables and secrets: https://render.com/docs/configure-environment-variables

## Initial Blueprint setup

1. Connect the Render app/integration to the Render workspace.
2. In Render, create a new Blueprint from repository `REMAREMA6/simple-mailer`.
3. Select branch `developer/simple-mailer-workspace` and Blueprint file `render.yaml`.
4. Supply `DATABASE_URL` using the Neon project's pooled PostgreSQL connection string. Do not use the Neon API key as the database URL.
5. Supply `BREVO_API_KEY` as a server-only secret. The sender verification screen uses it to read Brevo domain and sender status; no key is sent to the browser.
6. Render generates `RATE_LIMIT_PEPPER`, `ACCOUNT_BOOTSTRAP_TOKEN`, and `BREVO_WEBHOOK_BEARER_TOKEN`. Do not copy their values into GitHub or repository files.
7. Deploy and confirm the service's `/health` check passes.

## One-time owner account bootstrap

Do not seed a placeholder owner. After the service is deployed, the owner must provide the intended account email and initial password through temporary Render environment variables `ACCOUNT_EMAIL` and `ACCOUNT_PASSWORD`. Run the compiled CLI in the Render shell:

```sh
BOOTSTRAP_TOKEN="$ACCOUNT_BOOTSTRAP_TOKEN" npm run bootstrap:account
```

The script checks the one-time token, takes a transaction advisory lock, refuses to run if any account exists, hashes the password with Argon2id, writes an audit event, and commits atomically. Remove `ACCOUNT_EMAIL`, `ACCOUNT_PASSWORD`, and `ACCOUNT_BOOTSTRAP_TOKEN` from the Render service after success. Never paste credentials into GitHub issues or commits.

## Webhook secret

The generated `BREVO_WEBHOOK_BEARER_TOKEN` is a server-held secret. When O-009 registers the Brevo webhook, configure its Authorization Bearer header with this value. The webhook fails closed if the token is missing or invalid.

## Current blocker

A Render service has not yet been created. The Render integration must be connected by the owner before the service can be provisioned. The Blueprint and validation workflow are prepared in this branch.
