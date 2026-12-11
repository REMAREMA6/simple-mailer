import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.env.ROUNDCUBE_URL || 'http://127.0.0.1:8080';
const out = 'workspace/captures/roundcube';
await fs.mkdir(out, { recursive: true });
const evidence = {
  target: 'Roundcube Webmail 1.7.7',
  sourceCommit: '3b774bc6272db5eeb680a802d83eb75d86a6fbb6',
  environment: { url: base, runner: process.env.RUNNER_OS || 'unknown' },
  events: [],
  scenarios: []
};
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, recordVideo: { dir: out } });
const page = await context.newPage();
page.on('request', request => {
  const url = new URL(request.url());
  evidence.events.push({ type: 'request', method: request.method(), path: url.pathname, task: url.searchParams.get('_task'), action: url.searchParams.get('_action') });
});
page.on('response', response => {
  const url = new URL(response.url());
  evidence.events.push({ type: 'response', status: response.status(), method: response.request().method(), path: url.pathname, task: url.searchParams.get('_task'), action: url.searchParams.get('_action') });
});
page.on('console', message => evidence.events.push({ type: 'console', level: message.type(), text: message.text().slice(0, 500) }));

async function snapshot(name) {
  await page.screenshot({ path: path.join(out, name + '.png'), fullPage: true });
  await fs.writeFile(path.join(out, name + '.html'), await page.content());
  const controls = await page.locator('a,button,input,textarea,select,[role=button]').evaluateAll(nodes => nodes.map(n => ({
    tag: n.tagName, id: n.id || null, name: n.getAttribute('name'),
    type: n.getAttribute('type'), text: (n.innerText || n.getAttribute('aria-label') || n.getAttribute('title') || '').trim().slice(0, 120),
    title: n.getAttribute('title'), aria: n.getAttribute('aria-label'),
    href: n.tagName === 'A' ? n.getAttribute('href') : null,
    cls: typeof n.className === 'string' ? n.className : ''
  })).filter(x => x.text || x.id || x.name || x.href));
  await fs.writeFile(path.join(out, name + '-controls.json'), JSON.stringify(controls, null, 2));
  return controls;
}
async function recordScenario(id, status, details) {
  evidence.scenarios.push({ id, status, details });
  await fs.writeFile(path.join(out, 'observations.json'), JSON.stringify(evidence, null, 2));
}

try {
  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.locator('#rcmloginuser').waitFor({ timeout: 30000 });
  await snapshot('01-login');
  await page.locator('#rcmloginuser').fill('test1');
  await page.locator('#rcmloginpwd').fill('pwd1');
  await page.locator('#rcmloginsubmit').click();
  await page.locator('#messagelist').waitFor({ timeout: 45000 });
  await page.waitForTimeout(1500);
  const inboxText = await page.locator('#layout-list').innerText();
  if (!inboxText.includes('RC-SEED-INBOX-001')) throw new Error('Seeded inbox message not visible after login');
  await snapshot('02-inbox');
  await recordScenario('RC-01/RC-02', 'observed', {
    result: 'Login succeeded and seeded synthetic message appeared in the Inbox.',
    inboxContainsSeedSubject: true,
    visibleText: inboxText.slice(0, 2000)
  });

  const seededRow = page.locator('#messagelist tr').filter({ hasText: 'RC-SEED-INBOX-001' }).first();
  await seededRow.click();
  await page.waitForTimeout(1200);
  await snapshot('03-message-open');
  await recordScenario('RC-03', 'observed', {
    result: 'Opened the seeded synthetic message in the Roundcube UI.',
    pageTitle: await page.title(),
    visibleText: (await page.locator('#layout-content').innerText().catch(() => '')).slice(0, 1500)
  });

  const compose = page.locator('a.button.compose, a[title*="Compose"], a[aria-label*="Compose"], button[title*="Compose"]').first();
  if (await compose.count()) {
    await compose.click();
  } else {
    await page.getByText('Compose', { exact: true }).first().click();
  }
  await page.locator('#_to').waitFor({ timeout: 20000 });
  await page.locator('#_to').fill('recipient@example.test');
  await page.locator('#compose-subject').fill('RC-DRAFT-001');
  await page.locator('#composebody').fill('Synthetic draft body created by the Roundcube runtime capture.');
  await snapshot('04-compose-before-draft');
  const saveDraft = page.locator('a.save.draft, button.save.draft').first();
  await saveDraft.click();
  await page.waitForTimeout(2500);
  await snapshot('05-after-draft-save');
  await recordScenario('RC-04', 'observed', {
    result: 'Compose form accepted synthetic recipient, subject, and body; Save Draft control was activated.',
    currentUrlPath: new URL(page.url()).pathname,
    currentAction: new URL(page.url()).searchParams.get('_action')
  });

  await page.goto(base + '/?_task=mail&_mbox=Drafts', { waitUntil: 'domcontentloaded' });
  await page.locator('#messagelist').waitFor({ timeout: 30000 });
  await page.waitForTimeout(1000);
  const draftsText = await page.locator('#layout-list').innerText();
  await snapshot('06-drafts-folder');
  await recordScenario('RC-05', draftsText.includes('RC-DRAFT-001') ? 'observed' : 'partial', {
    result: 'Checked Drafts folder after saving.',
    draftSubjectVisible: draftsText.includes('RC-DRAFT-001'),
    visibleText: draftsText.slice(0, 1500)
  });

  await page.goto(base + '/?_task=settings&_action=add-response', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await snapshot('07-response-form-route');
  const nameField = page.locator('#ffname');
  const responseText = page.locator('#fftext');
  if (await nameField.count() && await responseText.count()) {
    await nameField.fill('RC reusable greeting');
    await responseText.fill('Hello, this is a saved synthetic response.');
    await page.locator('button[type=submit], input[type=submit], .btn-primary').first().click();
    await page.waitForTimeout(1500);
    await snapshot('08-response-saved');
    await recordScenario('RC-06', 'observed', {
      result: 'Created and submitted a named canned response using the UI form.',
      savedResponseName: 'RC reusable greeting',
      visibleText: (await page.locator('body').innerText()).slice(0, 1500)
    });
  } else {
    await recordScenario('RC-06', 'partial', {
      result: 'The direct add-response route did not expose the expected form fields; controls and HTML snapshots retained for route discovery.',
      currentUrl: page.url()
    });
  }

  await fs.writeFile(path.join(out, 'observations.json'), JSON.stringify(evidence, null, 2));
} catch (error) {
  evidence.failure = String(error?.stack || error);
  await page.screenshot({ path: path.join(out, 'failure.png'), fullPage: true }).catch(() => {});
  await fs.writeFile(path.join(out, 'failure.html'), await page.content().catch(() => ''));
  await fs.writeFile(path.join(out, 'observations.json'), JSON.stringify(evidence, null, 2));
  throw error;
} finally {
  await context.close();
  await browser.close();
}
