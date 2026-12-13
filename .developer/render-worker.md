# Render background worker deployment plan

## Architecture

- Keep the existing web service for HTTP/API/UI.
- Add one separate Render Background Worker for durable bulk processing. It polls `send_operations` in Neon Postgres and calls `DurableBulkExecutionService.processRunnableOperations`.
- Postgres is the queue and source of truth. `claimNextAttempt` serializes per-occurrence work, daily quota reservations are atomic, and lease expiry becomes `unknown` rather than blindly resending. No Redis/Key Value queue or local disk is required for the current workload.
- The worker uses the same test-only Brevo recipient allowlist. It is idle unless `BREVO_TEST_SENDS_ENABLED=true` and the allowlist is non-empty. The production send gate is separate and live sending remains disabled.
- The worker can be scaled to multiple instances later; database claims and leases coordinate work. Start with one instance.

## Render service configuration

- Service type: Background Worker (not Web Service or Cron Job).
- Repository: `REMAREMA6/simple-mailer`.
- Branch: `developer/simple-mailer-workspace` for staging only.
- Region: Frankfurt, matching the current staging web service.
- Build command: `npm install --include=dev && npm run build`.
- Start command: `npm run worker`.
- Health: worker emits structured `bulk_worker_started`, poll, batch, error and stopped log events; it does not expose an HTTP port.

## Environment

- `DATABASE_URL`: isolated Neon branch connection string (secret).
- `BREVO_API_KEY`: Brevo API key (secret).
- `APP_BASE_URL`: HTTPS URL of the web service; used to generate unsubscribe links.
- `BREVO_TEST_SENDS_ENABLED`: keep `false`/unset until a restricted test is explicitly approved.
- `BREVO_TEST_RECIPIENT_ALLOWLIST`: keep absent/empty until an explicit test recipient is configured.
- `BREVO_DAILY_SEND_LIMIT`: default `100` (software-side conservative cap).
- `BULK_WORKER_POLL_MS`: default `5000`.
- `BULK_WORKER_BATCH_LIMIT`: default `100`.
- `BULK_WORKER_OPERATION_LIMIT`: default `10`.
- `BULK_WORKER_ID`: optional stable worker identifier; otherwise generated at process start.

## Cost and approval

Render's current pricing page lists the smallest paid compute instance (0.5 CPU, 512 MB) at **US$7/month per service**. Background workers do not have a Free compute plan. A production always-on web service plus one worker would therefore start at approximately **US$14/month** in compute, before tax or any optional add-ons. The current staging web service remains Free and is not changed by this plan.

Render Free web services spin down after 15 minutes without inbound traffic and can take about one minute to wake. Render documents paid compute as not spinning down. Free web services also do not support persistent disks; none is needed here because queue and operation state live in Neon Postgres.

**Do not create or upgrade this worker until the owner explicitly approves the recurring cost.** No Render worker service has been created and no paid resource has been provisioned.

## Official references

- Render compute pricing: https://render.com/pricing
- Render free instance limitations: https://render.com/docs/free
- Render background workers: https://render.com/docs/background-workers
- Render persistent disks: https://render.com/docs/disks
