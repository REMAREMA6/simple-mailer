import { appendFileSync } from "node:fs";
import nodemailer from "nodemailer";

const siteUrl = new URL(process.env.SITE_URL ?? "");
if (siteUrl.protocol !== "https:" || !(siteUrl.hostname === "simple-mailer-vercel.vercel.app" || siteUrl.hostname.endsWith(".vercel.app"))) {
  throw new Error("The site URL must be a trusted HTTPS Vercel deployment.");
}
const baseUrl = siteUrl.origin;
const batchId = process.env.BATCH_ID ?? "";
const batchToken = process.env.BATCH_TOKEN ?? "";
if (!/^[0-9a-f-]{36}$/i.test(batchId) || batchToken.length < 32) {
  throw new Error("A valid batch hand-off is required.");
}
console.log("::add-mask::" + batchToken);

async function post(path, token, body = {}) {
  const response = await fetch(baseUrl + path, {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + token,
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof payload.error === "string" ? payload.error : `Site hand-off failed (HTTP ${response.status}).`);
  }
  return payload;
}

let handoff;
try {
  handoff = await post("/api/internal/github-runner/batches/" + batchId + "/claim", batchToken);
} catch (error) {
  throw new Error(error instanceof Error ? error.message : "Unable to claim the sending batch.");
}
if (handoff.batchId !== batchId || !handoff.sessionToken || !handoff.sender || !Array.isArray(handoff.messages)) {
  throw new Error("The site returned an invalid sending batch.");
}
console.log("::add-mask::" + handoff.sessionToken);
if (process.env.GITHUB_ENV) appendFileSync(process.env.GITHUB_ENV, "RUNNER_SESSION_TOKEN=" + handoff.sessionToken + "\n", { mode: 0o600 });
console.log("Claimed batch " + batchId + " with " + handoff.messages.length + " recipient(s).");

const transport = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 587,
  secure: false,
  requireTLS: true,
  auth: { user: handoff.sender.email, pass: handoff.sender.appPassword },
  tls: { minVersion: "TLSv1.2" },
  connectionTimeout: 20000,
  greetingTimeout: 20000,
  socketTimeout: 30000
});

const outcomes = [];
try {
  for (const message of handoff.messages) {
    try {
      const result = await transport.sendMail({
        from: { name: handoff.sender.displayName, address: handoff.sender.email },
        to: message.to,
        replyTo: handoff.sender.replyTo,
        subject: message.subject,
        text: message.text,
        html: message.html
      });
      outcomes.push({ attemptId: message.attemptId, state: "accepted", providerMessageId: result.messageId ?? null });
    } catch {
      outcomes.push({
        attemptId: message.attemptId,
        state: "unknown",
        providerMessageId: null,
        reason: "Gmail SMTP did not confirm the message outcome; reconcile before retrying."
      });
    }
  }
} finally {
  transport.close();
}

await post("/api/internal/github-runner/batches/" + batchId + "/report", handoff.sessionToken, { outcomes });
console.log("Batch outcomes reported to the site: " + outcomes.length + ".");
