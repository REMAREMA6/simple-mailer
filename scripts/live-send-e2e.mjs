import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

const baseUrl = (process.env.BASE_URL || "").replace(/\/$/, "");
const appEmail = process.env.APP_EMAIL || "";
const appPassword = process.env.APP_PASSWORD || "";
const recipient = "mifedike@gmail.com";
const runId = process.env.GITHUB_RUN_ID || String(Date.now());
const subject = `Simple Mailer live delivery verification #${runId}`;
const body = [
  "This is a live email delivery verification sent through the Simple Mailer website.",
  "The browser test signed in, composed this message, reviewed it, and pressed Send.",
  `GitHub Actions run: ${runId}`,
  "Please confirm that this message arrived."
].join("\n");

assert.ok(baseUrl.startsWith("https://"), "BASE_URL must be an HTTPS deployment URL.");
assert.ok(appEmail, "APP_EMAIL repository secret is missing.");
assert.ok(appPassword, "APP_PASSWORD repository secret is missing.");
const expectedSha = process.env.EXPECTED_DEPLOY_SHA || "";
assert.ok(expectedSha, "EXPECTED_DEPLOY_SHA was not supplied by the workflow run.");

await mkdir("artifacts", { recursive: true });
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

try {
  let deploymentReady = false;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const healthResponse = await page.context().request.get(baseUrl + "/health", { timeout: 10000 });
      if (healthResponse.status() === 200) {
        const health = await healthResponse.json();
        if (health.commit === expectedSha) { deploymentReady = true; break; }
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  assert.equal(deploymentReady, true, "Vercel did not serve the exact GitHub-checked commit within five minutes.");

  const loginResponse = await page.goto(`${baseUrl}/login`, { waitUntil: "domcontentloaded", timeout: 60000 });
  assert.equal(loginResponse?.status(), 200, "The deployed login page did not return HTTP 200.");
  await page.locator("#email").fill(appEmail);
  await page.locator("#password").fill(appPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => url.pathname === "/", { timeout: 45000 });
  await page.waitForLoadState("domcontentloaded");
  await new Promise((resolve) => setTimeout(resolve, 500));
  const afterLoginUrl = page.url();
  const afterLoginBody = (await page.locator("body").innerText().catch(() => "")).slice(0, 500);
  const authCookies = await page.context().cookies(baseUrl);
  const hasSessionCookie = authCookies.some((cookie) => cookie.name === "simple_mailer_session");
  const sessionResponse = await page.context().request.get(baseUrl + "/auth/session");
  const sessionBody = (await sessionResponse.text()).slice(0, 300);
  console.log("LOGIN_DIAGNOSTICS url=" + afterLoginUrl + " sessionCookie=" + hasSessionCookie + " sessionHTTP=" + sessionResponse.status() + " sessionBody=" + sessionBody + " pageBody=" + afterLoginBody.replace(/\s+/g, " "));
  await page.screenshot({ path: "artifacts/after-login.png", fullPage: true });
  assert.equal(sessionResponse.status(), 200, "The app did not retain the login session.");
  await page.getByRole("link", { name: "Compose" }).waitFor({ state: "visible", timeout: 10000 });

  await page.getByRole("link", { name: "Compose" }).click();
  await page.waitForURL((url) => url.pathname === "/compose", { timeout: 30000 });
  await page.locator("#recipient-email").waitFor({ state: "visible" });
  await page.locator("#recipient-email").fill(recipient);
  await page.locator("#subject").fill(subject);
  await page.locator("#body-text").fill(body);
  let replyTo = await page.locator("#reply-to").inputValue();
  if (!replyTo) {
    const senderContext = await page.locator("#sender-context").innerText();
    const senderEmail = senderContext.match(/<([^>]+)>/)?.[1];
    assert.ok(senderEmail, "Gmail sender profile is incomplete; set From email and Reply-To in Gmail settings.");
    replyTo = senderEmail;
    await page.locator("#reply-to").fill(replyTo);
  }
  await page.screenshot({ path: "artifacts/compose.png", fullPage: true });

  await page.getByRole("button", { name: "Review & Send" }).click();
  await page.locator("#review-modal").waitFor({ state: "visible", timeout: 30000 });
  await page.waitForFunction(() => {
    const status = document.querySelector("#preview-status")?.textContent?.trim();
    return status && status !== "Loading" && status !== "Checking";
  }, null, { timeout: 30000 });
  const previewStatus = (await page.locator("#preview-status").innerText()).trim();
  const previewRecipient = (await page.locator("#preview-recipients").innerText()).trim();
  const blockedReason = (await page.locator("#preview-blocked").innerText()).trim();
  assert.equal(previewRecipient, recipient, `Review screen recipient mismatch: ${previewRecipient}`);
  await page.screenshot({ path: "artifacts/review.png", fullPage: true });
  assert.equal(previewStatus, "Ready to send", `Review blocked the send: ${previewStatus}. ${blockedReason}`);
  assert.equal(await page.locator("#send-emails").isEnabled(), true, "Send button is disabled on the review screen.");

  await page.locator("#send-emails").click();
  await page.waitForFunction(() => {
    const title = document.querySelector("#send-progress-title")?.textContent?.trim() || "";
    return ["Sending complete", "Completed with exceptions", "Sending failed"].includes(title);
  }, null, { timeout: 240000 });
  await page.screenshot({ path: "artifacts/send-result.png", fullPage: true });

  const resultTitle = (await page.locator("#send-progress-title").innerText()).trim();
  const resultStats = (await page.locator("#send-progress-stats").innerText()).trim();
  const resultSummary = (await page.locator("#send-progress-summary").innerText()).trim();
  const resultIssues = (await page.locator("#send-progress-issues").innerText()).trim();
  assert.equal(resultTitle, "Sending complete", `Send did not complete: ${resultTitle}. ${resultSummary}`);
  assert.match(resultStats, /^1 accepted\s*·/, `Provider did not accept the message: ${resultStats}`);
  assert.match(resultStats, /0 failed\s*·/);
  assert.match(resultStats, /0 unknown\s*·/);
  const operationId = await page.evaluate(() => localStorage.getItem("simple-mailer:compose-operation:v1"));
  assert.ok(operationId, "The browser did not retain the created operation ID.");
  const operationResponse = await page.context().request.get(baseUrl + "/api/send-operations/" + encodeURIComponent(operationId));
  assert.equal(operationResponse.status(), 200, "The saved operation could not be read back from the app.");
  const operation = await operationResponse.json();
  assert.equal(operation.status, "completed");
  assert.equal(operation.recipients?.length, 1);
  assert.equal(operation.recipients[0].email.toLowerCase(), recipient);
  assert.equal(operation.recipients[0].status, "accepted");
  console.log("LIVE_SEND_ACCEPTED recipient=" + recipient + " operation=" + operationId + " providerMessageId=" + (operation.recipients[0].providerMessageId || "unavailable") + " stats=" + resultStats);
  console.log("Screenshots saved: artifacts/compose.png, artifacts/review.png, artifacts/send-result.png");
} finally {
  await browser.close();
}
