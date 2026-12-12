import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const base = process.env.ROUNDCUBE_URL || 'http://127.0.0.1:8080';
const out = 'Reverse Engineering Workspace/captures/roundcube';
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
}

async function runFollowupScenarios() {
  // Exercise the actual empty-recipient validation path through the visible UI.
  await page.goto(base + '/?_task=mail', { waitUntil: 'domcontentloaded' });
  await page.locator('#messagelist').waitFor({ timeout: 30000 });
  const composeForInvalid = page.locator('a.button.compose, a[title*="Compose"], a[aria-label*="Compose"], button[title*="Compose"]').first();
  if (await composeForInvalid.count()) await composeForInvalid.click();
  else await page.getByText('Compose', { exact: true }).first().click();
  await page.locator('#compose-subject').waitFor({ timeout: 20000 });
  await page.locator('#compose-subject').fill('RC-INVALID-001');
  await page.locator('#composebody').fill('This message must not be submitted without a recipient.');
  let recipientValidationDialog = null;
    await page.locator('button.send, button[type="submit"].send').first().click();
  await page.locator('.ui-dialog-content').filter({ hasText: 'Please enter at least one recipient.' }).waitFor({ state: 'visible', timeout: 10000 });
  const validationDialogText = await page.locator('.ui-dialog-content').innerText();
  await page.locator('.ui-dialog-buttonpane button').filter({ hasText: 'OK' }).click();
  await page.waitForTimeout(300);
  const validationText = await page.locator('body').innerText();
  const invalidRecipientObserved = validationDialogText.includes('Please enter at least one recipient.');
  await snapshot('15-invalid-recipient');
  await recordScenario('RC-11', invalidRecipientObserved ? 'observed' : 'partial', {
    result: 'Attempted to send a compose form with no recipient through the visible Send control.',
    validationDialog: validationDialogText,
    validationVisible: invalidRecipientObserved,
    composeRemainedOpen: await page.locator('#compose-subject').isVisible().catch(() => false),
    visibleText: validationText.slice(0, 1200)
  });
  if (!invalidRecipientObserved) throw new Error('Expected empty-recipient validation was not observed');

  // Logout with unsaved compose changes. Roundcube asks whether to discard them.
  await page.locator('a.logout').click();
  await page.locator('.ui-dialog-content').filter({ hasText: 'The message has not been sent and has unsaved changes.' }).waitFor({ state: 'visible', timeout: 10000 });
  const discardPrompt = await page.locator('.ui-dialog-content').innerText();
  await snapshot('16-discard-confirmation');
  await page.locator('.ui-dialog-buttonpane button').filter({ hasText: 'Discard' }).click();
  await page.locator('#rcmloginuser').waitFor({ timeout: 20000 });
  await page.locator('#rcmloginuser').fill('test1');
  await page.locator('#rcmloginpwd').fill('pwd1');
  await page.locator('#rcmloginsubmit').click();
  await page.locator('#messagelist').waitFor({ timeout: 30000 });
  await snapshot('16-after-relogin-inbox');
  await recordScenario('RC-12', 'observed', {
    result: 'Roundcube prompted before discarding unsaved compose changes; Discard was selected, then the same synthetic mailbox authenticated again.',
    discardPrompt,
    inboxLoadedAfterRelogin: true
  });

  await page.goto(base + '/?_task=mail&_mbox=Drafts', { waitUntil: 'domcontentloaded' });
  await page.locator('#messagelist').waitFor({ timeout: 30000 });
  const draftsAfterRelogin = await page.locator('#layout-list').innerText();
  await snapshot('17-drafts-after-relogin');
  await recordScenario('RC-13', draftsAfterRelogin.includes('RC-DRAFT-001') ? 'observed' : 'partial', {
    result: 'Checked whether the saved draft remained in Drafts after logout and a new login.',
    draftSubjectVisible: draftsAfterRelogin.includes('RC-DRAFT-001'),
    visibleText: draftsAfterRelogin.slice(0, 1200)
  });

  await page.goto(base + '/?_task=mail', { waitUntil: 'domcontentloaded' });
  await page.locator('#messagelist').waitFor({ timeout: 30000 });
  const composeAfterRelogin = page.locator('a.button.compose, a[title*="Compose"], a[aria-label*="Compose"], button[title*="Compose"]').first();
  if (await composeAfterRelogin.count()) await composeAfterRelogin.click();
  else await page.getByText('Compose', { exact: true }).first().click();
  await page.locator('#composebody').waitFor({ timeout: 20000 });
  await page.locator('a[data-popup="responses-menu"]').click();
  await page.waitForTimeout(500);
  const responseAfterRelogin = page.locator('a.insertresponse').filter({ hasText: 'RC reusable greeting' }).first();
  const responseAvailableAfterRelogin = await responseAfterRelogin.count() > 0;
  if (responseAvailableAfterRelogin) await responseAfterRelogin.click();
  await page.waitForTimeout(500);
  const responseBodyAfterRelogin = await page.locator('#composebody').inputValue();
  await snapshot('18-response-after-relogin');
  await recordScenario('RC-14', responseAvailableAfterRelogin && responseBodyAfterRelogin.includes('Hello, this is a saved synthetic response.') ? 'observed' : 'partial', {
    result: 'Checked whether the saved response remained selectable and insertable after logout and a new login.',
    responseAvailableAfterRelogin,
    insertedBody: responseBodyAfterRelogin
  });

  // Capture actual responsive behaviour at phone and tablet widths.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + '/?_task=mail', { waitUntil: 'domcontentloaded' });
  await page.locator('#messagelist').waitFor({ timeout: 30000 });
  const mobileMetrics = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    documentScrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    title: document.title
  }));
  await snapshot('19-mobile-390');
  const mobileAria = await page.locator('body').ariaSnapshot().catch(() => null);
  if (mobileAria) await fs.writeFile(path.join(out, '19-mobile-aria.txt'), mobileAria);
  await recordScenario('RC-15', 'observed', {
    result: 'Loaded the Inbox at a 390x844 phone viewport and captured layout dimensions.',
    viewport: { width: 390, height: 844 },
    metrics: mobileMetrics,
    accessibilitySnapshotCaptured: Boolean(mobileAria)
  });

  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto(base + '/?_task=mail', { waitUntil: 'domcontentloaded' });
  await page.locator('#messagelist').waitFor({ timeout: 30000 });
  const tabletMetrics = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    documentScrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    title: document.title
  }));
  await snapshot('20-tablet-768');
  await recordScenario('RC-16', 'observed', {
    result: 'Loaded the Inbox at a 768x1024 tablet viewport and captured layout dimensions.',
    viewport: { width: 768, height: 1024 },
    metrics: tabletMetrics
  });

  // Inject an SMTP outage by temporarily disconnecting only GreenMail from the
  // private Docker network. Roundcube remains reachable through its published
  // host port; GreenMail stays running so its mailbox state survives reconnect.
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(base + '/?_task=mail', { waitUntil: 'domcontentloaded' });
  await page.locator('#messagelist').waitFor({ timeout: 30000 });
  const outageCompose = page.locator('a.button.compose, a[title*="Compose"], a[aria-label*="Compose"], button[title*="Compose"]').first();
  if (await outageCompose.count()) await outageCompose.click();
  else await page.getByText('Compose', { exact: true }).first().click();
  await page.locator('#_to').waitFor({ timeout: 20000 });
  const outageRecipient = page.locator('#compose_to .recipient-input li.input input');
  await outageRecipient.fill('test1@example.com');
  await outageRecipient.press(',');
  await outageRecipient.press('Tab');
  const outageSerializedRecipient = await page.locator('#_to').inputValue();
  if (!outageSerializedRecipient.includes('test1@example.com')) {
    throw new Error('SMTP outage scenario recipient was not committed to the visible tokenized control');
  }
  await page.locator('#compose-subject').fill('RC-SMTP-RECOVERED-001');
  await page.locator('#composebody').fill('Synthetic message used to observe SMTP outage and manual retry.');
  await snapshot('21-smtp-outage-compose');
  let outageBodyText = '';
  let composeRetainedAfterFailure = false;
  let retrySucceeded = false;
  let networkDisconnected = false;
  try {
    execFileSync('docker', ['network', 'disconnect', 'roundcube-reference', 'greenmail'], { stdio: 'pipe' });
    networkDisconnected = true;
    await page.locator('button.send, button[type="submit"].send').first().click();
    await page.waitForTimeout(3500);
    outageBodyText = await page.locator('body').innerText();
    composeRetainedAfterFailure = await page.locator('#compose-subject').isVisible().catch(() => false);
    await snapshot('22-smtp-outage-result');
  } finally {
    if (networkDisconnected) {
      execFileSync('docker', ['network', 'connect', 'roundcube-reference', 'greenmail'], { stdio: 'pipe' });
      await page.waitForTimeout(1500);
    }
  }
  const smtpFailureVisible = /(smtp|connection|connect|server|error|failed)/i.test(outageBodyText);
  if (composeRetainedAfterFailure) {
    await page.locator('button.send, button[type="submit"].send').first().click();
    retrySucceeded = await page.locator('#compose-subject').waitFor({ state: 'hidden', timeout: 20000 }).then(() => true).catch(() => false);
  }
  await page.goto(base + '/?_task=mail&_mbox=Sent', { waitUntil: 'domcontentloaded' });
  await page.locator('#messagelist').waitFor({ timeout: 30000 });
  const sentAfterRecovery = await page.locator('#layout-list').innerText();
  const recoveredMessageInSent = sentAfterRecovery.includes('RC-SMTP-RECOVERED-001');
  await snapshot('23-smtp-recovery-sent');
  await recordScenario('RC-17', smtpFailureVisible && composeRetainedAfterFailure && retrySucceeded && recoveredMessageInSent ? 'observed' : 'partial', {
    result: 'Disconnected GreenMail from the private Docker network during an individual send, captured Roundcube failure feedback, reconnected GreenMail, and attempted a manual retry.',
    smtpFailureVisible,
    composeRetainedAfterFailure,
    retrySucceeded,
    recoveredMessageInSent,
    outageVisibleText: outageBodyText.slice(0, 2500),
    sentFolderAfterRecovery: sentAfterRecovery.slice(0, 1800)
  });

  // Observe the configured default draft autosave interval (source default: 300s).
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(base + '/?_task=mail', { waitUntil: 'domcontentloaded' });
  await page.locator('#messagelist').waitFor({ timeout: 30000 });
  const autosaveCompose = page.locator('a.button.compose, a[title*="Compose"], a[aria-label*="Compose"], button[title*="Compose"]').first();
  if (await autosaveCompose.count()) await autosaveCompose.click();
  else await page.getByText('Compose', { exact: true }).first().click();
  await page.locator('#_to').waitFor({ timeout: 20000 });
  const autosaveRecipient = page.locator('#compose_to .recipient-input li.input input');
  await autosaveRecipient.fill('test1@example.com');
  await autosaveRecipient.press(',');
  await autosaveRecipient.press('Tab');
  const autosaveSerializedRecipient = await page.locator('#_to').inputValue();
  if (!autosaveSerializedRecipient.includes('test1@example.com')) throw new Error('Autosave scenario recipient was not committed');
  await page.locator('#compose-subject').fill('RC-AUTOSAVE-001');
  await page.locator('#composebody').fill('Synthetic draft used to observe Roundcube default autosave timing.');
  const autosaveStart = Date.now();
  const requestStart = evidence.events.length;
  await snapshot('24-autosave-before-wait');
  await page.waitForTimeout(315000);
  const elapsedMs = Date.now() - autosaveStart;
  const requestsBeforeLeavingCompose = evidence.events.slice(requestStart).filter(event =>
    event.type === 'request' && event.method === 'POST'
  );
  // Navigating away from compose can itself trigger draft persistence; keep that separate
  // from any save request that may have happened during the idle interval.
  const requestsBeforeNavigationCount = evidence.events.length;
  await page.goto(base + '/?_task=mail&_mbox=Drafts', { waitUntil: 'domcontentloaded' });
  const requestsOnLeavingCompose = evidence.events.slice(requestsBeforeNavigationCount).filter(event =>
    event.type === 'request' && event.method === 'POST'
  );
  await page.locator('#messagelist').waitFor({ timeout: 30000 });
  const autosaveDraftList = await page.locator('#layout-list').innerText();
  const autosaveDraftVisible = autosaveDraftList.includes('RC-AUTOSAVE-001');
  let autosaveReopened = null;
  if (autosaveDraftVisible) {
    const autosaveLink = page.locator('#messagelist a').filter({ hasText: 'RC-AUTOSAVE-001' }).first();
    const autosaveHref = await autosaveLink.getAttribute('href');
    if (autosaveHref) {
      await page.goto(new URL(autosaveHref, base).toString(), { waitUntil: 'domcontentloaded' });
      await page.locator('#compose-subject').waitFor({ timeout: 20000 });
      autosaveReopened = {
        recipient: await page.locator('#_to').inputValue(),
        subject: await page.locator('#compose-subject').inputValue(),
        body: await page.locator('#composebody').inputValue()
      };
    }
  }
  await snapshot('25-autosave-draft-result');
  const autosaveRestored = Boolean(autosaveReopened &&
    autosaveReopened.subject === 'RC-AUTOSAVE-001' &&
    autosaveReopened.body.includes('Synthetic draft used to observe'));
  await recordScenario('RC-18', autosaveDraftVisible && autosaveRestored ? 'observed' : 'partial', {
    result: 'Composed a synthetic message, waited beyond the source-declared default 300-second interval without interacting, then navigated away to Drafts and reopened the saved item. Requests during the idle interval are recorded separately from requests triggered by leaving compose.',
    sourceDeclaredDefaultSeconds: 300,
    elapsedMs,
    autosaveRequests: requestsBeforeLeavingCompose,
    requestsOnLeavingCompose,
    draftVisibleAfterWait: autosaveDraftVisible,
    restoredFields: autosaveReopened,
    autosaveRestored,
    limitation: 'The effective user preference and exact scheduler trigger are not independently read from Roundcube settings; source default is 300 seconds.'
  });


  // Empty Inbox, new arrival, manual refresh, and IMAP outage/recovery.
  // Clear only the synthetic mailbox INBOX; Drafts and Sent remain untouched.
  const clearInbox = `import imaplib
m=imaplib.IMAP4("127.0.0.1",3143); m.login("test1","pwd1")
status,_=m.select("INBOX"); assert status=="OK"
status,data=m.search(None,"ALL"); assert status=="OK"
ids=data[0].split()
if ids:
 m.store(b",".join(ids),"+FLAGS.SILENT",r"(\\Deleted)")
 m.expunge()
print("cleared_inbox_count="+str(len(ids)))
m.logout()`;
  const clearResult = execFileSync('python', ['-c', clearInbox], { encoding: 'utf8' }).trim();
  // Roundcube remembers the previously selected folder; request INBOX explicitly.
  await page.goto(base + '/?_task=mail&_mbox=INBOX', { waitUntil: 'domcontentloaded' });
  // Roundcube hides the message table when empty; wait for it to exist, not be visible.
  await page.locator('#messagelist').waitFor({ state: 'attached', timeout: 30000 });
  await page.waitForTimeout(1000);
  const emptyInboxText = await page.locator('#layout-list').innerText();
  const emptyInboxRows = await page.locator('#messagelist tbody tr.message').count();
  await snapshot('26-empty-inbox');
  const emptyInboxObserved = emptyInboxRows === 0;
  await recordScenario('RC-20', emptyInboxObserved ? 'observed' : 'partial', {
    result: 'Deleted only synthetic INBOX messages over IMAP, explicitly selected the INBOX folder, and inspected the live Roundcube message list.',
    clearOperation: clearResult,
    selectedMailbox: new URL(page.url()).searchParams.get('_mbox'),
    messageRows: emptyInboxRows,
    emptyStateText: emptyInboxText.slice(0, 1200),
    emptyInboxObserved
  });
  if (!emptyInboxObserved) throw new Error('Roundcube did not display an empty Inbox state after the INBOX was emptied');

  const arrival = `import smtplib
from email.message import EmailMessage
m=EmailMessage(); m["From"]="arrival@example.test"; m["To"]="test1@example.com"
m["Subject"]="RC-ARRIVAL-REFRESH-001"; m.set_content("Synthetic message delivered while the Roundcube Inbox is open.")
with smtplib.SMTP("127.0.0.1",3025,timeout=20) as smtp:
 smtp.ehlo(); smtp.login("test1","pwd1"); smtp.send_message(m)
print("synthetic_arrival_accepted_by_local_greenmail")`;
  const arrivalResult = execFileSync('python', ['-c', arrival], { encoding: 'utf8' }).trim();
  await page.waitForTimeout(1200);
  const refreshButton = page.locator('a.button.refresh, button.button.refresh, a[title*="Refresh"], button[title*="Refresh"], a[aria-label*="Refresh"], button[aria-label*="Refresh"]').first();
  if (!await refreshButton.count()) {
    await snapshot('27-refresh-control-not-found');
    throw new Error('Could not locate the visible Roundcube Inbox refresh control');
  }
  await refreshButton.click();
  await page.locator('#messagelist').getByText('RC-ARRIVAL-REFRESH-001').waitFor({ timeout: 20000 });
  const arrivalListText = await page.locator('#layout-list').innerText();
  await snapshot('27-new-arrival-after-refresh');
  const arrivalVisibleAfterRefresh = arrivalListText.includes('RC-ARRIVAL-REFRESH-001');
  await recordScenario('RC-21', arrivalVisibleAfterRefresh ? 'observed' : 'partial', {
    result: 'Injected one synthetic incoming message through GreenMail SMTP while the Inbox was open, then activated Roundcube refresh.',
    injection: arrivalResult,
    refreshControl: await refreshButton.evaluate(el => ({ tag:el.tagName, className:el.className, title:el.getAttribute('title'), aria:el.getAttribute('aria-label') })),
    arrivalVisibleAfterRefresh,
    inboxText: arrivalListText.slice(0, 1200)
  });
  if (!arrivalVisibleAfterRefresh) throw new Error('New incoming message did not appear after manual refresh');

  // Interrupt the IMAP service path while the browser remains authenticated.
  // GreenMail stays running; disconnecting its network isolates Roundcube from it.
  let imapNetworkDisconnected = false;
  let imapFailureText = '';
  let imapRequestEvents = [];
  try {
    const eventStart = evidence.events.length;
    execFileSync('docker', ['network', 'disconnect', 'roundcube-reference', 'greenmail'], { stdio: 'pipe' });
    imapNetworkDisconnected = true;
    const refreshResponse = page.waitForResponse(response => {
      const u = new URL(response.url());
      return u.searchParams.get('_task') === 'mail' && response.request().method() === 'POST';
    }, { timeout: 12000 }).catch(() => null);
    await refreshButton.click();
    const response = await refreshResponse;
    await page.waitForTimeout(2500);
    imapFailureText = (await page.locator('body').innerText()).slice(0, 3000);
    imapRequestEvents = evidence.events.slice(eventStart).filter(event =>
      event.type === 'request' || event.type === 'response'
    );
    await snapshot('28-imap-interruption');
    evidence.scenarios.push({
      id: 'RC-22',
      status: response && response.status() >= 400 || /(error|failed|connection|server|unable)/i.test(imapFailureText) ? 'observed' : 'partial',
      details: {
        result: 'Disconnected GreenMail from Roundcube’s private Docker network while the authenticated Inbox remained open, then activated the visible refresh control.',
        responseStatus: response?.status() ?? null,
        visibleFailureFeedback: /(error|failed|connection|server|unable)/i.test(imapFailureText),
        visibleText: imapFailureText,
        requestEvents: imapRequestEvents
      }
    });
    if (!response && !/(error|failed|connection|server|unable)/i.test(imapFailureText)) {
      throw new Error('IMAP interruption did not produce a captured request failure or visible failure feedback');
    }
  } finally {
    if (imapNetworkDisconnected) {
      execFileSync('docker', ['network', 'connect', 'roundcube-reference', 'greenmail'], { stdio: 'pipe' });
      await page.waitForTimeout(2000);
    }
  }
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('#messagelist').waitFor({ timeout: 30000 });
  await page.waitForTimeout(1200);
  const recoveryListText = await page.locator('#layout-list').innerText();
  const recoveredAfterImap = recoveryListText.includes('RC-ARRIVAL-REFRESH-001');
  await snapshot('29-imap-recovery');
  await recordScenario('RC-23', recoveredAfterImap ? 'observed' : 'partial', {
    result: 'Reconnected GreenMail to the same Docker network, reloaded the authenticated Inbox, and checked whether the synthetic message was listed again.',
    recoveredAfterImap,
    inboxText: recoveryListText.slice(0, 1200)
  });
  if (!recoveredAfterImap) throw new Error('Inbox did not recover after GreenMail IMAP connectivity was restored');

  await fs.writeFile(path.join(out, 'observations.json'), JSON.stringify(evidence, null, 2));
}
try {
  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.locator('#rcmloginuser').waitFor({ timeout: 30000 });
  await snapshot('01-login');

  // Invalid credentials: prove authentication is refused before the valid login.
  await page.locator('#rcmloginuser').fill('test1');
  await page.locator('#rcmloginpwd').fill('wrong-password-for-research-only');
  await page.locator('#rcmloginsubmit').click();
  await page.waitForTimeout(1500);
  const invalidLoginText = (await page.locator('body').innerText()).slice(0, 1800);
  const invalidLoginStayedOnForm = await page.locator('#rcmloginuser').isVisible().catch(() => false)
    && await page.locator('#rcmloginsubmit').isVisible().catch(() => false)
    && !(await page.locator('#messagelist').count());
  const invalidLoginFeedback = /(login failed|authentication failed|invalid|incorrect|wrong)/i.test(invalidLoginText);
  await snapshot('26-invalid-credentials');
  await recordScenario('RC-19', invalidLoginStayedOnForm && invalidLoginFeedback ? 'observed' : 'partial', {
    result: 'Submitted one deliberately incorrect password for the disposable test1 mailbox; no password value is retained in evidence.',
    loginFormRemainedVisible: invalidLoginStayedOnForm,
    visibleFailureFeedback: invalidLoginFeedback,
    visibleText: invalidLoginText
  });
  if (!invalidLoginStayedOnForm || !invalidLoginFeedback) {
    throw new Error('Invalid mailbox credentials did not produce a confirmed login refusal with visible feedback');
  }

  // The same disposable mailbox must still authenticate with its valid credential.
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

  const showLink = page.locator('#messagelist a[href*="_action=show"]').filter({ hasText: 'RC-SEED-INBOX-001' }).first();
  const showHref = await showLink.getAttribute('href');
  if (!showHref) throw new Error('The seeded message has no observed full-message link');
  // A row click only selects the message in Roundcube's preview pane. Follow its actual
  // subject link to exercise the full-message show action and its read-state transition.
  await page.goto(new URL(showHref, base).toString(), { waitUntil: 'domcontentloaded' });
  await page.locator('#messagebody').waitFor({ timeout: 20000 });
  await page.locator('#messagebody').getByText('Synthetic incoming message for Roundcube runtime observation.').waitFor({ timeout: 10000 });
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

  // Reopen the saved draft from its observed Drafts-folder link and verify field restoration.
  await page.goto(base + '/?_task=mail&_mbox=Drafts', { waitUntil: 'domcontentloaded' });
  await page.locator('#messagelist').waitFor({ timeout: 30000 });
  const draftLink = page.locator('#messagelist a').filter({ hasText: 'RC-DRAFT-001' }).first();
  const draftHref = await draftLink.getAttribute('href');
  if (!draftHref) throw new Error('Draft row did not expose a reopen link');
  await page.goto(new URL(draftHref, base).toString(), { waitUntil: 'domcontentloaded' });
  await page.locator('#compose-subject').waitFor({ timeout: 20000 });
  const reopenedDraft = {
    recipient: await page.locator('#_to').inputValue(),
    subject: await page.locator('#compose-subject').inputValue(),
    body: await page.locator('#composebody').inputValue()
  };
  await snapshot('09-draft-reopened');
  if (reopenedDraft.subject !== 'RC-DRAFT-001' || !reopenedDraft.body.includes('Synthetic draft body')) {
    throw new Error('Reopened draft did not restore the original subject/body');
  }
  await recordScenario('RC-07', 'observed', {
    result: 'Opened the saved draft using the Drafts-folder action and verified recipient, subject, and body restoration.',
    reopenedDraft
  });

  // Confirm the saved response persists and is selectable in a fresh compose session.
  await page.goto(base + '/?_task=mail', { waitUntil: 'domcontentloaded' });
  await page.locator('#messagelist').waitFor({ timeout: 30000 });
  const composeAgain = page.locator('a.compose:not(.hidden)').first();
  if (await composeAgain.count()) {
    await composeAgain.click();
  } else {
    await page.getByText('Compose', { exact: true }).first().click();
  }
  await page.locator('#composebody').waitFor({ timeout: 20000 });
  await page.locator('a[data-popup="responses-menu"]').click();
  await page.waitForTimeout(500);
  await snapshot('10-responses-menu');
  const responseChoice = page.locator('a.insertresponse').filter({ hasText: 'RC reusable greeting' }).first();
  if (!await responseChoice.count()) {
    await recordScenario('RC-08', 'partial', {
      result: 'Saved response did not appear as a selectable menu item in the fresh compose session.',
      menuText: (await page.locator('body').innerText()).slice(0, 2000)
    });
    throw new Error('Saved response was not selectable in a fresh compose session');
  }
  await responseChoice.click();
  await page.waitForTimeout(700);
  const insertedBody = await page.locator('#composebody').inputValue();
  await snapshot('11-response-inserted');
  if (!insertedBody.includes('Hello, this is a saved synthetic response.')) {
    throw new Error('Saved response text was not inserted into the compose body');
  }
  await recordScenario('RC-08', 'observed', {
    result: 'Saved response remained available after navigation and was inserted into the new compose body.',
    insertedBody,
    subjectAfterInsertion: await page.locator('#compose-subject').inputValue()
  });

  // Send an individual message only to the same synthetic GreenMail mailbox.
  const visibleRecipientInput = page.locator('#compose_to .recipient-input li.input input');
  await visibleRecipientInput.fill('test1@example.com');
  await visibleRecipientInput.press(',');
  await visibleRecipientInput.press('Tab');
  await page.waitForTimeout(500);
  const serializedRecipient = await page.locator('#_to').inputValue();
  if (!serializedRecipient.includes('test1@example.com')) {
    throw new Error('Recipient chip was not serialized into Roundcube form data: ' + serializedRecipient);
  }
  await page.locator('#compose-subject').fill('RC-SENT-001');
  const sendBody = insertedBody + '\nIndividual-send runtime verification.';
  await page.locator('#composebody').fill(sendBody);
  await snapshot('12-compose-before-send');
  await page.locator('button.send, button[type="submit"].send').first().click();
  await page.locator('#compose-subject').waitFor({ state: 'hidden', timeout: 20000 });
  await page.waitForTimeout(1000);
  await snapshot('13-after-individual-send');
  await recordScenario('RC-09', 'observed', {
    result: 'Submitted an individual message through the Roundcube Send control to the same local synthetic mailbox.',
    recipient: 'test1@example.com',
    subject: 'RC-SENT-001',
    visibleText: (await page.locator('body').innerText()).slice(0, 1800)
  });

  await page.goto(base + '/?_task=mail&_mbox=Sent', { waitUntil: 'domcontentloaded' });
  await page.locator('#messagelist').waitFor({ timeout: 30000 });
  await page.waitForTimeout(1000);
  const sentText = await page.locator('#layout-list').innerText();
  await snapshot('14-sent-folder');
  await recordScenario('RC-10', sentText.includes('RC-SENT-001') ? 'observed' : 'partial', {
    result: 'Checked Sent folder after individual send.',
    sentSubjectVisible: sentText.includes('RC-SENT-001'),
    visibleText: sentText.slice(0, 1800)
  });

  await runFollowupScenarios();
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
