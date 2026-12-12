import { chromium } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";

const base = process.env.CYPHT_URL || "http://127.0.0.1:8080/";
const user = process.env.CYPHT_USER || "researcher";
const pass = process.env.CYPHT_PASS || "researcher-password";
const out = "Reverse Engineering Workspace/captures/cypht";
await fs.mkdir(out, { recursive: true });

const evidence = {
  target: "Cypht",
  sourceRevision: process.env.CYPHT_SOURCE_REVISION || "unknown",
  environment: { url: base, browser: "Chromium via Playwright", viewports: [] },
  requests: [],
  console: [],
  scenarios: [],
  capturedAt: new Date().toISOString()
};

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, recordVideo: { dir: out } });
const page = await context.newPage();
page.on("request", request => {
  const url = new URL(request.url());
  evidence.requests.push({ kind: "request", method: request.method(), path: url.pathname, status: null });
});
page.on("response", response => {
  const url = new URL(response.url());
  evidence.requests.push({ kind: "response", method: response.request().method(), path: url.pathname, status: response.status() });
});
page.on("console", message => evidence.console.push({ type: message.type(), text: message.text().slice(0, 500) }));

async function snapshot(name) {
  await page.screenshot({ path: path.join(out, name + ".png"), fullPage: true });
  await fs.writeFile(path.join(out, name + ".html"), await page.content());
  const controls = await page.locator("a,button,input,textarea,select,[role=button]").evaluateAll(nodes => nodes.map(n => ({
    tag: n.tagName, id: n.id || null, name: n.getAttribute("name"), type: n.getAttribute("type"),
    text: (n.innerText || n.getAttribute("aria-label") || n.getAttribute("title") || "").trim().slice(0, 120),
    aria: n.getAttribute("aria-label"), href: n.tagName === "A" ? n.getAttribute("href") : null
  })).filter(x => x.name || x.id || x.text || x.href));
  await fs.writeFile(path.join(out, name + "-controls.json"), JSON.stringify(controls, null, 2));
  return controls;
}

try {
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.locator('input[name="username"]').waitFor({ timeout: 30000 });
  const loginControls = await snapshot("01-login-initial");
  evidence.scenarios.push({ id: "CYPHT-RT-LOGIN-UI", status: "observed", details: {
    result: "The unauthenticated route renders a login form.",
    loginFields: loginControls.filter(c => c.name === "username" || c.name === "password").map(c => ({ name: c.name, type: c.type })),
    loginSubmitPresent: loginControls.some(c => c.type === "submit" || c.text.toLowerCase() === "login")
  }});

  await page.locator('input[name="username"]').fill("invalid-user");
  await page.locator('input[name="password"]').fill("invalid-password");
  await page.locator('input[value="Login"]').click();
  await page.locator(".sys_messages").waitFor({ timeout: 15000 });
  const invalidText = await page.locator(".sys_messages").innerText();
  await snapshot("02-invalid-login");
  evidence.scenarios.push({ id: "CYPHT-RT-INVALID-LOGIN", status: "observed", details: {
    result: "Invalid credentials were submitted through the visible login form.",
    systemMessage: invalidText.slice(0, 1000),
    loginFormRemainedVisible: await page.locator(".login_form").isVisible().catch(() => false)
  }});

  await page.locator('input[name="username"]').fill(user);
  await page.locator('input[name="password"]').fill(pass);
  await page.locator('input[value="Login"]').click();
  await page.locator(".content_title").waitFor({ timeout: 30000 });
  await page.waitForTimeout(800);
  const authenticatedText = await page.locator("body").innerText();
  await snapshot("03-authenticated-home");
  evidence.scenarios.push({ id: "CYPHT-RT-VALID-LOGIN", status: "observed", details: {
    result: "Synthetic application credentials authenticated and the application content view rendered.",
    contentTitle: await page.locator(".content_title").innerText(),
    logoutControlVisible: await page.locator(".logout_link").isVisible().catch(() => false),
    visibleTextExcerpt: authenticatedText.slice(0, 1200)
  }});

  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    await page.waitForTimeout(300);
    const metrics = await page.evaluate(() => ({
      viewportWidth: document.documentElement.clientWidth,
      documentScrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      documentHeight: document.documentElement.scrollHeight
    }));
    await snapshot("04-authenticated-" + width);
    evidence.environment.viewports.push({ width, height: width === 390 ? 844 : 1000, metrics });
  }
  evidence.scenarios.push({ id: "CYPHT-RT-RESPONSIVE", status: "observed", details: {
    result: "Authenticated application rendered at phone, tablet and desktop viewport widths.",
    viewports: evidence.environment.viewports
  }});

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.locator(".logout_link").click();
  await page.locator("#confirm-logout").waitFor({ timeout: 10000 });
  const logoutPrompt = await page.locator("body").innerText();
  await snapshot("05-logout-confirmation");
  evidence.scenarios.push({ id: "CYPHT-RT-LOGOUT-PROMPT", status: "observed", details: {
    result: "Selecting Logout opens a confirmation state rather than immediately ending the session.",
    promptTextExcerpt: logoutPrompt.slice(-800),
    passwordFieldPresent: await page.locator("#logout_password").count() > 0,
    confirmActionPresent: await page.locator("#confirm-logout").count() > 0
  }});
  await page.locator("#confirm-logout").click();
  await page.locator('input[name="username"]').waitFor({ timeout: 20000 });
  await snapshot("06-logout-login-screen");
  evidence.scenarios.push({ id: "CYPHT-RT-LOGOUT", status: "observed", details: {
    result: "Confirming logout returned the browser to the unauthenticated login form."
  }});

  await fs.writeFile(path.join(out, "runtime-evidence.json"), JSON.stringify(evidence, null, 2));
  console.log(JSON.stringify({ scenarios: evidence.scenarios.map(s => ({ id: s.id, status: s.status })), viewports: evidence.environment.viewports }));
} catch (error) {
  await snapshot("failure-state").catch(() => {});
  evidence.scenarios.push({ id: "CYPHT-RT-FAILED", status: "partial", details: { error: String(error) } });
  await fs.writeFile(path.join(out, "runtime-evidence.json"), JSON.stringify(evidence, null, 2));
  throw error;
} finally {
  await context.close();
  await browser.close();
}
