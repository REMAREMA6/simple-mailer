import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

const baseUrl = (process.env.BASE_URL || "").replace(/\/$/, "");
const appEmail = process.env.APP_EMAIL || "";
const appPassword = process.env.APP_PASSWORD || "";
const expectedDeploySha = process.env.EXPECTED_DEPLOY_SHA || "";
const operationId = "e8effa43-ee1a-4759-9af9-fc9c34f911c5";
const expectedSubject = "Introduction and Opportunity to Connect";
const recipient = "mifedike@gmail.com";

assert.ok(baseUrl.startsWith("https://"), "BASE_URL must be an HTTPS deployment URL.");
assert.ok(appEmail, "APP_EMAIL repository secret is missing.");
assert.ok(appPassword, "APP_PASSWORD repository secret is missing.");
assert.ok(expectedDeploySha, "EXPECTED_DEPLOY_SHA was not supplied by the workflow run.");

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
        if (health.commit === expectedDeploySha) { deploymentReady = true; break; }
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  assert.equal(deploymentReady, true, "Vercel did not serve the exact GitHub-checked commit within five minutes.");

  const loginResponse = await page.goto(baseUrl + "/login", { waitUntil: "domcontentloaded", timeout: 60000 });
  assert.equal(loginResponse?.status(), 200, "The deployed login page did not return HTTP 200.");
  await page.locator("#email").fill(appEmail);
  await page.locator("#password").fill(appPassword);
  const resumeResponsePromise = page.waitForResponse(
    (response) => response.url().includes("/api/send-operations/resume-pending") && response.request().method() === "POST",
    { timeout: 60000 }
  );
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => url.pathname === "/", { timeout: 45000 });
  await page.waitForLoadState("domcontentloaded");

  const authCookies = await page.context().cookies(baseUrl);
  const hasSessionCookie = authCookies.some((cookie) => cookie.name === "simple_mailer_session");
  const sessionResponse = await page.context().request.get(baseUrl + "/auth/session");
  assert.equal(sessionResponse.status(), 200, "The app did not retain the login session.");
  assert.equal(hasSessionCookie, true, "The authenticated session cookie was not stored.");
  const resumeResponse = await resumeResponsePromise;
  const resumeResult = await resumeResponse.json();
  assert.equal(resumeResponse.status(), 200, "The app could not resume the existing queued send.");
  console.log("QUEUE_RESUME " + JSON.stringify(resumeResult));
  assert.ok(resumeResult.dispatched === true || resumeResult.reason === "queue_empty", "The existing send could not be resumed or was unexpectedly blocked.");

  const initialResponse = await page.context().request.get(baseUrl + "/api/send-operations/" + operationId);
  assert.equal(initialResponse.status(), 200, "The expected queued operation was not found.");
  const initialOperation = await initialResponse.json();
  assert.equal(initialOperation.subject, expectedSubject);
  assert.equal(initialOperation.recipients?.length, 1);
  assert.equal(initialOperation.recipients[0].email.toLowerCase(), recipient);

  let finalOperation = initialOperation;
  let accepted = false;
  for (let attempt = 0; attempt < 48; attempt += 1) {
    const response = await page.context().request.get(baseUrl + "/api/send-operations/" + operationId);
    assert.equal(response.status(), 200, "The operation status could not be read.");
    finalOperation = await response.json();
    const outcome = finalOperation.recipients?.[0]?.status;
    if (outcome === "accepted") { accepted = true; break; }
    if (["failed", "unknown", "not_attempted", "bounced"].includes(outcome)) {
      throw new Error("The recipient reached terminal status: " + outcome + " (" + (finalOperation.recipients[0].failureReason || "no provider reason") + ").");
    }
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  assert.equal(accepted, true, "GitHub Actions did not report provider acceptance within four minutes.");
  assert.equal(finalOperation.status, "completed");

  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Send history" }).click();
  await page.waitForURL((url) => url.pathname === "/history", { timeout: 30000 });
  await page.waitForFunction(() => typeof window.loadDetails === "function" && document.querySelector("#operations tbody tr"));
  await page.evaluate((id) => window.loadDetails(id), operationId);
  await page.locator("#detail").waitFor({ state: "visible", timeout: 15000 });
  const recipientDetails = await page.locator("#recipients").innerText();
  assert.match(recipientDetails, /mifedike@gmail\.com/i);
  assert.match(recipientDetails, /accepted/i);
  await page.screenshot({ path: "artifacts/send-result.png", fullPage: true });

  console.log("LIVE_SEND_ACCEPTED recipient=" + recipient + " subject=" + expectedSubject + " operation=" + operationId + " providerMessageId=" + (finalOperation.recipients[0].providerMessageId || "unavailable"));
} finally {
  await browser.close();
}
