import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.env.ROUNDCUBE_SMTP_FAULT_URL || 'http://127.0.0.1:8082';
const out = 'Reverse Engineering Workspace/captures/roundcube/smtp-faults';
await fs.mkdir(out, { recursive: true });
const evidence = { target:'Roundcube Webmail 1.7.7', smtpSink:'isolated custom SMTP fault server', cases:[], events:[] };
const browser = await chromium.launch({headless:true});
const context = await browser.newContext({viewport:{width:1440,height:1000},recordVideo:{dir:out}});
let page = await context.newPage();
const inboxPage = page;
page.on('request',r=>{const u=new URL(r.url());evidence.events.push({type:'request',method:r.method(),path:u.pathname,task:u.searchParams.get('_task'),action:u.searchParams.get('_action')});});
page.on('response',r=>{const u=new URL(r.url());evidence.events.push({type:'response',status:r.status(),method:r.request().method(),path:u.pathname,task:u.searchParams.get('_task'),action:u.searchParams.get('_action')});});
async function snapshot(name){await page.screenshot({path:path.join(out,name+'.png'),fullPage:true});await fs.writeFile(path.join(out,name+'.html'),await page.content());}
async function login(){
 await page.goto(base,{waitUntil:'domcontentloaded',timeout:60000});
 await page.locator('#rcmloginuser').waitFor({timeout:30000});
 await page.locator('#rcmloginuser').fill('test1');
 await page.locator('#rcmloginpwd').fill('pwd1');
 await page.locator('#rcmloginsubmit').click();
 await page.locator('#messagelist').waitFor({state:'attached',timeout:45000});
 await page.locator('#rcmloginuser').waitFor({state:'hidden',timeout:15000});
 await page.getByText('Inbox',{exact:true}).first().waitFor({state:'visible',timeout:15000});
}
async function openCompose(recipient,subject,body){
 if(page!==inboxPage && !page.isClosed()) await page.close().catch(()=>{});
 page=inboxPage;
 await page.goto(base+'/?_task=mail',{waitUntil:'domcontentloaded'});
 await page.locator('#messagelist').waitFor({state:'attached',timeout:20000});
 const compose=page.locator('a[title="Create a new message"]:visible').first();
 await compose.waitFor({state:'visible',timeout:15000});
 const popupPromise=page.waitForEvent('popup',{timeout:1500}).catch(()=>null);
 await compose.click();
 const popup=await popupPromise;
 if(popup){
  page=popup;
  page.on('request',r=>{const u=new URL(r.url());evidence.events.push({type:'request',method:r.method(),path:u.pathname,task:u.searchParams.get('_task'),action:u.searchParams.get('_action'),page:'compose-popup'});});
  page.on('response',r=>{const u=new URL(r.url());evidence.events.push({type:'response',status:r.status(),method:r.request().method(),path:u.pathname,task:u.searchParams.get('_task'),action:u.searchParams.get('_action'),page:'compose-popup'});});
  page.on('console',m=>evidence.events.push({type:'console',level:m.type(),text:m.text().slice(0,500),page:'compose-popup'}));
  await page.waitForLoadState('domcontentloaded').catch(()=>{});
 }
 await page.locator('#compose-subject').waitFor({timeout:25000});
 const to=page.locator('#compose_to .recipient-input li.input input');
 await to.waitFor({state:'visible',timeout:10000});
 await to.fill(recipient); await to.press(','); await to.press('Tab');
 const serialized=await page.locator('#_to').inputValue();
 if(!serialized.toLowerCase().includes(recipient.toLowerCase())) throw new Error('Recipient was not committed: '+serialized);
 await page.locator('#compose-subject').fill(subject);
 await page.locator('#composebody').fill(body);
}
async function submitCase(test){
 await fs.writeFile(path.join(out,'control.json'),JSON.stringify({mode:test.mode||'normal'}));
 await openCompose(test.recipient,test.subject,'Synthetic SMTP fault case: '+test.id);
 const start=evidence.events.length;
 await snapshot(test.id+'-before-send');
 await page.locator('button.send,button[type="submit"].send').first().click();
 await page.waitForTimeout(test.waitMs??4500);
 const body=(await page.locator('body').innerText()).slice(0,5000);
 const retained=await page.locator('#compose-subject').isVisible().catch(()=>false);
 const subjectValue=retained?await page.locator('#compose-subject').inputValue().catch(()=>null):null;
 const events=evidence.events.slice(start);
 await snapshot(test.id+'-after-send');
 const result={...test,body,composeRetained:retained,subjectRetained:subjectValue,events};
 evidence.cases.push(result);
 return result;
}
async function resetToInbox(){
 if(page!==inboxPage && !page.isClosed()) await page.close().catch(()=>{});
 page=inboxPage;
 await page.goto(base+'/?_task=mail',{waitUntil:'domcontentloaded'});
 await page.locator('#messagelist').waitFor({state:'attached',timeout:30000});
}
try{
 await login();
 const cases=[
  {id:'mail-451',mode:'mail-451',recipient:'normal-451@example.test',senderMode:'MAIL 451 temporary rejection',subject:'RC-SMTP-MAIL-451-001'},
  {id:'mail-550',mode:'mail-550',recipient:'normal-550@example.test',senderMode:'MAIL 550 permanent rejection',subject:'RC-SMTP-MAIL-550-001'},
  {id:'rcpt-450',mode:'rcpt-450',recipient:'temporary@example.test',senderMode:'RCPT 450 temporary recipient rejection',subject:'RC-SMTP-RCPT-450-001'},
  {id:'rcpt-550',mode:'rcpt-550',recipient:'permanent@example.test',senderMode:'RCPT 550 permanent recipient rejection',subject:'RC-SMTP-RCPT-550-001'},
  {id:'data-554',mode:'data-554',recipient:'data-reject@example.test',senderMode:'DATA 554 rejection',subject:'RC-SMTP-DATA-554-001'},
  {id:'timeout',mode:'timeout',recipient:'timeout@example.test',senderMode:'DATA response delayed beyond configured SMTP timeout; no message stored',subject:'RC-SMTP-TIMEOUT-001',waitMs:18000}
 ];
 for(const test of cases){
  const result=await submitCase(test);
  if(!/error|failed|reject|timed out|timeout|connection|server/i.test(result.body)) throw new Error('No visible SMTP failure feedback for '+test.id);
  if(!result.composeRetained) throw new Error('Compose was not retained after '+test.id);
  await resetToInbox();
 }
 const ambiguous={id:'ambiguous-first-attempt',mode:'ambiguous-first',recipient:'ambiguous@example.test',senderMode:'Sink durably stores DATA then closes before final 250 response',subject:'RC-SMTP-AMBIGUOUS-001'};
 const first=await submitCase(ambiguous);
 if(!/error|failed|connection|server|timeout/i.test(first.body)) throw new Error('Ambiguous first attempt did not surface a client-visible failure');
 if(!first.composeRetained) throw new Error('Compose not retained after ambiguous first attempt; cannot test manual retry');
 // Re-submit the same retained compose form; server accepts the second attempt.
 await fs.writeFile(path.join(out,'control.json'),JSON.stringify({mode:'normal'}));
 await page.locator('button.send,button[type="submit"].send').first().click();
 await page.waitForTimeout(1500);
 if(page.isClosed()) page=inboxPage;
 else await page.locator('#compose-subject').waitFor({state:'hidden',timeout:25000});
 await snapshot('ambiguous-second-attempt-retry');
 evidence.cases.push({id:'ambiguous-second-attempt-retry',subject:ambiguous.subject,result:'retry accepted; compose closed',visibleText:(await page.locator('body').innerText()).slice(0,2000)});
 await page.goto(base+'/?_task=mail&_mbox=Sent',{waitUntil:'domcontentloaded'});
 await page.locator('#messagelist').waitFor({state:'attached',timeout:30000});
 const sent=(await page.locator('#layout-list').innerText()).slice(0,5000);
 evidence.sentFolder={containsAmbiguousSubject:sent.includes(ambiguous.subject),text:sent};
 await snapshot('sent-after-ambiguous-retry');
 await fs.writeFile(path.join(out,'browser-observations.json'),JSON.stringify(evidence,null,2));
} catch(error){
 evidence.failure=String(error?.stack||error);
 await snapshot('failure').catch(()=>{});
 await fs.writeFile(path.join(out,'browser-observations.json'),JSON.stringify(evidence,null,2));
 throw error;
} finally {await context.close();await browser.close();}
