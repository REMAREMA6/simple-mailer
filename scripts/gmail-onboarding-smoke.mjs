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
    "/signup": "signup.html",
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
  display_name: "",
  sender_email: "",
  reply_to_email: "",
  sending_domain: ""
};
let gmail = { connected: false, email: null };

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/auth/signup/request-code", (route) =>
    route.fulfill({ status: 202, contentType: "application/json", body: JSON.stringify({ codeSent: true }) })
  );
  await page.route("**/auth/signup/verify", (route) =>
    route.fulfill({ json: { verified: true, redirect: "/onboarding" } })
  );
  await page.route("**/api/sender", (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: sender });
    const input = route.request().postDataJSON();
    sender = {
      display_name: input.displayName,
      sender_email: input.senderEmail,
      reply_to_email: input.replyToEmail,
      sending_domain: input.sendingDomain
    };
    return route.fulfill({ json: sender });
  });
  await page.route("**/api/gmail/connection", (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: gmail });
    if (route.request().method() === "DELETE") {
      gmail = { connected: false, email: null };
      return route.fulfill({ status: 204, body: "" });
    }
    gmail = { connected: true, email: route.request().postDataJSON().email };
    return route.fulfill({ json: gmail });
  });

  await page.goto(baseUrl + "/signup");
  await page.getByLabel("Your name").fill("New Client");
  await page.getByLabel("Email address").fill("client@example.test");
  await page.getByLabel("Create a password").fill("a-strong-test-password");
  await page.getByRole("button", { name: "Send verification code" }).click();
  await page.getByRole("heading", { name: "Check your email" }).waitFor();
  await page.getByLabel("Verification code").fill("123456");
  await page.getByRole("button", { name: "Verify email and create account" }).click();
  await page.waitForURL("**/onboarding");
  await page.getByRole("heading", { name: "Set up your sending profile" }).waitFor();

  await page.getByLabel("Your name").fill("New Client");
  await page.getByLabel("From email (Gmail account)").fill("mailer@gmail.com");
  await page.getByLabel("Reply-To email").fill("support@example.net");
  await page.getByRole("button", { name: "Save settings" }).click();
  await page.getByText("Sender and Reply-To settings saved. Gmail connection was not changed.").waitFor();
  await page.getByText("Gmail is not connected.").waitFor();
  await page.screenshot({ path: path.join(artifactsDir, "gmail-onboarding-desktop.png"), fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: path.join(artifactsDir, "gmail-onboarding-mobile.png"), fullPage: true });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);

  await page.goto(baseUrl + "/settings/gmail");
  await page.getByRole("heading", { name: "Gmail sending settings" }).waitFor();
  await page.getByLabel("Gmail App Password").fill("mock-app-password");
  await page.getByRole("button", { name: "Save settings" }).click();
  await page.getByText("Settings saved and Gmail connection verified.").waitFor();
  await page.getByText("Connected: mailer@gmail.com").waitFor();
  assert.equal(await page.getByLabel("Gmail App Password").inputValue(), "");
  await page.screenshot({ path: path.join(artifactsDir, "gmail-settings-mobile.png"), fullPage: true });
  assert.deepEqual(errors, []);
  console.log("Gmail signup, onboarding, optional connection, settings and mobile layout checks passed.");
} finally {
  await browser.close();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}
