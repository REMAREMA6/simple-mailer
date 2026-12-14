// Bulk send through Brevo from GitHub Actions. One separate message per recipient (no CC/BCC).
// Dispatch inputs are read from the runner event file and never echoed into step environment logs.
import { appendFileSync, readFileSync } from "node:fs";

const env = process.env;
const fail = (text) => { console.error(`::error::${text}`); process.exit(1); };

// Workflow-dispatch inputs live in the runner event file. Do not map recipients,
// message content or sender addresses into step env: GitHub prints step env in logs.
const eventPath = env.GITHUB_EVENT_PATH;
if (!eventPath) fail("This sender must be started from the GitHub Actions workflow.");
let inputs;
try {
  const event = JSON.parse(readFileSync(eventPath, "utf8"));
  inputs = event.inputs;
} catch {
  fail("The workflow input payload could not be read.");
}
if (!inputs || typeof inputs !== "object") fail("Workflow inputs are missing.");

const apiKey = env.BREVO_API_KEY?.trim();
const dryRun = inputs.dry_run === true || inputs.dry_run === "true";
const subject = (inputs.subject ?? "").trim();
const message = (inputs.message ?? "").replace(/\\n/g, "\n").trim();
const senderName = (inputs.sender_name ?? "").trim() || "Simple Mailer";
const EMAIL = /^[^\s@,;<>()"]+@[^\s@,;<>()"]+\.[^\s@,;<>()"]{2,}$/;
const mask = (email) => email.replace(/^(.).*(@.*)$/, "$1***$2");
const summary = (text) => { if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, text + "\n"); };

if (!apiKey && !dryRun) fail("BREVO_API_KEY secret is missing.");
if (!subject || subject.length > 255) fail("Subject must be 1-255 characters.");
if (!message) fail("Message is empty.");

const seen = new Set();
const invalid = [];
const recipients = [];
for (const raw of (inputs.recipients ?? "").split(/[\s,;]+/)) {
  const email = raw.trim().toLowerCase();
  if (!email) continue;
  if (!EMAIL.test(email)) { invalid.push(email); continue; }
  if (seen.has(email)) continue;
  seen.add(email);
  recipients.push(email);
}
if (recipients.length === 0) fail("No valid recipient addresses.");
if (recipients.length > 5000) fail("Too many recipients (max 5000).");
console.log(`Recipients: ${recipients.length} valid, ${invalid.length} invalid skipped.`);

const headers = { accept: "application/json", "content-type": "application/json", "api-key": apiKey ?? "" };

let senderEmail = (inputs.sender_email ?? "").trim().toLowerCase();
if (!senderEmail && !dryRun) {
  const response = await fetch("https://api.brevo.com/v3/senders", { headers });
  if (!response.ok) fail(`Could not list Brevo senders (HTTP ${response.status}).`);
  const body = await response.json();
  const active = (body.senders ?? []).find((sender) => sender.active === true);
  if (!active) fail("No active Brevo sender. Set the sender_email input to a verified sender.");
  senderEmail = String(active.email).toLowerCase();
}
const replyTo = (inputs.reply_to ?? "").trim().toLowerCase() || senderEmail;
console.log(`Sender: ${senderEmail ? mask(senderEmail) : "(dry run)"}`);

if (dryRun) {
  console.log("Dry run: nothing sent.");
  summary(`### Dry run\n${recipients.length} valid recipient(s), ${invalid.length} invalid. Nothing was sent.`);
  process.exit(0);
}

let accepted = 0;
let failed = 0;
const lines = [];
for (const email of recipients) {
  const payload = {
    sender: { email: senderEmail, name: senderName },
    to: [{ email }],
    replyTo: { email: replyTo },
    subject,
    textContent: message
  };
  let line;
  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", headers, body: JSON.stringify(payload) });
    if (response.ok) { accepted += 1; line = `accepted  ${mask(email)}`; }
    else { failed += 1; line = `failed    ${mask(email)} (HTTP ${response.status})`; }
  } catch {
    failed += 1;
    line = `unknown   ${mask(email)} (network error, not retried)`;
  }
  console.log(line);
  lines.push(line);
  await new Promise((resolve) => setTimeout(resolve, 150));
}

summary(`### Bulk send\nAccepted by Brevo: **${accepted}** · Failed/unknown: **${failed}** · Invalid skipped: **${invalid.length}**\n\n\`\`\`\n${lines.join("\n")}\n\`\`\`\nAccepted means Brevo took the message, not that it was delivered.`);
if (failed > 0) process.exit(1);
