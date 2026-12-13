# Background processing and MVP hosting model

## MVP architecture (no paid infrastructure required)

- The MVP runs on one normal Render Free Web Service for the HTTP app, API and browser-assisted foreground processing.
- Neon Postgres is the durable source of truth and queue. Pending operations, per-recipient attempts, quotas, suppression and audit records must survive process restarts and Render sleep.
- When an authenticated user opens the app, the browser discovers resumable operations and asks the web service to process bounded batches. It continues polling/resuming while the user keeps the app open and the session remains valid.
- If the browser closes, loses connectivity, or Render sleeps, processing pauses. No in-memory queue state is authoritative. On the next authenticated visit, the browser resumes eligible work from Neon.
- Free web services may spin down after 15 minutes without inbound traffic and can take time to wake. Do not promise exact wake-up times or background completion while the browser is closed.
- Every resume path must reuse the existing database claim/lease, daily quota, cancellation, suppression and unknown-outcome safeguards. A lease that expires during an ambiguous provider submission becomes unknown; never blindly resend it.
- The UI must distinguish queued, processing, paused/waiting-for-app, completed, partial, failed and unknown states. Explain that closing the app or service sleep pauses foreground execution and that work resumes when the app is opened again.
- The public demo remains read-only and must never execute queued work or call Brevo.

## Optional paid reliability upgrade

- Keep src/worker.ts as a separate deployable Render Background Worker entrypoint.
- A customer who needs continuous processing while the browser is closed can choose a paid always-on web service and/or a Background Worker later.
- The worker polls send_operations in Neon Postgres and calls DurableBulkExecutionService.processRunnableOperations.
- Postgres remains the queue and source of truth. claimNextAttempt serializes per-occurrence work, daily quota reservations are atomic, and lease expiry becomes unknown rather than blindly resending. No Redis/Key Value queue or local disk is required for the current workload.
- The worker uses the same test-only Brevo recipient allowlist. It is idle unless BREVO_TEST_SENDS_ENABLED=true and the allowlist is non-empty. The production send gate is separate and live sending remains disabled.
- The worker can be scaled to multiple instances later; database claims and leases coordinate work. Start with one instance.
- The optional worker must use the same code, schema and safety contracts as browser-assisted execution. It is an execution-mode upgrade, not an application redesign.

## Optional Render Background Worker configuration

- Service type: Background Worker (not Web Service or Cron Job).
- Repository: REMAREMA6/simple-mailer.
- Branch: the approved production release branch, not the developer/staging branch.
- Region: Frankfurt, matching the web service.
- Build command: npm install --include=dev && npm run build.
- Start command: npm run worker.
- Health: worker emits structured bulk_worker_started, poll, batch, error and stopped log events; it does not expose an HTTP port.

## Worker environment

- DATABASE_URL: production Neon branch connection string (secret).
- BREVO_API_KEY: Brevo API key (secret).
- APP_BASE_URL: HTTPS URL of the web service; used to generate unsubscribe links.
- BREVO_TEST_SENDS_ENABLED: keep false/unset until a restricted test is explicitly approved.
- BREVO_TEST_RECIPIENT_ALLOWLIST: keep absent/empty until an explicit test recipient is configured.
- BREVO_DAILY_SEND_LIMIT: default 100 (software-side conservative cap).
- BULK_WORKER_POLL_MS: default 5000.
- BULK_WORKER_BATCH_LIMIT: default 100.
- BULK_WORKER_OPERATION_LIMIT: default 10.
- BULK_WORKER_ID: optional stable worker identifier; otherwise generated at process start.

## Cost and approval

No paid Render service or worker is required to build, demonstrate or accept the MVP. The current web service remains on the Free plan. Do not provision or upgrade paid infrastructure as part of MVP work.

Paid always-on compute is an optional customer-approved reliability tier for continuous background processing and reduced cold-start/sleep constraints. Obtain explicit approval for recurring costs before creating or upgrading any paid resource. Do not make paid hosting a dependency of the MVP, test-address sending, unsubscribe, webhook or application acceptance.

## Platform behaviour

Render Free web services can spin down after 15 minutes without inbound traffic and may take time to wake. The browser-assisted execution model must tolerate this: durable state remains in Neon, in-flight claims use leases, ambiguous submissions become unknown, and the next active browser session resumes only work that is safe to resume. The app should show a reconnecting/waking state rather than interpreting a cold start as data loss.

No guarantee of exact 15-minute shutdown or wake duration should be exposed as an application promise; platform scheduling and cold-start timing can vary.

## Official references

- Render compute pricing: https://render.com/pricing
- Render free instance limitations: https://render.com/docs/free
- Render background workers: https://render.com/docs/background-workers
- Render persistent disks: https://render.com/docs/disks