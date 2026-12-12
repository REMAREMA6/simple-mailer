import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.env.ROUNDCUBE_URL || 'http://127.0.0.1:8080';
const out = 'workspace/captures/roundcube/item-6-sent-open';
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  recordVideo: { dir: out }
});
const page = await context.newPage();
const events = [];
page.on('request', request => {
  const u = new URL(request.url());
  events.push({ type: 'request', method: request.method(), path: u.pathname, task: u.searchParams.get('_task'), action: u.searchParams.get('_action') });
});
page.on('response', response => {
  const u = new URL(response.url());
  events.push({ type: 'response', status: response.status(), method: response.request().method(), path: u.pathname, task: u.searchParams.get('_task'), action: u.searchParams.get('_action') });
});
async function snapshot(name) {
  await page.screenshot({ path: path.join(out, name + '.png'), fullPage: true });
  await fs.writeFile(path.join(out, name + '.html'), await page.content());
}
const result = {
  target: 'Roundcube Webmail 1.7.7',
  sourceCommit: '3b774bc6272db5eeb680a802d83eb75d86a6fbb6',
  environment: { url: base, syntheticMailbox: 'sentbox@example.com', externalDelivery: false },
  scenario: 'RC-SENT-OPEN-01',
  events
};
try {
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.locator('#rcmloginuser').waitFor({ timeout: 30000 });
  await page.locator('#rcmloginuser').fill('sentbox');
  await page.locator('#rcmloginpwd').fill('pwdsent');
  await page.locator('#rcmloginsubmit').click();
  await page.locator('#messagelist').waitFor({ state: 'attached', timeout: 30000 });

  // Open Roundcube's compose route directly; the actual fields and Send control
  // are still exercised in the live browser UI. The sidebar's icon-only control
  // varies between responsive layouts and is not a stable automation target.
  await page.goto(base + '/?_task=mail&_action=compose', { waitUntil: 'domcontentloaded' });
  await page.locator('#compose-subject').waitFor({ state: 'visible', timeout: 20000 });
  await page.locator('#composebody').waitFor({ state: 'visible', timeout: 20000 });

  const recipient = page.locator('#compose_to .recipient-input li.input input');
  await recipient.fill('recipient@example.test');
  await recipient.press(',');
  await recipient.press('Tab');
  const serializedRecipient = await page.locator('#_to').inputValue();
  if (!serializedRecipient.includes('recipient@example.test')) throw new Error('Recipient token was not committed');

  const subject = 'RC-SENT-OPEN-001';
  const body = 'First line: sent-message content verification.\\nSecond line: synthetic body remains intact.';
  await page.locator('#compose-subject').fill(subject);
  await page.locator('#composebody').fill(body);
  await snapshot('01-compose-before-send');
  await page.locator('button.send, button[type="submit"].send').first().click();
  await page.locator('#compose-subject').waitFor({ state: 'hidden', timeout: 20000 });
  await page.waitForTimeout(500);

  await page.goto(base + '/?_task=mail&_mbox=Sent', { waitUntil: 'domcontentloaded' });
  await page.locator('#messagelist').waitFor({ state: 'attached', timeout: 30000 });
  const row = page.locator('#messagelist a').filter({ hasText: subject }).first();
  await row.waitFor({ state: 'visible', timeout: 20000 });
  const rowText = await row.locator('xpath=ancestor::tr[1]').innerText().catch(() => row.innerText());
  await snapshot('02-sent-folder-list');
  await row.click();
  await page.waitForTimeout(1200);
  await page.locator('#messagebody, iframe.message-part, .message-part').first().waitFor({ state: 'attached', timeout: 20000 });

  let messageBody = '';
  const bodyFrame = page.locator('iframe#messagebody, iframe.message-part').first();
  if (await bodyFrame.count()) {
    const frame = await bodyFrame.contentFrame();
    if (frame) messageBody = await frame.locator('body').innerText().catch(() => '');
  }
  if (!messageBody) {
    messageBody = await page.locator('#messagebody, .message-part, #message-content').first().innerText().catch(() => '');
  }
  const visibleText = await page.locator('body').innerText();
  await snapshot('03-sent-message-open');
  const subjectVisible = visibleText.includes(subject);
  const recipientVisible = visibleText.includes('recipient@example.test');
  const bodyVisible = messageBody.includes('First line: sent-message content verification.') &&
    messageBody.includes('Second line: synthetic body remains intact.');
  result.observation = {
    sentFolderRow: rowText,
    openedUrl: page.url(),
    subjectVisible,
    recipientVisible,
    messageBody,
    bodyVisible,
    visibleText: visibleText.slice(0, 5000),
    assertions: { subjectVisible, recipientVisible, bodyVisible }
  };
  await fs.writeFile(path.join(out, 'observations.json'), JSON.stringify(result, null, 2));
  if (!subjectVisible || !recipientVisible || !bodyVisible) throw new Error('Opened Sent message did not expose the expected subject, recipient and complete body');
} catch (error) {
  result.failure = String(error?.stack || error);
  await page.screenshot({ path: path.join(out, 'failure.png'), fullPage: true }).catch(() => {});
  await fs.writeFile(path.join(out, 'failure.html'), await page.content().catch(() => ''));
  await fs.writeFile(path.join(out, 'observations.json'), JSON.stringify(result, null, 2));
  throw error;
} finally {
  await context.close();
  await browser.close();
}
