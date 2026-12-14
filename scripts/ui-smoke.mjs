import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const publicDir = path.join(root, "public");
const artifactsDir = path.join(root, "artifacts");
mkdirSync(artifactsDir, { recursive: true });

const server = createServer(async (request, response) => {
  const pathname = new URL(request.url ?? "/", "http://127.0.0.1").pathname;
  if (/^\/static\/(fonts|img)\/[a-z0-9-]+\.(woff2|jpg)$/.test(pathname)) {
    try {
      const asset = await readFile(path.join(publicDir, pathname.slice("/static/".length)));
      response.writeHead(200, { "content-type": pathname.endsWith(".jpg") ? "image/jpeg" : "font/woff2" });
      response.end(asset);
    } catch {
      response.writeHead(404);
      response.end("Not found");
    }
    return;
  }
  if (pathname === "/static/queue-runner.js" || pathname === "/static/theme.css" || pathname === "/static/shell.js") {
    try {
      const asset = pathname.endsWith(".css") ? "theme.css" : pathname.endsWith("/shell.js") ? "shell.js" : "queue-runner.js";
      const script = await readFile(path.join(publicDir, asset));
      response.writeHead(200, { "content-type": asset.endsWith(".css") ? "text/css; charset=utf-8" : "application/javascript; charset=utf-8" });
      response.end(script);
    } catch {
      response.writeHead(404);
      response.end("Not found");
    }
    return;
  }
  if (pathname === "/") {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Simple Mailer</title><meta name="color-scheme" content="dark"><link rel="stylesheet" href="/static/theme.css"><body><main><div class="brand">Simple Mailer</div><h1>Home</h1><p>Signed in as owner@example.test</p><nav><a href="/compose">Compose</a><a href="/history">Send history</a><a href="/settings/recipients">Contacts & groups</a><a href="/settings/sender">Sender settings</a></nav></main><script src="/static/shell.js" defer></script><script src="/static/queue-runner.js" defer></script></body></html>');
    return;
  }
  if (pathname === "/demo") {
    response.writeHead(302, { location: "/login" });
    response.end();
    return;
  }
  const file = pathname === "/login"
    ? "login.html"
    : pathname === "/signup"
      ? "signup.html"
    : pathname === "/admin/invitations"
      ? "admin-invitations.html"
      : pathname === "/settings/recipients" || pathname === "/recipients.html"
        ? "recipients.html"
    : pathname === "/settings/sender" || pathname === "/sender.html"
      ? "sender.html"
      : pathname === "/compose" || pathname === "/compose.html"
        ? "compose.html"
        : pathname === "/history"
          ? "history.html"
          : null;
  if (!file) {
    response.writeHead(404);
    response.end("Not found");
    return;
  }
  try {
    const html = await readFile(path.join(publicDir, file));
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end(html);
  } catch {
    response.writeHead(500);
    response.end("Unable to load UI");
  }
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const address = server.address();
if (!address || typeof address === "string") throw new Error("UI test server did not bind.");
const baseUrl = `http://127.0.0.1:${address.port}`;

async function captureScreenshot(page, filename, fullPage = true, resetScroll = true) {
  // Wait for initial CSS entrance transitions and fonts so evidence reflects
  // the stable rendered UI, not a transient low-opacity animation frame.
  await page.evaluate(async (shouldResetScroll) => {
    if (shouldResetScroll) window.scrollTo(0, 0);
    await document.fonts.ready;
    for (const animation of document.getAnimations()) animation.finish();
  }, resetScroll);
  await page.screenshot({ path: path.join(artifactsDir, filename), fullPage });
}

let contacts = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    email: "first@example.com",
    display_name: "First Contact",
    notes: "Existing contact",
    suppressed: false,
    suppression_reason: null
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    email: "second@example.com",
    display_name: "Second Contact",
    notes: "",
    suppressed: true,
    suppression_reason: "unsubscribe"
  }
];
let groups = [{
  id: "33333333-3333-4333-8333-333333333333",
  name: "Existing group",
  description: "Original source group",
  source_kind: "manual",
  member_count: 2
}];
let lastImport = null;
let lastDerived = null;
let lastCompositionPreview = null;
let lastSendOperation = null;
let sendOperationSequence = 0;
let lastTemplateUpdateCount = 0;
let drafts = [];
let templates = [];
let senderConfig = {
  id: 1,
  display_name: "Example Team",
  sender_email: "mailer@example.com",
  reply_to_email: "replies@example.net",
  sending_domain: "example.com",
  domain_verified: false,
  sender_verified: false,
  verification_status: "not_checked",
  verification_error: null,
  verification_checked_at: null
};

const browser = await chromium.launch({ headless: true });
const pageErrors = [];
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const demoResponse = await context.request.get(baseUrl + "/demo", { maxRedirects: 0 });
  assert.equal(demoResponse.status(), 302);
  assert.equal(demoResponse.headers()["location"], "/login");
  const loginPage = await context.newPage();
  loginPage.on("pageerror", (error) => pageErrors.push(error.message));
  await loginPage.goto(baseUrl + "/login");
  const loginHeading = loginPage.locator("main h1");
  await loginHeading.waitFor({ state: "visible" });
  assert.match(await loginHeading.innerText(), /Welcome\s+back/);
  await captureScreenshot(loginPage, "login-desktop.png");
  await loginPage.setViewportSize({ width: 390, height: 844 });
  await captureScreenshot(loginPage, "login-mobile.png", false);
  await loginPage.close();

  const page = await context.newPage();
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await context.route("**/auth/session", async (route) => route.fulfill({ json: { email: "owner@example.test" } }));
  await context.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    const body = method !== "GET" && method !== "DELETE" ? request.postDataJSON() : null;

    if (url.pathname === "/api/provider/quota" && method === "GET") {
      return route.fulfill({ json: {
        planType: "free", planLabel: "Free", dailyLimit: 300, usedToday: 0, remainingCredits: 300,
        resetDescription: "Brevo resets the Free-plan allowance daily; exact reset time zone is not exposed.",
        periodEndsAt: null, checkedAt: "2026-12-14T01:31:47.120Z", cached: false, stale: false
      } });
    }
    if (url.pathname === "/api/operational-summary" && method === "GET") {
      return route.fulfill({ json: { processing: 2, waiting: 5, failedLast30Days: 1, notSentLast30Days: 3, unknownNeedsReview: 1 } });
    }
    if (url.pathname === "/api/send-operations/resume-pending" && method === "POST") {
      return route.fulfill({ json: { processedOperations: 0, hasPending: false, shouldContinue: false, blocked: false } });
    }
    if (url.pathname === "/api/send-operations" && method === "GET") {
      const operations = [];
      if (lastSendOperation) operations.push({
        operationId: lastSendOperation.id,
        status: lastSendOperation.cancelRequested ? "cancelled" : "completed",
        subject: lastSendOperation.body.subject,
        recipientTotal: lastSendOperation.body.recipients.length,
        createdAt: new Date().toISOString()
      });
      operations.push({
        operationId: "operation-ui-1", status: "partial", subject: "Demo campaign",
        recipientTotal: 2, createdAt: new Date().toISOString()
      });
      return route.fulfill({ json: { operations } });
    }
    if (url.pathname === "/api/send-operations/operation-ui-1" && method === "GET") {
      return route.fulfill({ json: {
        operationId: "operation-ui-1", status: "partial", subject: "Demo campaign", recipientTotal: 2,
        createdAt: new Date().toISOString(), progress: { accepted: 1, delivered: 1, failed: 1 },
        recipients: [{
          attemptId: "attempt-ui-1", email: "recipient@example.com", status: "delivered",
          providerMessageId: "<provider-ui-id>", failureReason: null, providerEventAt: new Date().toISOString()
        }],
        providerEvents: [{
          eventType: "delivered", email: "recipient@example.com", providerMessageId: "<provider-ui-id>",
          occurredAt: new Date().toISOString(), applied: true
        }]
      } });
    }
    if (url.pathname === "/api/sending/readiness" && method === "GET") {
      return route.fulfill({ json: {
        mode: "test-only", liveSendingEnabled: false, canEnableLiveSending: false,
        testSendingConfigured: false,
        blockers: ["A production-recipient send route has not been implemented and separately reviewed."]
      } });
    }
    if (url.pathname.startsWith("/admin/api/invitations/") && url.pathname.endsWith("/revoke") && method === "POST") {
      assert.equal(request.headers()["authorization"], "Bearer test-admin-key-0123456789-abcdef-0123456789");
      return route.fulfill({ status: 204, body: "" });
    }
    if (url.pathname === "/admin/api/invitations" && method === "POST") {
      assert.equal(request.headers()["authorization"], "Bearer test-admin-key-0123456789-abcdef-0123456789");
      return route.fulfill({ status: 201, json: {
        id: "invite-ui-1",
        email: body.email,
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
        url: baseUrl + "/signup#token=" + "a".repeat(43)
      } });
    }
    if (url.pathname === "/api/contacts" && method === "GET") {
      return route.fulfill({ json: contacts.filter((contact) => {
        const search = (url.searchParams.get("search") ?? "").toLowerCase();
        return !search || contact.email.includes(search) || (contact.display_name ?? "").toLowerCase().includes(search);
      }) });
    }
    if (url.pathname === "/api/contacts" && method === "POST") {
      if (contacts.some((contact) => contact.email.toLowerCase() === String(body.email || "").toLowerCase())) {
        return route.fulfill({ status: 409, json: { error: "A contact with this email already exists." } });
      }
      const created = {
        id: "44444444-4444-4444-8444-444444444444",
        email: body.email,
        display_name: body.displayName || null,
        notes: body.notes || null,
        suppressed: false,
        suppression_reason: null
      };
      contacts.push(created);
      return route.fulfill({ status: 201, json: created });
    }
    if (url.pathname.startsWith("/api/contacts/") && method === "PATCH") {
      const id = url.pathname.split("/").at(-1);
      contacts = contacts.map((contact) => contact.id === id
        ? { ...contact, email: body.email, display_name: body.displayName, notes: body.notes }
        : contact);
      return route.fulfill({ json: contacts.find((contact) => contact.id === id) });
    }
    if (url.pathname.startsWith("/api/contacts/") && method === "DELETE") {
      const id = url.pathname.split("/").at(-1);
      contacts = contacts.filter((contact) => contact.id !== id);
      return route.fulfill({ status: 204, body: "" });
    }
    if (url.pathname === "/api/groups" && method === "GET") {
      return route.fulfill({ json: groups });
    }
    if (url.pathname === "/api/groups" && method === "POST") {
      const group = {
        id: "55555555-5555-4555-8555-555555555555",
        name: body.name,
        description: body.description,
        source_kind: "manual",
        member_count: body.contactIds.length,
        members: []
      };
      groups.push(group);
      return route.fulfill({ status: 201, json: group });
    }
    if (url.pathname === "/api/groups/derived" && method === "POST") {
      lastDerived = body;
      const group = {
        id: "66666666-6666-4666-8666-666666666666",
        name: body.name,
        description: body.description,
        source_kind: "derived",
        member_count: body.contactIds.length + body.sourceGroupIds.length * 2,
        members: []
      };
      groups.push(group);
      return route.fulfill({ status: 201, json: group });
    }
    if (url.pathname === "/api/groups/import/preview" && method === "POST") {
      return route.fulfill({ json: {
        totalRows: 3,
        validCount: 1,
        duplicateCount: 1,
        invalidCount: 1,
        eligibleIfAllowed: 2,
        eligibleIfRejected: 1,
        rows: [
          { rowNumber: 2, rawEmail: "one@example.com", email: "one@example.com", name: "One", status: "valid" },
          { rowNumber: 3, rawEmail: "ONE@example.com", email: "one@example.com", name: "Duplicate", status: "duplicate", duplicateOfRow: 2, reason: "Duplicate of row 2." },
          { rowNumber: 4, rawEmail: "invalid", email: null, name: "Invalid", status: "invalid", reason: "Email address is invalid or empty." }
        ]
      } });
    }
    if (url.pathname === "/api/groups/import" && method === "POST") {
      lastImport = body;
      const group = {
        id: "77777777-7777-4777-8777-777777777777",
        name: body.groupName,
        description: body.description,
        source_kind: "csv_import",
        member_count: body.duplicatePolicy === "allow" ? 2 : 1,
        members: []
      };
      groups.push(group);
      return route.fulfill({ status: 201, json: {
        group,
        importedOccurrences: group.member_count,
        preview: { totalRows: 3, validCount: 1, duplicateCount: 1, invalidCount: 1 }
      } });
    }
    if (url.pathname.startsWith("/api/groups/") && method === "GET") {
      const groupId = url.pathname.split("/").at(-1);
      const group = groups.find((item) => item.id === groupId) ?? groups[0];
      return route.fulfill({ json: {
        ...group,
        members: [
          { occurrence_id: "m1", position: 0, email: "first@example.com", display_name: "First Contact", suppressed: false },
          { occurrence_id: "m2", position: 1, email: "second@example.com", display_name: "Second Contact", suppressed: true, suppression_reason: "unsubscribe" }
        ]
      } });
    }
    if (url.pathname === "/api/composition/context" && method === "GET") {
      return route.fulfill({ json: { sendEnabled: true, sender: senderConfig, groups } });
    }
    if (url.pathname === "/api/send-operations" && method === "POST") {
      sendOperationSequence += 1;
      lastSendOperation = { id: "operation-" + sendOperationSequence, body, cancelRequested: false };
      return route.fulfill({ status: 201, json: { operationId: lastSendOperation.id, status: "queued", recipientTotal: body.recipients.length } });
    }
    const operationMatch = url.pathname.match(/^\/api\/send-operations\/([^/]+)$/);
    if (operationMatch && method === "GET") {
      const saved = lastSendOperation;
      if (!saved || saved.id !== operationMatch[1]) return route.fulfill({ status: 404, json: { error: "Operation not found." } });
      const recipients = saved.body.recipients;
      const total = recipients.length;
      let status = "completed";
      let progress = { queued: 0, submitting: 0, accepted: total, delivered: 0, bounced: 0, failed: 0, not_attempted: 0, unknown: 0 };
      let attempts = recipients.map((recipient, index) => ({ id: "attempt-" + index, recipient_email: recipient.email, status: "accepted", provider_message_id: "mock-brevo-" + index, failure_reason: null }));
      if (saved.id === "operation-3" && !saved.cancelRequested) {
        status = "running";
        progress = { queued: Math.max(0, total - 1), submitting: 1, accepted: 0, delivered: 0, bounced: 0, failed: 0, not_attempted: 0, unknown: 0 };
        attempts = recipients.map((recipient, index) => ({ id: "attempt-" + index, recipient_email: recipient.email, status: index === 0 ? "submitting" : "queued", provider_message_id: null, failure_reason: null }));
      } else if (saved.cancelRequested) {
        status = "cancelled";
        progress = { queued: 0, submitting: 0, accepted: 1, delivered: 0, bounced: 0, failed: 0, not_attempted: Math.max(0, total - 1), unknown: 0 };
        attempts = recipients.map((recipient, index) => ({ id: "attempt-" + index, recipient_email: recipient.email, status: index === 0 ? "accepted" : "not_attempted", provider_message_id: index === 0 ? "mock-brevo-0" : null, failure_reason: index === 0 ? null : "Operation cancelled before this occurrence was submitted." }));
      }
      return route.fulfill({ json: {
        operationId: saved.id, status, recipientTotal: total, progress,
        recipients: attempts.map((attempt) => ({
          attemptId: attempt.id, email: attempt.recipient_email, status: attempt.status,
          providerMessageId: attempt.provider_message_id, failureReason: attempt.failure_reason
        })),
        providerEvents: []
      } });
    }
    const cancelMatch = url.pathname.match(/^\/api\/send-operations\/([^/]+)\/cancel$/);
    if (cancelMatch && method === "POST") {
      if (lastSendOperation && lastSendOperation.id === cancelMatch[1]) lastSendOperation.cancelRequested = true;
      return route.fulfill({ json: { cancelled: true } });
    }
    if (url.pathname === "/api/composition/preview" && method === "POST") {
      lastCompositionPreview = body;
      if (!String(body.bodyText || "").trim()) {
        return route.fulfill({ status: 400, json: { error: "Plain-text body is required before preview." } });
      }
      const bulk = body.mode === "bulk";
      return route.fulfill({ json: {
        mode: body.mode,
        sender: {
          displayName: senderConfig.display_name,
          email: senderConfig.sender_email,
          domainVerified: true,
          senderVerified: true,
          verificationStatus: "verified",
          ready: true
        },
        recipients: bulk
          ? [
              { email: "first@example.com", name: "First Contact", groupName: "Existing group", occurrenceKey: "occ-1" },
              { email: "first@example.com", name: "First Contact", groupName: "Existing group", occurrenceKey: "occ-2" }
            ]
          : [{ email: body.recipientEmail, name: null, groupName: null, occurrenceKey: null }],
        excludedRecipients: bulk
          ? [{ email: "second@example.com", name: "Second Contact", groupName: "Existing group", reason: "Suppressed: unsubscribe" }]
          : [],
        recipientCount: bulk ? 2 : 1,
        messageCount: bulk ? 2 : 1,
        separateMessages: bulk,
        replyToEmail: body.replyToEmail,
        subject: body.subject,
        bodyText: body.bodyText,
        sendBlockedReasons: [],
        includeUnsubscribeLink: body.includeUnsubscribeLink === true,
         unsubscribeNote: body.includeUnsubscribeLink === true ? "A clean unsubscribe link will be included." : "No unsubscribe link will be included.",
        sendingLimitNote: (bulk ? 2 : 1) + " separate message submission(s)."
      } });
    }
    if (url.pathname === "/api/drafts" && method === "GET") {
      return route.fulfill({ json: drafts });
    }
    if (url.pathname === "/api/drafts" && method === "POST") {
      const draft = {
        id: "88888888-8888-4888-8888-888888888888",
        composition_mode: body.mode,
        subject: body.subject,
        body_text: body.bodyText,
        recipient_email: body.recipientEmail,
        recipient_group_ids: body.recipientGroupIds,
        reply_to_email: body.replyToEmail,
        include_unsubscribe_link: body.includeUnsubscribeLink === true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      drafts.push(draft);
      return route.fulfill({ status: 201, json: draft });
    }
    if (url.pathname.startsWith("/api/drafts/") && method === "GET") {
      const id = url.pathname.split("/").at(-1);
      return route.fulfill({ json: drafts.find((draft) => draft.id === id) });
    }
    if (url.pathname.startsWith("/api/drafts/") && method === "PATCH") {
      const id = url.pathname.split("/").at(-1);
      drafts = drafts.map((draft) => draft.id === id ? {
        ...draft,
        composition_mode: body.mode,
        subject: body.subject,
        body_text: body.bodyText,
        recipient_email: body.recipientEmail,
        recipient_group_ids: body.recipientGroupIds,
        reply_to_email: body.replyToEmail,
        updated_at: new Date().toISOString()
      } : draft);
      return route.fulfill({ json: drafts.find((draft) => draft.id === id) });
    }
    if (url.pathname.startsWith("/api/drafts/") && method === "DELETE") {
      const id = url.pathname.split("/").at(-1);
      drafts = drafts.filter((draft) => draft.id !== id);
      return route.fulfill({ status: 204, body: "" });
    }
    if (url.pathname === "/api/templates" && method === "GET") {
      return route.fulfill({ json: templates });
    }
    if (url.pathname === "/api/templates" && method === "POST") {
      const template = {
        id: "99999999-9999-4999-8999-999999999999",
        name: body.name,
        subject: body.subject,
        body_text: body.bodyText,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      templates.push(template);
      return route.fulfill({ status: 201, json: template });
    }
    if (url.pathname.startsWith("/api/templates/") && method === "PATCH") {
      lastTemplateUpdateCount += 1;
      const id = url.pathname.split("/").at(-1);
      templates = templates.map((template) => template.id === id ? {
        ...template,
        name: body.name,
        subject: body.subject,
        body_text: body.bodyText,
        updated_at: new Date().toISOString()
      } : template);
      return route.fulfill({ json: templates.find((template) => template.id === id) });
    }
    if (url.pathname.startsWith("/api/templates/") && method === "DELETE") {
      const id = url.pathname.split("/").at(-1);
      templates = templates.filter((template) => template.id !== id);
      return route.fulfill({ status: 204, body: "" });
    }
    if (url.pathname === "/api/sender" && method === "GET") {
      return route.fulfill({ json: senderConfig });
    }
    if (url.pathname === "/api/sender" && method === "PUT") {
      senderConfig = {
        ...senderConfig,
        display_name: body.displayName,
        sender_email: body.senderEmail,
        sending_domain: body.sendingDomain,
        reply_to_email: body.replyToEmail || body.senderEmail,
        verification_status: "not_checked",
        domain_verified: false,
        sender_verified: false
      };
      return route.fulfill({ json: senderConfig });
    }
    if (url.pathname === "/api/sender/verification/refresh" && method === "POST") {
      senderConfig = {
        ...senderConfig,
        domain_verified: true,
        sender_verified: true,
        verification_status: "verified",
        verification_error: null,
        verification_checked_at: new Date().toISOString()
      };
      return route.fulfill({ json: senderConfig });
    }

    return route.fulfill({ status: 404, json: { error: "Unmocked UI API request: " + method + " " + url.pathname } });
  });

  // Live dashboard allowance and persisted queue status (mocked provider snapshot; no send action).
  await page.goto(baseUrl + "/");
  await page.getByRole("heading", { name: /Know what was sent/ }).waitFor();
  await page.locator('[data-id="sent"] .v').filter({ hasText: "0" }).waitFor();
  await page.locator('[data-metric="remaining"] .q-value').filter({ hasText: "300" }).waitFor();
  await page.locator('[data-metric="processing"] .q-value').filter({ hasText: "2" }).waitFor();
  await captureScreenshot(page, "home-desktop.png");
  await page.setViewportSize({ width: 390, height: 844 });
  await captureScreenshot(page, "home-mobile.png", false);
  await page.locator(".card.allowance").scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  await captureScreenshot(page, "home-mobile-allowance.png", false, false);
  await page.locator(".card.queue").scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  await captureScreenshot(page, "home-mobile-queue.png", false, false);
  const homeMobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert.equal(homeMobileOverflow, false, "Home dashboard should not overflow horizontally on mobile.");
  await page.setViewportSize({ width: 1024, height: 768 });
  await captureScreenshot(page, "home-compact-desktop.png");
  const homeCompactOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert.equal(homeCompactOverflow, false, "Home dashboard should not overflow at compact desktop width.");
  // Private signup and administrator invitation screens.
  await page.goto(baseUrl + "/signup");
  await page.locator("#signup").waitFor({ state: "hidden" });
  await page.getByText("This signup link is missing or invalid.").waitFor();
  await page.goto("about:blank");
  await page.goto(baseUrl + "/signup#token=" + "a".repeat(43));
  await page.waitForTimeout(100);
  const signupState = await page.evaluate(() => ({
    href: location.href,
    hash: location.hash,
    formHidden: document.querySelector("#signup")?.hidden,
    status: document.querySelector("#status")?.textContent
  }));
  assert.equal(signupState.formHidden, false, "Valid signup token was not accepted by the page: " + JSON.stringify(signupState));
  assert.equal(new URL(page.url()).hash, "", "Signup token must be removed from the visible browser URL.");

  const adminPage = await context.newPage();
  adminPage.on("pageerror", (error) => pageErrors.push(error.message));
  await adminPage.goto(baseUrl + "/admin/invitations");
  await adminPage.getByRole("heading", { name: "Create a client signup link" }).waitFor();
  await adminPage.getByLabel("Administrator key").fill("test-admin-key-0123456789-abcdef-0123456789");
  await adminPage.getByLabel("Person's email address").fill("client@example.test");
  await adminPage.getByRole("button", { name: "Create one-time link" }).click();
  await adminPage.waitForFunction(() => {
    const createButton = document.querySelector("#create");
    const status = document.querySelector("#status");
    return createButton && !createButton.disabled && status && status.textContent !== "Creating invitation…";
  });
  assert.equal(
    await adminPage.locator("#result").isHidden(),
    false,
    "Invitation creation failed: " + await adminPage.locator("#status").textContent() + "; browser errors: " + pageErrors.join(" | ")
  );
  assert.match(await adminPage.locator("#signup-link").inputValue(), /#token=/);
  assert.equal(new URL(adminPage.url()).pathname, "/admin/invitations");
  await captureScreenshot(adminPage, "admin-invitations-desktop.png");
  await adminPage.getByRole("button", { name: "Revoke this link" }).click();
  await adminPage.getByText("Invitation revoked. Its signup link can no longer be used.").waitFor();
  await adminPage.setViewportSize({ width: 390, height: 844 });
  const adminOverflow = await adminPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert.equal(adminOverflow, false, "Admin invitation page should not overflow horizontally on mobile.");
  await adminPage.close();

  // Contacts, derived groups and CSV preview/finalization.
  await page.goto(baseUrl + "/settings/recipients");
  await page.getByRole("heading", { name: "Contacts & groups" }).waitFor();
  await page.getByText("first@example.com").waitFor();
  await captureScreenshot(page, "recipients-desktop.png");

  await page.getByLabel("Email address").fill("new@example.com");
  await page.getByLabel("Name (optional)").fill("New Contact");
  await page.getByRole("button", { name: "Add contact" }).click();
  await page.getByText("Contact added.").waitFor();
  assert.ok(contacts.some((contact) => contact.email === "new@example.com"));

  await page.locator(".contact-select").first().check();
  await page.getByRole("button", { name: "Groups", exact: true }).click();
  await page.locator(".source-group-select").first().check();
  await page.locator("#group-name").fill("Combined audience");
  await page.getByRole("button", { name: "Create combined group" }).click();
  await page.getByRole("heading", { name: /Combined audience/ }).waitFor();
  assert.equal(lastDerived?.name, "Combined audience");
  assert.deepEqual(lastDerived?.sourceGroupIds, [groups[0].id]);
  assert.deepEqual(lastDerived?.contactIds, [contacts[0].id]);

  await page.getByRole("button", { name: "CSV import" }).click();
  await page.locator("#csv-file").setInputFiles({
    name: "audience.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Email,Name\none@example.com,One\nONE@example.com,Duplicate\ninvalid,Invalid\n")
  });
  await page.getByRole("button", { name: "Preview CSV" }).click();
  await page.getByText("Duplicate addresses detected.").waitFor();
  await page.getByLabel("Allow duplicates").check();
  await page.locator("#import-group-name").fill("Imported audience");
  await page.getByRole("button", { name: "Create recipient group" }).click();
  await page.locator("#group-message").waitFor({ state: "visible" });
  assert.match(await page.locator("#group-message").textContent(), /Created Imported audience with 2 recipient occurrences/);
  assert.equal(lastImport?.duplicatePolicy, "allow");
  assert.equal(lastImport?.groupName, "Imported audience");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.tab[data-tab="contacts"]').click();
  await captureScreenshot(page, "recipients-mobile.png", false);
  const recipientOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert.equal(recipientOverflow, false, "Recipients page should not overflow horizontally on mobile.");

  await page.setViewportSize({ width: 1024, height: 768 });
  await captureScreenshot(page, "recipients-compact-desktop.png");
  const recipientCompactOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert.equal(recipientCompactOverflow, false, "Recipients page should not overflow at compact desktop width.");

  // Sender configuration and provider-verification status.
  const senderPage = await context.newPage();
  senderPage.on("pageerror", (error) => pageErrors.push(error.message));
  await senderPage.goto(baseUrl + "/settings/sender");
  await senderPage.getByRole("heading", { name: "Sender identity" }).waitFor();
  await senderPage.getByLabel("Sender display name").fill("Example Operations");
  await senderPage.getByLabel("Sender email").fill("updates@example.com");
  await senderPage.getByLabel("Sending domain").fill("example.com");
  await senderPage.getByLabel("Default Reply-To email").fill("support@example.net");
  const senderSaveResponse = senderPage.waitForResponse((response) =>
    response.url().endsWith("/api/sender") && response.request().method() === "PUT"
  );
  await senderPage.getByRole("button", { name: "Save sender settings" }).click();
  const senderSave = await senderSaveResponse;
  assert.equal(senderSave.status(), 200, "Sender settings API should save successfully.");
  await senderPage.waitForFunction(() =>
    document.querySelector("#message")?.textContent?.includes("Sender settings saved.") === true
  );
  await senderPage.getByRole("button", { name: "Refresh Brevo verification" }).click();
  await senderPage.getByText("Brevo verification status refreshed.").waitFor();
  await senderPage.getByText("Verified", { exact: true }).first().waitFor();
  await senderPage.getByText("Live sending blocked — test-only mode").waitFor();
  await captureScreenshot(senderPage, "sender-desktop.png");

  await senderPage.setViewportSize({ width: 390, height: 844 });
  await captureScreenshot(senderPage, "sender-mobile.png", false);
  const senderOverflow = await senderPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert.equal(senderOverflow, false, "Sender page should not overflow horizontally on mobile.");


  // Plain-text composition, draft restore, template isolation and bulk preview.
  const composePage = await context.newPage();
  composePage.on("pageerror", (error) => pageErrors.push(error.message));
  composePage.on("dialog", (dialog) => dialog.accept());
  await composePage.goto(baseUrl + "/compose");
  await composePage.getByRole("heading", { name: "Compose a message" }).waitFor();
  assert.deepEqual(await composePage.locator("#save-draft").evaluate((button) => Array.from(button.parentElement.querySelectorAll("button"), (item) => item.textContent.trim())), ["Draft", "Template", "Review & Send"], "Compose must expose exactly Draft, Template and Review & Send.");
  // Keep the composition surface plain-text only: no attachment, rich-text or embedded editor controls.
  assert.equal(await composePage.locator('input[type="file"]').count(), 0, "Composition must not expose attachment controls.");
  assert.equal(await composePage.locator('[contenteditable="true"], iframe').count(), 0, "Composition must not expose HTML or rich-text editing controls.");
  await composePage.getByLabel("Recipient emails").fill("customer@example.org");
  await composePage.getByLabel("Select groups").check();
  await composePage.getByLabel("Paste emails").check();
  assert.equal(await composePage.getByLabel("Recipient emails").inputValue(), "customer@example.org", "Switching composition modes must not discard pasted recipients.");
  await context.setOffline(true);
  await composePage.getByLabel("Reply-To for this send").fill("support@example.net");
  await composePage.getByLabel("Subject").fill("A clear subject");
  await composePage.getByLabel("Plain-text message").fill("First line\\nSecond line");
  await composePage.waitForFunction(() => {
    const saved = JSON.parse(localStorage.getItem("simple-mailer:compose:v1") || "null");
    return saved?.subject === "A clear subject" && saved?.recipientEmail === "customer@example.org" && saved?.bodyText === "First line\\nSecond line";
  });
  const recoverableBeforeStorageFailure = await composePage.evaluate(() => localStorage.getItem("simple-mailer:compose:v1"));
  await composePage.evaluate(() => {
    window.__originalStorageSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "simple-mailer:compose:v1") throw new Error("simulated storage quota failure");
      return window.__originalStorageSetItem.call(this, key, value);
    };
  });
  await composePage.getByLabel("Subject").fill("Temporary unsaved subject");
  await composePage.getByText(/Automatic local save failed: simulated storage quota failure/).waitFor();
  assert.equal(await composePage.evaluate(() => localStorage.getItem("simple-mailer:compose:v1")), recoverableBeforeStorageFailure,
    "A failed autosave must leave the previous recoverable composition untouched.");
  await composePage.evaluate(() => { Storage.prototype.setItem = window.__originalStorageSetItem; });
  await composePage.getByLabel("Subject").fill("A clear subject");
  await composePage.waitForFunction(() => JSON.parse(localStorage.getItem("simple-mailer:compose:v1") || "null")?.subject === "A clear subject");
  await context.setOffline(false);
  await composePage.reload();
  await composePage.getByRole("heading", { name: "Compose a message" }).waitFor();
  assert.equal(await composePage.locator("#recipient-email").inputValue(), "customer@example.org", "Compose autosave must restore recipients after refresh.");
  assert.equal(await composePage.locator("#subject").inputValue(), "A clear subject", "Compose autosave must restore the subject after refresh.");
  assert.equal(await composePage.locator("#body-text").inputValue(), "First line\\nSecond line", "Compose autosave must restore the body after refresh.");
  await composePage.getByRole("button", { name: "Review & Send", exact: true }).click();
  await composePage.getByRole("heading", { name: "Review your email" }).waitFor();
  assert.equal(await composePage.locator("#preview-subject").textContent(), "A clear subject");
  assert.equal(await composePage.locator("#preview-body").textContent(), "First line\\nSecond line");
  assert.equal(await composePage.locator("#preview-message-count").textContent(), "1");
  assert.equal(await composePage.locator("#review-modal").evaluate((dialog) => dialog.open), true, "Review & Send must open a modal.");
  assert.equal(await composePage.locator("#send-emails").evaluate((button) => button.closest("dialog")?.id === "review-modal"), true, "The final Send action must be inside the review modal.");
  assert.equal(await composePage.getByLabel("Include unsubscribe link").isChecked(), false);
  assert.equal(lastCompositionPreview?.includeUnsubscribeLink, false);
  await captureScreenshot(composePage, "compose-review-desktop.png", false);
  await composePage.getByRole("button", { name: "Close review" }).click();
  assert.equal(await composePage.locator("#review-modal").evaluate((dialog) => dialog.open), false, "Closing review must return to Compose.");
  assert.equal(await composePage.locator("#body-text").inputValue(), "First line\\nSecond line", "Closing review must preserve the composition.");
  await composePage.getByRole("button", { name: "Review & Send", exact: true }).click();
  await composePage.getByRole("heading", { name: "Review your email" }).waitFor();
  assert.equal(lastCompositionPreview?.replyToEmail, "support@example.net");
  assert.equal(await composePage.getByRole("button", { name: "Send", exact: true }).isEnabled(), true);
  await composePage.getByRole("button", { name: "Send", exact: true }).click();
  await composePage.getByRole("heading", { name: "Sending complete" }).waitFor();
  await composePage.getByText("1 / 1 processed", { exact: true }).waitFor();
  await composePage.reload();
  await composePage.getByRole("heading", { name: "Compose a message" }).waitFor();
  await composePage.getByRole("heading", { name: "Sending complete" }).waitFor();
  await composePage.getByText("1 / 1 processed", { exact: true }).waitFor();

  // Editing a recipient after preview must invalidate the snapshot. Sending
  // without previewing again must be impossible and must never reuse the old address.
  await composePage.getByLabel("Recipient emails").fill("second-customer@example.org");
  await composePage.getByLabel("Include unsubscribe link").check();
  assert.equal(await composePage.locator("#send-emails").isEnabled(), false,
    "Changing a recipient must invalidate the previous preview.");
  await composePage.getByRole("button", { name: "Review & Send", exact: true }).click();
  await composePage.getByRole("heading", { name: "Review your email" }).waitFor();
  assert.equal(await composePage.locator("#preview-recipients").textContent(), "second-customer@example.org");
  assert.equal(await composePage.locator("#preview-unsubscribe").isVisible(), true);
  assert.equal(lastCompositionPreview?.includeUnsubscribeLink, true);
  await composePage.getByRole("button", { name: "Send", exact: true }).click();
  await composePage.getByRole("heading", { name: "Sending complete" }).waitFor();
  assert.equal(lastSendOperation?.body?.includeUnsubscribeLink, true, "The send operation must persist the selected unsubscribe option.");
  assert.equal(lastSendOperation?.body?.recipients?.[0]?.email, "second-customer@example.org",
    "The second send must use the newly previewed recipient, not the previous recipient.");

  await composePage.getByRole("button", { name: "Draft", exact: true }).click();
  await composePage.getByText("Draft saved.").waitFor();
  await composePage.getByRole("button", { name: "Drafts", exact: true }).click();
  await composePage.locator("#draft-list strong").filter({ hasText: "A clear subject" }).waitFor();
  await composePage.getByRole("button", { name: "Open" }).click();
  await composePage.getByText("Draft restored. Nothing has been sent.").waitFor();
  assert.equal(await composePage.getByLabel("Include unsubscribe link").isChecked(), true, "Draft restore must preserve the unsubscribe preference.");
  assert.equal(await composePage.locator("#body-text").inputValue(), "First line\\nSecond line");

  await composePage.getByRole("button", { name: "Template", exact: true }).click();
  await composePage.locator("#template-name").fill("Welcome template");
  await composePage.getByRole("button", { name: "Save template" }).click();
  await composePage.getByText("Template saved.").waitFor();
  await composePage.getByRole("button", { name: "Templates", exact: true }).click();
  await composePage.getByRole("button", { name: "Apply" }).click();
  assert.equal(await composePage.locator("#subject").inputValue(), "A clear subject");
  assert.equal(await composePage.locator("#body-text").inputValue(), "First line\\nSecond line");
  assert.equal(lastTemplateUpdateCount, 0, "Applying a template must not update the saved template.");

  await composePage.getByLabel("Select groups").check();
  await composePage.locator(".compose-group").first().check();
  await composePage.locator("#reply-to").fill("support@example.net");
  await composePage.locator("#subject").fill("Bulk subject");
  await composePage.locator("#body-text").fill("Same text for each recipient");
  await composePage.getByRole("button", { name: "Review & Send", exact: true }).click();
  await composePage.getByRole("heading", { name: "Review your email" }).waitFor();
  assert.equal(await composePage.locator("#preview-count").textContent(), "2");
  assert.equal(await composePage.locator("#preview-message-count").textContent(), "2");
  await composePage.getByRole("button", { name: "Send", exact: true }).click();
  await composePage.getByRole("heading", { name: "Sending in progress" }).waitFor();
  await composePage.reload();
  await composePage.getByRole("heading", { name: "Compose a message" }).waitFor();
  await composePage.getByRole("heading", { name: "Sending in progress" }).waitFor();
  await composePage.getByText("0 / 2 processed", { exact: true }).waitFor();
  assert.match(await composePage.locator("#send-progress-stats").textContent(), /1 processing · 1 waiting/,
    "Refreshing during a send must restore the persisted in-flight and queued counts.");
  await composePage.getByRole("button", { name: "Stop remaining sends" }).click();
  await composePage.getByRole("heading", { name: "Sending stopped" }).waitFor();
  await composePage.getByText(/1 not sent/).waitFor();
  assert.equal(await composePage.locator("#send-progress-count").textContent(), "2 / 2 processed",
    "Compose must retain the final recipient count for the cancelled operation.");
  await captureScreenshot(composePage, "compose-progress-desktop.png");
  assert.equal(await composePage.locator("#send-emails").count(), 1, "Composer must expose the durable send action.");
  assert.equal(await composePage.locator("#send-emails").isDisabled(), true, "A completed operation must require a fresh preview before another send.");
  assert.equal(await composePage.locator("#send-emails").textContent(), "✉ Send");
  await captureScreenshot(composePage, "compose-desktop.png");
  await composePage.setViewportSize({ width: 390, height: 844 });
  await captureScreenshot(composePage, "compose-mobile.png", false);
  const composeOverflow = await composePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert.equal(composeOverflow, false, "Composer page should not overflow horizontally on mobile.");

  await composePage.setViewportSize({ width: 1024, height: 768 });
  await captureScreenshot(composePage, "compose-compact-desktop.png");
  const composeCompactOverflow = await composePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert.equal(composeCompactOverflow, false, "Composer page should not overflow at compact desktop width.");

  // Persisted operational history and provider event provenance.
  const historyPage = await context.newPage();
  historyPage.on("pageerror", (error) => pageErrors.push(error.message));
  await historyPage.goto(baseUrl + "/history");
  await historyPage.getByRole("heading", { name: "Send history" }).waitFor();
  await historyPage.getByText("Demo campaign").waitFor();
  const latestHistoryRow = historyPage.locator("#operations tbody tr").first();
  await latestHistoryRow.getByText("Bulk subject").waitFor();
  assert.equal(await latestHistoryRow.locator("td").nth(1).textContent(), "cancelled",
    "History must show the same final operation status as Compose.");
  assert.equal(await latestHistoryRow.locator("td").nth(2).textContent(), "2",
    "History must show the same recipient total as Compose.");
  const demoHistoryRow = historyPage.locator("#operations tbody tr").filter({ hasText: "Demo campaign" });
  await demoHistoryRow.getByRole("button", { name: "View details" }).click();
  await historyPage.getByRole("heading", { name: "Operation details" }).waitFor();
  await historyPage.getByText("provider-ui-id").first().waitFor();
  await historyPage.getByText("Provider event provenance").waitFor();
  await captureScreenshot(historyPage, "history-desktop.png");
  await historyPage.setViewportSize({ width: 390, height: 844 });
  await captureScreenshot(historyPage, "history-mobile.png", false);
  const historyOverflow = await historyPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert.equal(historyOverflow, false, "History page should not overflow horizontally on mobile.");

  // QA 57: stale compose validation and review-dialog focus containment.
  const qaComposePage = await context.newPage();
  qaComposePage.on("pageerror", (error) => pageErrors.push(error.message));
  await qaComposePage.goto(baseUrl + "/compose");
  await qaComposePage.getByRole("heading", { name: "Compose a message" }).waitFor();
  await qaComposePage.getByRole("button", { name: "New composition" }).click();
  await qaComposePage.getByLabel("Recipient emails").fill("qa57@example.org");
  await qaComposePage.getByLabel("Subject").fill("QA 57 validation");
  await qaComposePage.getByRole("button", { name: "Review & Send", exact: true }).click();
  await qaComposePage.getByText("Plain-text body is required before preview.").waitFor();
  await qaComposePage.getByLabel("Plain-text message").fill("Now the body is valid.");
  await qaComposePage.waitForFunction(() => document.getElementById("compose-message").textContent === "");
  await qaComposePage.getByRole("button", { name: "Review & Send", exact: true }).click();
  await qaComposePage.getByRole("heading", { name: "Review your email" }).waitFor();
  assert.equal(await qaComposePage.locator("#compose-message").textContent(), "",
    "A successful review must not keep the previous validation error.");
  assert.equal(await qaComposePage.locator("#send-emails").isEnabled(), true);
  assert.equal(await qaComposePage.evaluate(() => document.activeElement?.id), "close-review",
    "Opening the review dialog must move focus into it.");
  await qaComposePage.keyboard.press("Tab");
  assert.equal(await qaComposePage.evaluate(() => document.activeElement?.id), "send-emails");
  await qaComposePage.keyboard.press("Tab");
  assert.equal(await qaComposePage.evaluate(() => document.activeElement?.id), "close-review",
    "Tab from the last dialog control must wrap inside the dialog.");
  await qaComposePage.keyboard.press("Shift+Tab");
  assert.equal(await qaComposePage.evaluate(() => document.activeElement?.id), "send-emails",
    "Shift+Tab from the first dialog control must wrap inside the dialog.");
  await qaComposePage.keyboard.press("Escape");
  await qaComposePage.waitForFunction(() => !document.getElementById("review-modal").open);
  assert.equal(await qaComposePage.evaluate(() => document.activeElement?.id), "start-send-review",
    "Closing the review dialog must restore focus to Review & Send.");
  await qaComposePage.close();

  // QA 57: contacts no-results state and stale duplicate feedback.
  const qaRecipientsPage = await context.newPage();
  qaRecipientsPage.on("pageerror", (error) => pageErrors.push(error.message));
  await qaRecipientsPage.goto(baseUrl + "/settings/recipients");
  await qaRecipientsPage.getByRole("heading", { name: "Contacts & groups" }).waitFor();
  await qaRecipientsPage.getByText("first@example.com").waitFor();
  await qaRecipientsPage.getByLabel("Email address").fill("first@example.com");
  await qaRecipientsPage.getByRole("button", { name: "Add contact" }).click();
  await qaRecipientsPage.getByText("A contact with this email already exists.").waitFor();
  await qaRecipientsPage.getByLabel("Search contacts").fill("first");
  await qaRecipientsPage.getByRole("button", { name: "Search", exact: true }).click();
  await qaRecipientsPage.waitForFunction(() => document.getElementById("contact-message").textContent === "");
  assert.equal(await qaRecipientsPage.getByText("first@example.com").count() > 0, true);

  await qaRecipientsPage.getByLabel("Search contacts").fill("nobody-57");
  await qaRecipientsPage.getByRole("button", { name: "Search", exact: true }).click();
  await qaRecipientsPage.getByText("No contacts match your search.").waitFor();
  assert.equal(await qaRecipientsPage.getByText("No contacts yet.").count(), 0,
    "A filtered no-result state must not claim that no contacts exist.");
  await qaRecipientsPage.getByRole("button", { name: "Clear search" }).click();
  await qaRecipientsPage.getByText("first@example.com").waitFor();

  await qaRecipientsPage.getByRole("button", { name: "Add contact" }).click();
  await qaRecipientsPage.getByText("A contact with this email already exists.").waitFor();
  await qaRecipientsPage.getByRole("button", { name: "Edit", exact: true }).first().click();
  await qaRecipientsPage.getByRole("heading", { name: "Edit contact" }).waitFor();
  assert.equal(await qaRecipientsPage.locator("#contact-message").textContent(), "",
    "Opening the edit form must clear the previous duplicate-contact error.");
  await qaRecipientsPage.getByRole("button", { name: "Cancel edit" }).click();
  await qaRecipientsPage.close();

  assert.deepEqual(pageErrors, [], "UI pages should not throw browser-side JavaScript errors.");
  console.log("Playwright UI smoke passed: public interactive demo, contacts, derived groups, CSV import, sender verification, composition, send history and desktop/mobile screenshots.");
} finally {
  await browser.close();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}