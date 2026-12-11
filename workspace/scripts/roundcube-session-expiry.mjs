import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.env.ROUNDCUBE_SESSION_TEST_URL || 'http://127.0.0.1:8081';
const out = 'workspace/captures/roundcube/session-expiry';
await fs.mkdir(out, { recursive: true });
const observations = {
  target: 'Roundcube Webmail 1.7.7',
  sourceCommit: '3b774bc6272db5eeb680a802d83eb75d86a6fbb6',
  configuredSessionLifetimeMinutes: 1,
  sourceDefaultSessionLifetimeMinutes: 10,
  sourceMinimumSessionLifetimeSeconds: 120,
  environment: { url: base, runner: process.env.RUNNER_OS || 'unknown' },
  requestsDuringIdle: [],
  scenarios: []
};
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
page.on('request', request => {
  observations.requestsDuringIdle.push({
    timestamp: new Date().toISOString(),
    method: request.method(),
    path: new URL(request.url()).pathname,
    task: new URL(request.url()).searchParams.get('_task'),
    action: new URL(request.url()).searchParams.get('_action')
  });
});
async function snapshot(name) {
  await page.screenshot({ path: path.join(out, name + '.png'), fullPage: true });
  await fs.writeFile(path.join(out, name + '.html'), await page.content());
}
try {
  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.locator('#rcmloginuser').waitFor({ timeout: 30000 });
  await page.locator('#rcmloginuser').fill('test1');
  await page.locator('#rcmloginpwd').fill('pwd1');
  await page.locator('#rcmloginsubmit').click();
  await page.locator('#messagelist').waitFor({ timeout: 45000 });
  await snapshot('01-authenticated-before-idle');
  observations.scenarios.push({
    id: 'RC-20A',
    status: 'observed',
    details: 'The disposable mailbox authenticated successfully in the dedicated one-minute session-lifetime instance.'
  });

  observations.requestsDuringIdle = [];
  const idleStartedAt = Date.now();
  for (let minute = 0; minute < 3; minute += 1) await page.waitForTimeout(60000);
  observations.idleElapsedMs = Date.now() - idleStartedAt;
  const idleRequests = [...observations.requestsDuringIdle];
  await page.goto(base + '/?_task=mail', { waitUntil: 'domcontentloaded' });
  const expired = await page.locator('#rcmloginuser').isVisible().catch(() => false)
    && !(await page.locator('#messagelist').count());
  const visibleText = (await page.locator('body').innerText()).slice(0, 1600);
  await snapshot('02-session-expired');
  observations.scenarios.push({
    id: 'RC-20B',
    status: expired ? 'observed' : 'partial',
    details: 'After more than the configured one-minute idle lifetime, the next mailbox request was checked for return to the login form.',
    idleElapsedMs: observations.idleElapsedMs,
    requestsDuringIdle: idleRequests,
    returnedToLogin: expired,
    visibleText
  });
  if (!expired) throw new Error('The session remained authenticated after more than one minute of inactivity.');

  await page.locator('#rcmloginuser').fill('test1');
  await page.locator('#rcmloginpwd').fill('pwd1');
  await page.locator('#rcmloginsubmit').click();
  await page.locator('#messagelist').waitFor({ timeout: 45000 });
  await snapshot('03-session-reauthenticated');
  observations.scenarios.push({
    id: 'RC-20C',
    status: 'observed',
    details: 'The valid synthetic mailbox credential established a fresh session after expiry.'
  });
  await fs.writeFile(path.join(out, 'session-expiry-observations.json'), JSON.stringify(observations, null, 2));
} catch (error) {
  observations.failure = String(error?.stack || error);
  await page.screenshot({ path: path.join(out, 'failure.png'), fullPage: true }).catch(() => {});
  await fs.writeFile(path.join(out, 'session-expiry-observations.json'), JSON.stringify(observations, null, 2));
  throw error;
} finally {
  await context.close();
  await browser.close();
}
