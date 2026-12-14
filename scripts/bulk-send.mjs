// Bulk send through Brevo from GitHub Actions. One separate message per recipient (no CC/BCC).
// Recipients and message are read from the event file, not step env vars:
// GitHub prints step env vars in the run log, and this repository is public.
import { appendFileSync, readFileSync } from "node:fs";

const event = process.env.GITHUB_EVENT_PATH ? JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8")) : {};
const env = { ...process.env };
for (const key of ["recipients", "subject", "message", "sender_email", "sender_name", "reply_to"]) {
  if (event.inputs?.[key] !== undefined) env[key.toUpperCase()] = String(event.inputs[key]);
}
const apiKey = env.BREVO_API_KEY?.trim();
const dryRun = env.DRY_RUN === "true";
const subject = (env.SUBJECT ?? "").trim();
const message = (env.MESSAGE ?? "").replace(/\\n/g, "\n").trim();
const senderName = (env.SENDER_NAME ?? "").trim() || "Simple Mailer";
const EMAIL = /^[^\s@,;<>()"]+@[^\s@,;<>()"]+\.[^\s@,;<>()"]{2,}$/;

const fail = (text) => { console.error(`::error::${text}`); process.exit(1); };
const mask = (email) => email.replace(/^(.).*(@.*)$/, "$1***$2");
const summary = (text) => { if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, text + "\n"); };

if (!apiKey && !dryRun) fail("BREVO_API_KEY secret is missing.");
if (!subject || subject.length > 255) fail("Subject must be 1-255 characters.");
if (!message) fail("Message is empty.");

const seen = new Set();
const invalid = [];
const recipients = [];
for (const raw of (env.RECIPIENTS ?? "").split(/[\s,;]+/)) {
  const email = raw.trim().toLowerCase();
  if (!email) continue;
  if (!EMAIL.test(email)) { invalid.push("skipped"); continue; }
  if (seen.has(email)) continue;
  seen.add(email);
  recipients.push(email);
}
if (recipients.length === 0) fail("No valid recipient addresses.");
if (recipients.length > 5000) fail("Too many recipients (max 5000).");
console.log(`Recipients: ${recipients.length} valid, ${invalid.length} invalid skipped.`);

const headers = { accept: "application/json", "content-type": "application/json", "api-key": apiKey ?? "" };

let senderEmail = (env.SENDER_EMAIL ?? "").trim().toLowerCase();
if (!senderEmail && !dryRun) {
  const response = await fetch("https://api.brevo.com/v3/senders", { headers });
  if (!response.ok) fail(`Could not list Brevo senders (HTTP ${response.status}).`);
  const body = await response.json();
  const active = (body.senders ?? []).find((sender) => sender.active === true);
  if (!active) fail("No active Brevo sender. Set the sender_email input to a verified sender.");
  senderEmail = String(active.email).toLowerCase();
}
const replyTo = (env.REPLY_TO ?? "").trim().toLowerCase() || senderEmail;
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
