import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";

const baseUrl = (process.env.BASE_URL || "").replace(/\/$/, "");
const appEmail = process.env.APP_EMAIL || "";
const appPassword = process.env.APP_PASSWORD || "";
const expectedDeploySha = process.env.EXPECTED_DEPLOY_SHA || "";
const recipientEmail = process.env.TEST_RECIPIENT || "mifedike@gmail.com";
const subject = "Simple Mailer live UI send test";
const bodyText = [
  "This is a real end-to-end test of Simple Mailer.",
  "",
  "The message was composed in the live website, reviewed, and sent using the Send button.",
  "No action is required; this confirms the live send flow."
].join("\n");

assert.ok(baseUrl.startsWith("https://"), "BASE_URL must be an HTTPS deployment URL.");
assert.ok(appEmail, "APP_EMAIL repository secret is missing.");
assert.ok(appPassword, "APP_PASSWORD repository secret is missing.");
assert.ok(expectedDeploySha, "EXPECTED_DEPLOY_SHA was not supplied.");

await mkdir("artifacts", { recursive: true });
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const diagnostics = [];
const record = (event, details = {}) => {
  const entry = { at: new Date().toISOString(), event, ...details };
  diagnostics.push(entry);
  console.log("E2E_DIAGNOSTIC " + JSON.stringify(entry));
};
page.on("console", (message) => {
  if (message.type() === "error") record("browser_console_error", { message: message.text() });
});
page.on("pageerror", (error) => record("browser_page_error", { message: error.message }));
page.on("requestfailed", (request) => record("request_failed", {
  method: request.method(), url: request.url(), error: request.failure()?.errorText || "unknown"
}));
page.on("response", async (response) => {
  const url = new URL(response.url());
  if (url.pathname.startsWith("/api/") && (
    url.pathname.includes("send-operations") || url.pathname.includes("github-runner")
  )) {
    let responseBody = "";
    try { responseBody = (await response.text()).slice(0, 4000); } catch {}
    record("api_response", {
      method: response.request().method(), path: url.pathname,
      status: response.status(), body: responseBody
    });
  }
});

try {
  let deploymentReady = false;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await page.request.get(baseUrl + "/health", { timeout: 10000 });
      if (response.status() === 200) {
        const health = await response.json();
        if (health.commit === expectedDeploySha) {
          deploymentReady = true;
          break;
        }
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  assert.equal(deploymentReady, true, "Vercel did not serve this exact GitHub commit within five minutes.");

  const loginResponse = await page.goto(baseUrl + "/login", { waitUntil: "domcontentloaded", timeout: 60000 });
  assert.equal(loginResponse?.status(), 200, "The live login page did not return HTTP 200.");
  await page.locator("#email").fill(appEmail);
  await page.locator("#password").fill(appPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => url.pathname === "/", { timeout: 45000 });

  await page.goto(baseUrl + "/compose", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.locator("#sender-context").waitFor({ state: "visible", timeout: 30000 });

  const contextResponse = await page.request.get(baseUrl + "/api/composition/context");
  assert.equal(contextResponse.status(), 200, "Could not load the signed-in composition context.");
  const context = await contextResponse.json();
  assert.equal(context.sendEnabled, true, "Sending is disabled in this live environment.");
  const sender = context.sender ?? {};
  assert.ok(sender.sender_email, "The live sender address is not configured.");
  const replyTo = sender.reply_to_email || sender.sender_email;

  const gmailResponse = await page.request.get(baseUrl + "/api/gmail/connection");
  assert.equal(gmailResponse.status(), 200, "Could not read the Gmail connection status.");
  const gmail = await gmailResponse.json();
  assert.equal(gmail.connected, true, "The sender's Gmail account is not connected.");
  assert.equal(String(gmail.email || "").toLowerCase(), String(sender.sender_email).toLowerCase(),
    "The connected Gmail account does not match the configured From address.");

  await page.locator("#recipient-email").fill(recipientEmail);
  await page.locator("#reply-to").fill(replyTo);
  await page.locator("#subject").fill(subject);
  await page.locator("#body-text").fill(bodyText);
  await page.screenshot({ path: "artifacts/compose-before-review.png", fullPage: true });

  await page.getByRole("button", { name: "Review & Send" }).click();
  await page.waitForFunction(() => document.querySelector("#review-modal")?.open === true, { timeout: 30000 });
  const previewStatus = (await page.locator("#preview-status").innerText()).trim();
  assert.equal(previewStatus, "Ready to send", "The reviewed email is not sendable: " + previewStatus);
  assert.equal((await page.locator("#preview-count").innerText()).trim(), "1", "The preview must contain exactly one recipient.");
  assert.match(await page.locator("#preview-recipients").innerText(), new RegExp(recipientEmail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
  assert.equal((await page.locator("#preview-subject").innerText()).trim(), subject);
  await page.screenshot({ path: "artifacts/review-confirmation.png", fullPage: true });

  const sendButton = page.locator("#send-emails");
  await sendButton.waitFor({ state: "visible" });
  assert.equal(await sendButton.isEnabled(), true, "The final Send button is disabled.");

  // The app's real contract is the POST /api/send-operations JSON response.
  // Its UI summary intentionally does not print the operation UUID.
  const sendResponsePromise = page.waitForResponse((response) =>
    new URL(response.url()).pathname === "/api/send-operations" &&
    response.request().method() === "POST", { timeout: 60000 });
  record("send_button_click", { recipient: recipientEmail, subject });
  await sendButton.click();
  const sendResponse = await sendResponsePromise;
  const sendPayloadText = await sendResponse.text();
  let sendPayload;
  try { sendPayload = JSON.parse(sendPayloadText); } catch {
    throw new Error("POST /api/send-operations returned non-JSON: " + sendPayloadText.slice(0, 1000));
  }
  record("send_api_result", { httpStatus: sendResponse.status(), payload: sendPayload });
  assert.equal(sendResponse.status(), 202,
    "The app did not queue the send operation: HTTP " + sendResponse.status() + " " + JSON.stringify(sendPayload));
  const operationId = sendPayload.operationId;
  assert.match(operationId || "", /^[0-9a-f-]{36}$/i, "The app did not return a valid operationId.");
  assert.equal(sendPayload.dispatch, "queued", "The app did not confirm that its GitHub runner was queued.");
  await page.locator("#send-progress-panel").waitFor({ state: "visible", timeout: 15000 });
  record("ui_progress_after_send", {
    summary: await page.locator("#send-progress-summary").innerText().catch(() => ""),
    result: await page.locator("#send-result").innerText().catch(() => "")
  });

  let finalOperation;
  let accepted = false;
  let previousState = "";
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const response = await page.request.get(baseUrl + "/api/send-operations/" + operationId);
    const responseText = await response.text();
    assert.equal(response.status(), 200, "Operation status endpoint failed: HTTP " + response.status() + " " + responseText.slice(0, 1000));
    finalOperation = JSON.parse(responseText);
    const recipient = finalOperation.recipients?.find((item) => item.email?.toLowerCase() === recipientEmail.toLowerCase());
    const state = JSON.stringify({
      operationStatus: finalOperation.status,
      recipientStatus: recipient?.status ?? "missing",
      providerMessageId: recipient?.providerMessageId ?? null,
      failureReason: recipient?.failureReason ?? null,
      progress: finalOperation.progress ?? {}
    });
    if (state !== previousState) {
      record("persisted_operation_state", { operationId, ...JSON.parse(state) });
      previousState = state;
      await writeFile("artifacts/operation-latest.json", JSON.stringify(finalOperation, null, 2));
    }
    if (recipient?.status === "accepted") {
      accepted = true;
      if (finalOperation.status === "completed") break;
    }
    if (recipient && ["failed", "unknown", "not_attempted", "bounced"].includes(recipient.status)) {
      throw new Error("Persisted recipient status is " + recipient.status + ": " + (recipient.failureReason || "no provider reason"));
    }
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  assert.equal(accepted, true, "Gmail did not report provider acceptance within five minutes.");
  assert.equal(finalOperation.status, "completed", "The send operation did not complete.");

  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Send history" }).click();
  await page.waitForURL((url) => url.pathname === "/history", { timeout: 30000 });
  await page.waitForFunction(() => typeof window.loadDetails === "function");
  await page.evaluate((id) => window.loadDetails(id), operationId);
  await page.locator("#detail").waitFor({ state: "visible", timeout: 15000 });
  const details = await page.locator("#recipients").innerText();
  assert.match(details, /mifedike@gmail\.com/i);
  assert.match(details, /accepted/i);
  await page.screenshot({ path: "artifacts/send-history-accepted.png", fullPage: true });

  const acceptedRecipient = finalOperation.recipients.find((item) => item.email?.toLowerCase() === recipientEmail.toLowerCase());
  console.log("LIVE_UI_SEND_ACCEPTED " + JSON.stringify({
    recipient: recipientEmail,
    subject,
    operationId,
    providerMessageId: acceptedRecipient.providerMessageId || "unavailable"
  }));
} finally {
  await writeFile("artifacts/e2e-diagnostics.json", JSON.stringify(diagnostics, null, 2));
  if (process.exitCode) {
    await page.screenshot({ path: "artifacts/failure-state.png", fullPage: true }).catch(() => {});
  }
  await browser.close();
}
