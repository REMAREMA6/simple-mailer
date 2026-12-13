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
  const file = pathname === "/settings/recipients" || pathname === "/recipients.html"
    ? "recipients.html"
    : pathname === "/settings/sender" || pathname === "/sender.html"
      ? "sender.html"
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
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    const body = method !== "GET" && method !== "DELETE" ? request.postDataJSON() : null;

    if (url.pathname === "/api/contacts" && method === "GET") {
      return route.fulfill({ json: contacts.filter((contact) => {
        const search = (url.searchParams.get("search") ?? "").toLowerCase();
        return !search || contact.email.includes(search) || (contact.display_name ?? "").toLowerCase().includes(search);
      }) });
    }
    if (url.pathname === "/api/contacts" && method === "POST") {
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

  // Contacts, derived groups and CSV preview/finalization.
  await page.goto(baseUrl + "/settings/recipients");
  await page.getByRole("heading", { name: "Contacts & groups" }).waitFor();
  await page.getByText("first@example.com").waitFor();
  await page.screenshot({ path: path.join(artifactsDir, "recipients-desktop.png"), fullPage: true });

  await page.getByLabel("Email address").fill("new@example.com");
  await page.getByLabel("Name (optional)").fill("New Contact");
  await page.getByRole("button", { name: "Add contact" }).click();
  await page.getByText("Contact added.").waitFor();
  assert.ok(contacts.some((contact) => contact.email === "new@example.com"));

  await page.locator(".contact-select").first().check();
  await page.getByRole("button", { name: "Groups", exact: true }).click();
  await page.locator(".source-group-select").first().check();
  await page.getByLabel("Group name").fill("Combined audience");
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
  await page.getByLabel("New group name").fill("Imported audience");
  await page.getByRole("button", { name: "Create recipient group" }).click();
  await page.getByText(/Created Imported audience with 2 recipient occurrences/).waitFor();
  assert.equal(lastImport?.duplicatePolicy, "allow");
  assert.equal(lastImport?.groupName, "Imported audience");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: path.join(artifactsDir, "recipients-mobile.png"), fullPage: true });
  const recipientOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert.equal(recipientOverflow, false, "Recipients page should not overflow horizontally on mobile.");

  // Sender configuration and provider-verification status.
  const senderPage = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  senderPage.on("pageerror", (error) => pageErrors.push(error.message));
  await senderPage.goto(baseUrl + "/settings/sender");
  await senderPage.getByRole("heading", { name: "Sender identity" }).waitFor();
  await senderPage.getByLabel("Sender display name").fill("Example Operations");
  await senderPage.getByLabel("Sender email").fill("updates@example.com");
  await senderPage.getByLabel("Sending domain").fill("example.com");
  await senderPage.getByLabel("Default Reply-To email").fill("support@example.net");
  await senderPage.getByRole("button", { name: "Save sender settings" }).click();
  await senderPage.getByText("Sender settings saved.").waitFor();
  await senderPage.getByRole("button", { name: "Refresh Brevo verification" }).click();
  await senderPage.getByText("Brevo verification status refreshed.").waitFor();
  await senderPage.getByText("Allowed", { exact: true }).waitFor();
  await senderPage.screenshot({ path: path.join(artifactsDir, "sender-desktop.png"), fullPage: true });

  await senderPage.setViewportSize({ width: 390, height: 844 });
  await senderPage.screenshot({ path: path.join(artifactsDir, "sender-mobile.png"), fullPage: true });
  const senderOverflow = await senderPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert.equal(senderOverflow, false, "Sender page should not overflow horizontally on mobile.");

  assert.deepEqual(pageErrors, [], "UI pages should not throw browser-side JavaScript errors.");
  console.log("Playwright UI smoke passed: contact creation, derived groups, CSV duplicate policy, sender verification and desktop/mobile screenshots.");
} finally {
  await browser.close();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}
