import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const publicDir = path.join(root, "public");
const artifactsDir = path.join(root, "artifacts");
mkdirSync(artifactsDir, { recursive: true });

const server = createServer(async (request, response) => {
  const pathname = new URL(request.url ?? "/", "http://127.0.0.1").pathname;
  const pages = {
    "/onboarding": "gmail.html",
    "/settings/gmail": "gmail.html"
  };
  if (pages[pathname]) {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    response.end(await readFile(path.join(publicDir, pages[pathname])));
    return;
  }
  if (pathname === "/") {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end("<!doctype html><html lang=\"en\"><title>Simple Mailer</title><main><h1>Simple Mailer</h1></main></html>");
    return;
  }
  if (pathname === "/auth/session") {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ email: "client@example.test" }));
    return;
  }
  if (pathname.startsWith("/static/")) {
    const filename = pathname.slice("/static/".length);
    try {
      const body = await readFile(path.join(publicDir, filename));
      response.writeHead(200, { "content-type": filename.endsWith(".css") ? "text/css" : "application/javascript" });
      response.end(body);
    } catch {
      response.writeHead(404);
      response.end("Not found");
    }
    return;
  }
  response.writeHead(404);
  response.end("Not found");
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const address = server.address();
if (!address || typeof address === "string") throw new Error("UI test server did not bind.");
const baseUrl = `http://127.0.0.1:${address.port}`;
const browser = await chromium.launch({ headless: true });
const errors = [];
let sender = {
  company_name: "",
  display_name: "",
  sender_email: "",
  reply_to_email: "",
  sending_domain: ""
};
let gmail = { connected: false, email: null, accounts: [] };

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/api/sender", (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: sender });
    const input = route.request().postDataJSON();
    sender = {
      company_name: input.companyName,
      company_name: input.companyName,
      display_name: input.displayName,
      sender_email: input.senderEmail,
      reply_to_email: input.replyToEmail,
      sending_domain: input.sendingDomain
    };
    return route.fulfill({ json: sender });
  });
  await page.route("**/api/gmail/connection", async (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: gmail });
    if (route.request().method() === "PUT") await new Promise((resolve) => setTimeout(resolve, 650));
    if (route.request().method() === "DELETE") {
      gmail = { connected: false, email: null, accounts: [] };
      return route.fulfill({ status: 204, body: "" });
    }
    const { email } = route.request().postDataJSON();
    const accounts = [...gmail.accounts.filter((account) => account.email !== email), { id: "credential-ui-" + (gmail.accounts.length + 1), email }];
    gmail = { connected: true, email, accounts };
    return route.fulfill({ json: gmail });
  });

  await page.goto(baseUrl + "/onboarding");
  await page.getByRole("heading", { name: "Set up your sending profile" }).waitFor();
  await page.getByLabel("Company name").fill("New Client Company");
  await page.getByLabel("Sender display name").fill("New Client");
  await page.locator("[data-sender-email]").first().fill("mailer@gmail.com");
  await page.locator("[data-sender-password]").first().fill("mock-app-password");
  await page.getByRole("button", { name: /Add sender/ }).click();
  await page.locator("[data-sender-email]").nth(1).fill("second@gmail.com");
  await page.locator("[data-sender-password]").nth(1).fill("second-mock-password");
  await page.getByLabel("Reply-To email").fill("support@example.net");
  const saveButton = page.locator("#save");
  await saveButton.click();
  await page.getByRole("button", { name: /Saving/ }).waitFor();
  assert.equal(await saveButton.isDisabled(), true, "Save must be disabled during the request");
  await page.locator("#save .save-spinner").waitFor();
  await page.locator("#save-toast.visible").waitFor();
  await page.getByText("Gmail sender accounts saved and verified.").waitFor();
  assert.equal(await saveButton.isDisabled(), false, "Save must be enabled again after completion");
  assert.equal(await saveButton.getAttribute("aria-busy"), null);
  await page.getByText("2 Gmail sender accounts connected.").waitFor();
  await page.screenshot({ path: path.join(artifactsDir, "gmail-onboarding-desktop.png"), fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: path.join(artifactsDir, "gmail-onboarding-mobile.png"), fullPage: true });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);

  await page.goto(baseUrl + "/settings/gmail");
  await page.getByRole("heading", { name: "Gmail sending settings" }).waitFor();
  assert.equal(await page.locator("[data-sender-entry]").count(), 0, "Saved senders must not reload as cards");
  assert.equal(await page.locator("#connected-accounts").getByText("second@gmail.com").count(), 1);
  const scrollBefore = await page.evaluate(() => scrollY);
  await page.getByRole("button", { name: /Add sender/ }).click();
  assert.equal(await page.locator("[data-sender-entry]").count(), 1);
  assert.equal(await page.locator("[data-sender-title]").first().textContent(), "Sender 3");
  await page.getByRole("button", { name: /Add sender/ }).click();
  assert.equal(await page.locator("[data-sender-title]").nth(1).textContent(), "Sender 4");
  assert.equal(await page.evaluate(() => scrollY), scrollBefore, "Add sender must not scroll the page");
  await page.locator("#connected-accounts").getByRole("button", { name: "Edit" }).first().click();
  assert.equal(await page.locator("#connected-accounts input[type=password]:visible").count(), 1, "Only the clicked sender opens for editing");
  await page.screenshot({ path: path.join(artifactsDir, "gmail-settings-mobile.png"), fullPage: true });
  assert.deepEqual(errors, []);
  console.log("Repeatable Gmail sender cards, paired credentials, connection list and mobile layout checks passed.");
} finally {
  await browser.close();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}
