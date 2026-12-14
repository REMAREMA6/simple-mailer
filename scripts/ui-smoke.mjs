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

// The active pages must not ship the former standalone navigation/header markup.
for (const file of ["compose.html", "history.html", "recipients.html", "sender.html"]) {
  const html = await readFile(path.join(publicDir, file), "utf8");
  assert.ok(!html.includes('<a href="/">← Simple Mailer</a>') &&
    !html.includes('<nav aria-label="Main navigation">') && !html.includes('<div class="top">'),
    `${file} must not include the legacy page navigation or header.`);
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
  assert.equal(await page.locator('main > a[href="/"], main > nav[aria-label="Main navigation"]').count(), 0,
    "Contacts must use shell navigation only.");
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
  assert.equal(await senderPage.locator('main > .top, main > p:has(> a[href^="/"])').count(), 0,
    "Sender settings must use shell navigation only.");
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
  assert.equal(await composePage.locator('main > a[href="/"], main > p:has(> a[href^="/"])').count(), 0,
    "Compose must use shell navigation only.");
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
  assert.equal(await historyPage.locator('main > a[href="/"], main > nav[aria-label="Main navigation"]').count(), 0,
    "History must use shell navigation only.");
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

  assert.deepEqual(pageErrors, [], "UI pages should not throw browser-side JavaScript errors.");
  console.log("Playwright UI smoke passed: public interactive demo, contacts, derived groups, CSV import, sender verification, composition, send history and desktop/mobile screenshots.");
} finally {
  await browser.close();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}