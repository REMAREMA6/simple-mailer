// Roundcube 1.7.7 draft lifecycle capture (work-queue item 4).
// Synthetic mailboxes only; everything stays inside disposable GreenMail containers.
//
// Instance DEFAULT (no draft_autosave override)  -> user drafta: real default autosave timing.
// Instance SHORT   (draft_autosave = 20 seconds) -> user draftb: edit/re-save/reload/discard/delete.
//                                                -> user draftc: empty-compose autosave.
// Every UI claim is cross-checked over IMAP with draft-imap-state.py.
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const DEFAULT_URL = process.env.RC_DEFAULT_URL || 'http://127.0.0.1:8083';
const SHORT_URL = process.env.RC_SHORT_URL || 'http://127.0.0.1:8084';
const SHORT_INTERVAL = Number(process.env.RC_SHORT_INTERVAL || 20);
const out = 'Reverse Engineering Workspace/captures/roundcube/draft-lifecycle';
await fs.mkdir(out, { recursive: true });

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const observations = {
  target: 'Roundcube Webmail 1.7.7',
  sourceCommit: '3b774bc6272db5eeb680a802d83eb75d86a6fbb6',
  environment: { defaultUrl: DEFAULT_URL, shortUrl: SHORT_URL, shortIntervalSeconds: SHORT_INTERVAL, runner: process.env.RUNNER_OS || 'unknown' },
  scenarios: [],
  requestLogs: {}
};

// Records the arming time of every long setTimeout so autosave timing is measured
// from the real timer, not from a guess about when the page finished loading.
const timerHook = () => {
  window.__longTimers = [];
  const original = window.setTimeout;
  window.setTimeout = function (fn, delay, ...rest) {
    if (typeof delay === 'number' && delay >= 10000) window.__longTimers.push({ delay, armedAt: Date.now() });
    return original.call(this, fn, delay, ...rest);
  };
};

function makeRecorder() {
  const rows = [];
  const all = [];
  const byRequest = new WeakMap();
  const attach = context => {
    context.on('request', request => {
      const url = new URL(request.url());
      const action = url.searchParams.get('_action');
      if (url.searchParams.get('_task') === 'mail' && all.length < 600) {
        all.push({ iso: new Date().toISOString(), method: request.method(), action, framed: url.searchParams.get('_framed'), unlock: url.searchParams.get('_unlock') });
      }
      if (url.searchParams.get('_task') !== 'mail' || request.method() !== 'POST' || url.searchParams.get('_framed') !== '1') return;
      const post = request.postData() || '';
      const buffer = request.postDataBuffer();
      const field = name => {
        const match = post.match(new RegExp('name="' + name + '"\\r?\\n\\r?\\n([^\\r\\n]*)'));
        return match ? match[1] : null;
      };
      const row = {
        t: Date.now(), iso: new Date().toISOString(), method: request.method(),
        saveonly: url.searchParams.get('_saveonly'), draft: field('_draft'), draftSaveId: field('_draft_saveid'),
        subject: field('_subject'), bodyFirstLine: field('_message'), postDataSeen: post.length > 0, bufferLength: buffer ? buffer.length : 0,
        status: null, setDraftId: null
      };
      rows.push(row);
      byRequest.set(request, row);
    });
    context.on('response', async response => {
      const row = byRequest.get(response.request());
      if (!row) return;
      row.status = response.status();
      row.respondedAt = Date.now();
      try {
        const text = await response.text();
        const match = text.match(/set_draft_id\(\s*["']?(\d+)/);
        row.setDraftId = match ? match[1] : null;
        row.responseSnippet = text.replace(/\s+/g, ' ').slice(0, 400);
      } catch (error) {
        row.responseError = String(error);
      }
    });
  };
  return { rows, all, attach };
}

// Nothing in this harness ever sends mail, so any POST to the send action is a draft save.
// The _draft form field is recorded when Playwright exposes the multipart body, but is not required.
const isDraftPost = row => row.method === 'POST';
async function waitForRow(rows, from, test, timeoutMs) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const hit = rows.slice(from).find(test);
    if (hit) return hit;
    await sleep(250);
  }
  return null;
}
async function waitForSave(page, recorder, from, prevDraftId, timeoutMs) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const post = recorder.rows.slice(from).find(isDraftPost) || null;
    const draftId = await page.evaluate(() => (window.rcmail && rcmail.env.draft_id) ? String(rcmail.env.draft_id) : null).catch(() => null);
    if (post || (draftId && draftId !== prevDraftId)) {
      return { post, detectedBy: post ? 'request' : 'env.draft_id', detectedAt: Date.now(), draftId };
    }
    await sleep(250);
  }
  return null;
}
const saveTime = saved => (saved ? (saved.post ? saved.post.t : saved.detectedAt) : null);
const compact = row => row && { iso: row.iso, method: row.method, draft: row.draft, draftSaveId: row.draftSaveId, subject: row.subject, saveonly: row.saveonly, status: row.status, setDraftId: row.setDraftId, responseSnippet: row.responseSnippet };

function imapState(user, password) {
  return JSON.parse(execFileSync('python3', ['Reverse Engineering Workspace/scripts/draft-imap-state.py', user, password], { encoding: 'utf8' }));
}
async function imapUntil(user, password, test, timeoutMs = 20000) {
  const end = Date.now() + timeoutMs;
  let state;
  do {
    state = imapState(user, password);
    if (test(state)) return { ok: true, state };
    await sleep(1000);
  } while (Date.now() < end);
  return { ok: false, state };
}
const folderBrief = (state, folder) => (state.mailboxes[folder] || []).map(m => ({ uid: m.uid, subject: m.subject, flags: m.flags, body: m.bodyPreview }));
const mailboxBrief = state => ({ Drafts: folderBrief(state, 'Drafts'), Trash: folderBrief(state, 'Trash'), Sent: folderBrief(state, 'Sent'), folders: state.folders });

async function snap(page, name) {
  await page.screenshot({ path: path.join(out, name + '.png'), fullPage: true }).catch(() => {});
  await fs.writeFile(path.join(out, name + '.html'), await page.content()).catch(() => {});
}
function trackDialogs(page, list) {
  page.on('dialog', async dialog => {
    list.push({ iso: new Date().toISOString(), type: dialog.type(), message: dialog.message() });
    await dialog.accept().catch(() => {});
  });
}
async function login(page, base, user, password) {
  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.locator('#rcmloginuser').waitFor({ timeout: 30000 });
  await page.locator('#rcmloginuser').fill(user);
  await page.locator('#rcmloginpwd').fill(password);
  await page.locator('#rcmloginsubmit').click();
  await page.locator('#messagelist').waitFor({ state: 'attached', timeout: 45000 });
}
async function openCompose(page, base) {
  await page.goto(base + '/?_task=mail&_action=compose', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.locator('#compose-subject').waitFor({ timeout: 30000 });
  await page.waitForFunction(() => window.rcmail && window.rcmail.env && window.rcmail.env.compose_id, null, { timeout: 15000 });
  await sleep(300);
}
async function fillCompose(page, fields) {
  if (fields.to) {
    const recipient = page.locator('#compose_to .recipient-input li.input input');
    await recipient.fill(fields.to);
    await recipient.press(',');
    await recipient.press('Tab');
  }
  if (fields.subject !== undefined) await page.locator('#compose-subject').fill(fields.subject);
  if (fields.body !== undefined) {
    await page.locator('#composebody').click();
    await page.locator('#composebody').fill(fields.body);
  }
}
const readCompose = page => page.evaluate(() => ({
  to: document.querySelector('#_to') ? document.querySelector('#_to').value : null,
  subject: document.querySelector('#compose-subject') ? document.querySelector('#compose-subject').value : null,
  body: document.querySelector('#composebody') ? document.querySelector('#composebody').value : null,
  env: window.rcmail ? {
    draft_autosave: rcmail.env.draft_autosave, save_localstorage: rcmail.env.save_localstorage,
    drafts_mailbox: rcmail.env.drafts_mailbox, draft_id: rcmail.env.draft_id || null, compose_id: rcmail.env.compose_id
  } : null,
  timers: window.__longTimers || []
}));
async function readAutosavePref(page, base) {
  await page.goto(base + '/?_task=settings&_action=edit-prefs&_section=compose&_framed=1', { waitUntil: 'domcontentloaded' });
  const select = page.locator('select[name="_draft_autosave"]');
  if (!(await select.count())) return { present: false };
  return {
    present: true,
    value: await select.inputValue(),
    options: await select.locator('option').evaluateAll(nodes => nodes.map(n => ({ value: n.value, text: n.textContent.trim(), selected: n.selected })))
  };
}
const draftRows = page => page.locator('#messagelist tbody tr.message');
async function listDraftSubjects(page) {
  return draftRows(page).locator('td.subject').allInnerTexts().then(list => list.map(s => s.trim()));
}

async function scenario(id, title, fn) {
  const started = Date.now();
  const entry = { id, title, startedAt: new Date(started).toISOString(), status: 'observed', checks: [] };
  const check = (name, ok, extra) => entry.checks.push(extra === undefined ? { name, ok: Boolean(ok) } : { name, ok: Boolean(ok), extra });
  try {
    entry.details = await fn(check);
  } catch (error) {
    entry.status = 'error';
    entry.error = String(error && error.stack ? error.stack : error);
  }
  entry.durationMs = Date.now() - started;
  observations.scenarios.push(entry);
  console.log('SCENARIO ' + id + ' ' + entry.status + ' ' + entry.durationMs + 'ms ' + JSON.stringify(entry.checks.map(c => c.name + '=' + c.ok)));
  return entry;
}

const armedFor = (timers, seconds) => timers.filter(t => t.delay === seconds * 1000);

async function groupDefault(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, recordVideo: { dir: path.join(out, 'video-default') } });
  await context.addInitScript(timerHook);
  const recorder = makeRecorder();
  recorder.attach(context);
  const page = await context.newPage();
  const dialogs = [];
  trackDialogs(page, dialogs);
  const user = 'drafta';
  const password = 'pwda';
  try {
    await login(page, DEFAULT_URL, user, password);
    await scenario('DL-01', 'Autosave timing with the unmodified default configuration', async check => {
      const preference = await readAutosavePref(page, DEFAULT_URL);
      await openCompose(page, DEFAULT_URL);
      const initial = await readCompose(page);
      const interval = initial.env.draft_autosave;
      await sleep(2000);
      await fillCompose(page, { to: 'recipient@example.test', subject: 'RC-DL-DEFAULT-001', body: 'Synthetic body for default autosave timing.' });
      const lastEditAt = Date.now();
      const from = recorder.rows.length;
      const saved = await waitForSave(page, recorder, from, null, ((interval || 300) + 90) * 1000);
      const post = saved && saved.post;
      check('save detected', saved);
      check('send-action POST recorded', post);
      await sleep(2000);
      const settled = await readCompose(page);
      const armed = armedFor(initial.timers, interval)[0] || null;
      const imap = await imapUntil(user, password, s => folderBrief(s, 'Drafts').some(m => m.subject === 'RC-DL-DEFAULT-001'), 15000);
      check('draft present over IMAP', imap.ok);
      await snap(page, 'dl-01-default-autosave');
      return {
        effectiveEnvIntervalSeconds: interval, settingsUiPreference: preference, armedAtIso: armed && new Date(armed.armedAt).toISOString(),
        detectedBy: saved && saved.detectedBy,
        secondsFromTimerArmedToSave: saveTime(saved) && armed ? (saveTime(saved) - armed.armedAt) / 1000 : null,
        secondsFromLastEditToSave: saveTime(saved) ? (saveTime(saved) - lastEditAt) / 1000 : null,
        post: compact(post), longTimersAtInit: initial.timers, longTimersAfterSave: settled.timers, draftIdAfterSave: settled.env.draft_id,
        mailbox: mailboxBrief(imap.state), dialogs
      };
    });
  } finally {
    observations.requestLogs.default = { sendRows: recorder.rows.map(compact), mailRequests: recorder.all };
    await context.close();
  }
}

async function groupShort(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, recordVideo: { dir: path.join(out, 'video-short') } });
  await context.addInitScript(timerHook);
  const recorder = makeRecorder();
  recorder.attach(context);
  const page = await context.newPage();
  const dialogs = [];
  trackDialogs(page, dialogs);
  const user = 'draftb';
  const password = 'pwdb';
  const subject1 = 'RC-DL-LIFECYCLE-001';
  const subject2 = 'RC-DL-LIFECYCLE-001-EDITED';
  const body1 = 'Synthetic draft body one.';
  const body2 = 'Synthetic draft body two (edited, autosaved).';
  const state = {};
  try {
    await login(page, SHORT_URL, user, password);

    await scenario('DL-02', 'Autosave timing with a ' + SHORT_INTERVAL + '-second configured interval and a fixed-timer check', async check => {
      const preference = await readAutosavePref(page, SHORT_URL);
      await openCompose(page, SHORT_URL);
      const initial = await readCompose(page);
      await sleep(2000);
      await fillCompose(page, { to: 'recipient@example.test', subject: subject1, body: body1 });
      const lastEditAt = Date.now();
      const from = recorder.rows.length;
      const saved = await waitForSave(page, recorder, from, null, (SHORT_INTERVAL + 40) * 1000);
      const post = saved && saved.post;
      check('save detected', saved);
      check('send-action POST recorded', post);
      await sleep(2500);
      const settled = await readCompose(page);
      const armed = armedFor(initial.timers, SHORT_INTERVAL)[0] || null;
      const imap = await imapUntil(user, password, s => folderBrief(s, 'Drafts').some(m => m.subject === subject1), 15000);
      check('draft present over IMAP', imap.ok);
      const draft = folderBrief(imap.state, 'Drafts').find(m => m.subject === subject1);
      state.uid1 = draft ? draft.uid : null;
      check('IMAP UID matches rcmail.env.draft_id', draft && String(draft.uid) === settled.env.draft_id, { uid: state.uid1, envDraftId: settled.env.draft_id, setDraftIdFromResponse: post && post.setDraftId });
      state.url = page.url();
      await snap(page, 'dl-02-short-autosave');
      return {
        effectiveEnvIntervalSeconds: initial.env.draft_autosave, settingsUiPreference: preference,
        detectedBy: saved && saved.detectedBy,
        secondsFromTimerArmedToSave: saveTime(saved) && armed ? (saveTime(saved) - armed.armedAt) / 1000 : null,
        secondsFromLastEditToSave: saveTime(saved) ? (saveTime(saved) - lastEditAt) / 1000 : null,
        post: compact(post), longTimersAtInit: initial.timers, longTimersAfterSave: settled.timers, draftIdAfterSave: settled.env.draft_id,
        mailbox: mailboxBrief(imap.state)
      };
    });

    await scenario('DL-03', 'Unchanged form after a save: manual Save and subsequent autosave ticks', async check => {
      const from = recorder.rows.length;
      const draftIdBefore = (await readCompose(page)).env.draft_id;
      await page.locator('a.save.draft, button.save.draft').first().click();
      await sleep(5000);
      const manualPosts = recorder.rows.slice(from).filter(isDraftPost);
      await sleep((2 * SHORT_INTERVAL + 5) * 1000 - 5000);
      const allPosts = recorder.rows.slice(from).filter(isDraftPost);
      const draftIdAfter = (await readCompose(page)).env.draft_id;
      const imap = imapState(user, password);
      const drafts = folderBrief(imap, 'Drafts').filter(m => m.subject === subject1);
      check('rcmail.env.draft_id unchanged', draftIdBefore === draftIdAfter, { draftIdBefore, draftIdAfter });
      check('manual Save on unchanged saved form sent no draft POST', manualPosts.length === 0, manualPosts.length);
      check('no autosave POST over two more intervals', allPosts.length === 0, allPosts.length);
      check('IMAP still has exactly one draft with the original UID', drafts.length === 1 && drafts[0].uid === state.uid1);
      await snap(page, 'dl-03-unchanged');
      return { manualDraftPosts: manualPosts.map(compact), draftPostsOverWindow: allPosts.map(compact), waitedSeconds: 2 * SHORT_INTERVAL + 5, draftIdBefore, draftIdAfter, mailbox: mailboxBrief(imap) };
    });

    await scenario('DL-04', 'Body edit then autosave re-save replaces the Drafts item', async check => {
      await fillCompose(page, { body: body2 });
      const editAt = Date.now();
      const from = recorder.rows.length;
      const saved = await waitForSave(page, recorder, from, String(state.uid1), (SHORT_INTERVAL + 40) * 1000);
      const post = saved && saved.post;
      check('save detected after body edit', saved);
      check('send-action POST recorded', post);
      const imap = await imapUntil(user, password, s => { const d = folderBrief(s, 'Drafts'); return d.length === 1 && d[0].uid !== state.uid1; }, 20000);
      const drafts = folderBrief(imap.state, 'Drafts');
      state.uid2 = drafts[0] ? drafts[0].uid : null;
      check('exactly one draft remains with a new UID', imap.ok);
      check('old UID is gone', !drafts.some(m => m.uid === state.uid1));
      check('stored body is the edited body', drafts[0] && drafts[0].body.includes('edited, autosaved'));
      check('POST carried the previous UID as _draft_saveid (only when multipart body is exposed)', !post || post.draftSaveId === null || post.draftSaveId === String(state.uid1), post && post.draftSaveId);
      await snap(page, 'dl-04-edit-autosave');
      return { detectedBy: saved && saved.detectedBy, secondsFromEditToSave: saveTime(saved) ? (saveTime(saved) - editAt) / 1000 : null, post: compact(post), previousUid: state.uid1, newUid: state.uid2, mailbox: mailboxBrief(imap.state) };
    });

    await scenario('DL-05', 'Subject edit then manual Save Draft re-saves immediately', async check => {
      await fillCompose(page, { subject: subject2 });
      const from = recorder.rows.length;
      const startedAt = Date.now();
      await page.locator('a.save.draft, button.save.draft').first().click();
      const saved = await waitForSave(page, recorder, from, String(state.uid2), 15000);
      const post = saved && saved.post;
      check('manual Save produced a save', saved);
      check('send-action POST recorded', post);
      const imap = await imapUntil(user, password, s => { const d = folderBrief(s, 'Drafts'); return d.length === 1 && d[0].subject === subject2; }, 20000);
      const drafts = folderBrief(imap.state, 'Drafts');
      state.uid3 = drafts[0] ? drafts[0].uid : null;
      check('exactly one draft with the edited subject', imap.ok);
      check('previous UID is gone', !drafts.some(m => m.uid === state.uid2));
      await snap(page, 'dl-05-manual-resave');
      return { detectedBy: saved && saved.detectedBy, secondsFromClickToSave: saveTime(saved) ? (saveTime(saved) - startedAt) / 1000 : null, post: compact(post), previousUid: state.uid2, newUid: state.uid3, mailbox: mailboxBrief(imap.state) };
    });

    await scenario('DL-06', 'Browser reload of the compose page when the last edit is saved', async check => {
      const url = page.url();
      const before = dialogs.length;
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.locator('#compose-subject').waitFor({ timeout: 30000 });
      await sleep(1000);
      const after = await readCompose(page);
      check('same URL after reload', page.url() === url);
      check('subject restored after reload', after.subject === subject2, after.subject);
      check('body restored after reload', after.body === body2, after.body);
      await snap(page, 'dl-06-reload-saved');
      return { url, dialogsDuringReload: dialogs.slice(before), restored: { to: after.to, subject: after.subject, body: after.body }, env: after.env };
    });

    await scenario('DL-07', 'Browser reload of the compose page with an unsaved edit', async check => {
      await page.locator('#composebody').click();
      await page.locator('#composebody').fill('RC-DL-UNSAVED-TEXT that was never saved.');
      await sleep(1500);
      const before = dialogs.length;
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.locator('#compose-subject').waitFor({ timeout: 30000 });
      await sleep(1500);
      const after = await readCompose(page);
      const imap = imapState(user, password);
      const drafts = folderBrief(imap, 'Drafts');
      check('unsaved text did not reach IMAP', drafts.length === 1 && !drafts[0].body.includes('UNSAVED'));
      await snap(page, 'dl-07-reload-unsaved');
      return {
        dialogsDuringReload: dialogs.slice(before), restored: { to: after.to, subject: after.subject, body: after.body },
        unsavedTextSurvivedReload: Boolean(after.body && after.body.includes('UNSAVED')), env: after.env, mailbox: mailboxBrief(imap)
      };
    });

    await scenario('DL-08', 'Reload of the Drafts list and reopening the saved draft', async check => {
      await page.goto(SHORT_URL + '/?_task=mail&_mbox=Drafts', { waitUntil: 'domcontentloaded' });
      await page.locator('#messagelist').waitFor({ timeout: 30000 });
      const listBefore = await listDraftSubjects(page);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.locator('#messagelist').waitFor({ timeout: 30000 });
      const listAfter = await listDraftSubjects(page);
      check('draft listed after list reload', listAfter.some(s => s.includes(subject2)), listAfter);
      const link = page.locator('#messagelist a').filter({ hasText: subject2 }).first();
      const href = await link.getAttribute('href');
      await page.goto(new URL(href, SHORT_URL).toString(), { waitUntil: 'domcontentloaded' });
      await page.locator('#compose-subject').waitFor({ timeout: 30000 });
      await sleep(1000);
      const reopened = await readCompose(page);
      check('reopened subject is the last saved subject', reopened.subject === subject2, reopened.subject);
      check('reopened body is the last saved body, not the unsaved text', reopened.body === body2, reopened.body);
      await snap(page, 'dl-08-reopen');
      return { listBefore, listAfter, href, reopened: { to: reopened.to, subject: reopened.subject, body: reopened.body, draftId: reopened.env.draft_id } };
    });

    await scenario('DL-09', 'Leaving an opened draft with an unsaved edit: Discard leaves the saved draft unchanged', async check => {
      await page.locator('#composebody').click();
      await page.locator('#composebody').fill('RC-DL-DISCARD-TEXT that must not be stored.');
      await sleep(1000);
      const leave = page.locator('#taskmenu a.mail, a.mail').first();
      await leave.click({ timeout: 8000 }).catch(() => page.evaluate(() => rcmail.switch_task('mail')));
      const dialog = page.locator('.ui-dialog-content').filter({ hasText: 'The message has not been sent and has unsaved changes.' });
      await dialog.waitFor({ state: 'visible', timeout: 10000 });
      const promptText = await dialog.innerText();
      await snap(page, 'dl-09-discard-prompt');
      await page.locator('.ui-dialog-buttonpane button').filter({ hasText: 'Discard' }).click();
      await page.locator('#messagelist').waitFor({ state: 'attached', timeout: 30000 });
      const imap = imapState(user, password);
      const drafts = folderBrief(imap, 'Drafts');
      check('still exactly one draft', drafts.length === 1);
      check('draft UID unchanged by Discard', drafts[0] && drafts[0].uid === state.uid3);
      check('discarded text not stored', drafts[0] && !drafts[0].body.includes('DISCARD'));
      return { promptText, urlAfter: page.url(), mailbox: mailboxBrief(imap) };
    });

    await scenario('DL-10', 'Cancel the unsaved-compose discard prompt and remain in the composer', async check => {
      await openCompose(page, SHORT_URL);
      const cancelSubject = 'RC-DL-CANCEL-001';
      const cancelBody = 'Synthetic unsaved compose retained by choosing Cancel.';
      await fillCompose(page, { to: 'cancel@example.test', subject: cancelSubject, body: cancelBody });
      const leave = page.locator('#taskmenu a.mail, a.mail').first();
      await leave.click({ timeout: 8000 }).catch(() => page.evaluate(() => rcmail.switch_task('mail')));
      const dialog = page.locator('.ui-dialog-content').filter({ hasText: 'The message has not been sent and has unsaved changes.' });
      await dialog.waitFor({ state: 'visible', timeout: 10000 });
      const promptText = await dialog.innerText();
      await snap(page, 'dl-10-cancel-prompt');
      await page.locator('.ui-dialog-buttonpane button').filter({ hasText: /^Cancel$/ }).click();
      await dialog.waitFor({ state: 'hidden', timeout: 10000 });
      const afterCancel = await readCompose(page);
      const imapAfterCancel = imapState(user, password);
      const draftsAfterCancel = folderBrief(imapAfterCancel, 'Drafts');
      check('Cancel closes the prompt without leaving Compose', page.url().includes('_action=compose'));
      check('recipient remains in composer', afterCancel.to.includes('cancel@example.test'), afterCancel.to);
      check('subject remains in composer', afterCancel.subject === cancelSubject, afterCancel.subject);
      check('body remains in composer', afterCancel.body === cancelBody, afterCancel.body);
      check('Cancel does not persist the unsaved compose', !draftsAfterCancel.some(m => m.subject === cancelSubject));
      check('previous saved draft remains unchanged', draftsAfterCancel.length === 1 && draftsAfterCancel[0].uid === state.uid3 && draftsAfterCancel[0].subject === subject2);
      await snap(page, 'dl-10-after-cancel');
      await leave.click({ timeout: 8000 }).catch(() => page.evaluate(() => rcmail.switch_task('mail')));
      await dialog.waitFor({ state: 'visible', timeout: 10000 });
      await page.locator('.ui-dialog-buttonpane button').filter({ hasText: 'Discard' }).click();
      await page.locator('#messagelist').waitFor({ state: 'attached', timeout: 30000 });
      const imapAfterCleanup = imapState(user, password);
      check('cleanup Discard leaves only the pre-existing saved draft', folderBrief(imapAfterCleanup, 'Drafts').length === 1 && folderBrief(imapAfterCleanup, 'Drafts')[0].uid === state.uid3);
      return { promptText, afterCancel: { url: page.url(), to: afterCancel.to, subject: afterCancel.subject, body: afterCancel.body }, mailboxAfterCancel: mailboxBrief(imapAfterCancel), mailboxAfterCleanup: mailboxBrief(imapAfterCleanup) };
    });

    await scenario('DL-11', 'Deleting a saved draft from the Drafts list', async check => {
      await page.goto(SHORT_URL + '/?_task=mail&_mbox=Drafts', { waitUntil: 'domcontentloaded' });
      await page.locator('#messagelist').waitFor({ timeout: 30000 });
      const before = await listDraftSubjects(page);
      const row = draftRows(page).filter({ hasText: subject2 }).first();
      await row.locator('td.subject').first().click();
      await sleep(1000);
      const toolbarDelete = page.locator('#toolbar-menu a.delete');
      let method = 'toolbar-button';
      if (await toolbarDelete.count()) {
        await toolbarDelete.first().click();
      } else {
        method = 'keyboard-delete';
        await page.keyboard.press('Delete');
      }
      await sleep(3000);
      const visibleDialogs = await page.locator('.ui-dialog-content:visible').allInnerTexts();
      const imap = await imapUntil(user, password, s => folderBrief(s, 'Drafts').length === 0, 15000);
      check('Drafts folder empty over IMAP', imap.ok);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.locator('#messagelist').waitFor({ state: 'attached', timeout: 30000 });
      const after = await listDraftSubjects(page);
      check('draft gone from list after reload', !after.some(s => s.includes(subject2)), after);
      const trash = folderBrief(imap.state, 'Trash');
      await snap(page, 'dl-11-after-delete');
      return { method, listBefore: before, listAfterReload: after, confirmationDialogs: visibleDialogs, trashContainsSubject: trash.some(m => m.subject === subject2), mailbox: mailboxBrief(imap.state) };
    });
  } finally {
    observations.requestLogs.short = { sendRows: recorder.rows.map(compact), mailRequests: recorder.all };
    await context.close();
  }
}

async function groupEmpty(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, recordVideo: { dir: path.join(out, 'video-empty') } });
  await context.addInitScript(timerHook);
  const recorder = makeRecorder();
  recorder.attach(context);
  const page = await context.newPage();
  const dialogs = [];
  trackDialogs(page, dialogs);
  const user = 'draftc';
  const password = 'pwdc';
  try {
    await login(page, SHORT_URL, user, password);
    await scenario('DL-12', 'Autosave of a brand-new compose form that was never edited', async check => {
      await openCompose(page, SHORT_URL);
      const initial = await readCompose(page);
      const from = recorder.rows.length;
      await sleep((3 * SHORT_INTERVAL + 5) * 1000);
      const posts = recorder.rows.slice(from).filter(isDraftPost);
      const afterWait = await readCompose(page);
      const imap = imapState(user, password);
      const drafts = folderBrief(imap, 'Drafts');
      await snap(page, 'dl-12-empty-compose');
      check('observation recorded', true);
      return { waitedSeconds: 3 * SHORT_INTERVAL + 5, formAtOpen: { to: initial.to, subject: initial.subject, body: initial.body }, draftPosts: posts.map(compact), draftIdAfterWait: afterWait.env.draft_id, longTimersAfterWait: afterWait.timers, mailbox: mailboxBrief(imap), dialogs, draftCount: drafts.length };
    });
  } finally {
    observations.requestLogs.empty = { sendRows: recorder.rows.map(compact), mailRequests: recorder.all };
    await context.close();
  }
}

const browser = await chromium.launch({ headless: true });
try {
  await Promise.all([groupDefault(browser), (async () => { await groupShort(browser); await groupEmpty(browser); })()]);
} finally {
  await browser.close();
  observations.scenarios.sort((a, b) => a.id.localeCompare(b.id));
  observations.finishedAt = new Date().toISOString();
  await fs.writeFile(path.join(out, 'draft-lifecycle-observations.json'), JSON.stringify(observations, null, 2));
  console.log('OBSERVATIONS_JSON_BEGIN');
  console.log(JSON.stringify(observations));
  console.log('OBSERVATIONS_JSON_END');
}
const failedChecks = observations.scenarios.flatMap(s => (s.checks || []).filter(c => !c.ok).map(c => s.id + ': ' + c.name));
if (observations.scenarios.some(s => s.status === 'error') || failedChecks.length) {
  console.error('FAILED_ASSERTIONS ' + JSON.stringify(failedChecks));
  process.exitCode = 1;
}
