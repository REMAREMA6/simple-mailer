import { chromium } from 'playwright';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import fs from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const base = process.env.ROUNDCUBE_URL || 'http://127.0.0.1:8080';
const out = 'Reverse Engineering Workspace/captures/roundcube/crosscutting';
await fs.mkdir(out, { recursive: true });
const startedAt = new Date().toISOString();
const events = [];
const results = {};
const browser = await chromium.launch({ headless: true });
function safeUrl(raw) {
  const u = new URL(raw);
  return { path:u.pathname, task:u.searchParams.get('_task'), action:u.searchParams.get('_action'), mailbox:u.searchParams.get('_mbox') };
}
async function login(page,user,password) {
  await page.goto(base+'/',{waitUntil:'domcontentloaded'});
  await page.locator('#rcmloginuser').fill(user);
  await page.locator('#rcmloginpwd').fill(password);
  await page.locator('#rcmloginsubmit').click();
  await page.locator('#messagelist').waitFor({state:'attached',timeout:30000});
}
try {
  // Unauthenticated access must not expose the mailbox task.
  const anon = await browser.newPage();
  const anonStart = Date.now();
  const anonResponse = await anon.goto(base+'/?_task=mail',{waitUntil:'domcontentloaded'});
  const anonUrl = safeUrl(anon.url());
  const anonText = (await anon.locator('body').innerText()).slice(0,800);
  results.unauthenticated = { status:anonResponse?.status(), finalUrl:anonUrl, loginFormVisible:await anon.locator('#rcmloginuser').count()>0, mailboxTaskExposed:anonUrl.task==='mail' && !(await anon.locator('#rcmloginuser').count()), elapsedMs:Date.now()-anonStart };
  if (!results.unauthenticated.loginFormVisible) throw new Error('Unauthenticated mailbox route did not return the login form');
  await anon.close();

  // Seeded account isolation is checked independently through two browser contexts.
  const contextA = await browser.newContext({viewport:{width:1440,height:1000}});
  const pageA = await contextA.newPage();
  pageA.on('request',r=>events.push({kind:'request',at:Date.now(),method:r.method(),...safeUrl(r.url())}));
  pageA.on('response',r=>events.push({kind:'response',at:Date.now(),status:r.status(),method:r.request().method(),contentType:r.headers()['content-type']||null,...safeUrl(r.url())}));
  await login(pageA,'test1','pwd1');
  const cookiesA = await contextA.cookies(base);
  const tokenA = await pageA.locator('input[name="_token"], input#_token').first().getAttribute('value').catch(()=>null);
  await pageA.locator('#messagelist tbody tr.message').first().waitFor({state:'visible',timeout:20000});
  const ownA = await pageA.locator('#messagelist').innerText();
  await fs.writeFile(out+'/account-a-list-debug.html',await pageA.content());
  console.log('ACCOUNT_A_LIST '+ownA.slice(0,2500));
  results.accountA = {ownMessageVisible:ownA.includes('RC-ISOLATION-A-001'),otherAccountMessageVisible:ownA.includes('RC-ISOLATION-B-001'),cookieMetadata:cookiesA.map(c=>({name:c.name,httpOnly:c.httpOnly,secure:c.secure,sameSite:c.sameSite,sessionOnly:c.expires===-1})),csrfTokenFieldPresent:Boolean(tokenA),csrfTokenLength:tokenA?.length||0};
  if(!results.accountA.ownMessageVisible || results.accountA.otherAccountMessageVisible) throw new Error('Mailbox A isolation assertion failed: '+JSON.stringify(results.accountA)+' list='+ownA.slice(0,1000));
  if(!results.accountA.cookieMetadata.some(c=>c.httpOnly)) throw new Error('No HttpOnly session cookie observed');

  // Capture API boundary exchanges from actual UI interactions without recording credentials or bodies.
  await pageA.goto(base+'/?_task=mail&_mbox=INBOX',{waitUntil:'domcontentloaded'});
  await pageA.locator('#messagelist').waitFor({state:'attached',timeout:20000});
  const apiStart=events.length;
  await pageA.reload({waitUntil:'domcontentloaded'});
  await pageA.locator('#messagelist').waitFor({state:'attached',timeout:20000});
  results.api={exchanges:events.slice(apiStart),observedTaskActions:[...new Set(events.slice(apiStart).map(e=>e.task+':'+e.action))],requestAndResponsePairs:events.slice(apiStart).filter(e=>e.kind==='response').length};
  if(!results.api.requestAndResponsePairs) throw new Error('No Roundcube API request/response exchange captured');

  // Keyboard and accessible-name inventory on a real authenticated screen.
  await pageA.goto(base+'/?_task=mail&_mbox=INBOX',{waitUntil:'domcontentloaded'});
  await pageA.locator('#messagelist').waitFor({state:'attached',timeout:20000});
  const keyboard=[];
  for(let i=0;i<30;i++){
    await pageA.keyboard.press('Tab');
    keyboard.push(await pageA.evaluate(()=>{const e=document.activeElement;return {tag:e?.tagName||null,id:e?.id||null,role:e?.getAttribute?.('role')||null,label:e?.getAttribute?.('aria-label')||e?.getAttribute?.('title')||e?.innerText?.trim()?.slice(0,80)||null,href:e?.getAttribute?.('href')||null};}));
  }
  const accessibility=await pageA.locator('body').ariaSnapshot();
  await pageA.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  const axe=await pageA.evaluate(async()=>await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));
  const controls=await pageA.locator('a,button,input,textarea,select,[role=button]').evaluateAll(ns=>ns.map(e=>({tag:e.tagName,id:e.id||null,role:e.getAttribute('role'),name:e.getAttribute('aria-label')||e.getAttribute('title')||e.labels?.[0]?.innerText?.trim()||e.innerText?.trim()||null,tabIndex:e.tabIndex,disabled:e.disabled||false})));
  const named=controls.filter(c=>c.name);
  results.accessibility={viewport:{width:1440,height:1000},keyboardTabSequence:keyboard,accessibleTree:accessibility.slice(0,16000),interactiveControlCount:controls.length,namedInteractiveControlCount:named.length,unnamedInteractiveControls:controls.filter(c=>!c.name),axe:{violations:axe.violations.map(v=>({id:v.id,impact:v.impact,description:v.description,help:v.help,nodes:v.nodes.slice(0,8).map(n=>({target:n.target,summary:n.failureSummary?.slice(0,500)}))})),passes:axe.passes.length,incomplete:axe.incomplete.length}};
  await pageA.screenshot({path:out+'/inbox-accessibility-desktop.png',fullPage:true});
  await fs.writeFile(out+'/inbox-accessibility-tree.txt',accessibility);
  if(keyboard.length!==30) throw new Error('Keyboard traversal did not complete');

  // Performance at a bounded 22-message mailbox workload, plus browser navigation timings.
  const perf=await pageA.evaluate(()=>({navigation:performance.getEntriesByType('navigation').map(n=>({domContentLoadedEventEnd:n.domContentLoadedEventEnd,loadEventEnd:n.loadEventEnd,domInteractive:n.domInteractive,transferSize:n.transferSize,encodedBodySize:n.encodedBodySize})),resourceCount:performance.getEntriesByType('resource').length,jsHeapUsed:performance.memory?.usedJSHeapSize??null,documentWidth:document.documentElement.scrollWidth,viewportWidth:document.documentElement.clientWidth,messageRows:document.querySelectorAll('#messagelist tbody tr.message').length}));
  results.performance={workload:'22 synthetic messages in one disposable mailbox',metrics:perf,runner:'GitHub Actions Ubuntu 24.04',interpretation:'One bounded local-runner observation; not a throughput benchmark or production capacity estimate.'};

  // Effective configuration and integration boundaries from the running container.
  const inspect=JSON.parse(execFileSync('docker',['inspect','roundcube'],{encoding:'utf8'}))[0];
  const env=(inspect.Config.Env||[]).filter(x=>/^ROUNDCUBE(MAIL)?_(DEFAULT_HOST|DEFAULT_PORT|SMTP_SERVER|SMTP_PORT|DB_TYPE)=/.test(x));
  const health=execFileSync('docker',['inspect','--format','{{.State.Status}}', 'greenmail'],{encoding:'utf8'}).trim();
  results.configuration={containerImage:inspect.Config.Image,containerState:inspect.State.Status,effectiveEnvironment:env,greenmailContainerState:health,networkMode:inspect.HostConfig.NetworkMode,declaredSourceDefaults:{session_lifetime_minutes:10,draft_autosave_seconds:300,sendmail_delay_seconds:0,force_https:false},note:'The declared defaults are source values at the pinned Roundcube revision; the listed environment variables are effective container configuration. HTTP is confined to the isolated test network.'};
  results.integrations={imap:{server:'GreenMail 2.1.15',host:'greenmail',port:3143,protocol:'IMAP',mailboxIsolation:'two distinct synthetic accounts'},smtp:{server:'GreenMail 2.1.15',host:'greenmail',port:3025,protocol:'SMTP',externalRelay:false},database:{engine:'SQLite',purpose:'Roundcube application metadata/session store'},observedUiHttpExchanges:results.api.requestAndResponsePairs};
  // Background refresh timer: capture the one-minute source default in the live client.
  const bgStart=events.length;
  await pageA.waitForTimeout(65000);
  results.backgroundProcessing={waitedSeconds:65,refreshOrKeepaliveRequests:events.slice(bgStart).filter(e=>e.kind==='request' && /refresh|keep-alive/.test(e.action||'')),note:'The separate session-expiry and draft-lifecycle captures provide the 180-second keep-alive and 300-second autosave runtime evidence.'};
  await contextA.close();

  const contextB=await browser.newContext({viewport:{width:1440,height:1000}});
  const pageB=await contextB.newPage();
  await login(pageB,'test2','pwd2');
  await pageB.locator('#messagelist tbody tr.message').first().waitFor({state:'visible',timeout:20000});
  const ownB=await pageB.locator('#messagelist').innerText();
  results.accountB={ownMessageVisible:ownB.includes('RC-ISOLATION-B-001'),otherAccountMessageVisible:ownB.includes('RC-ISOLATION-A-001')};
  if(!results.accountB.ownMessageVisible || results.accountB.otherAccountMessageVisible) throw new Error('Mailbox B isolation assertion failed: '+JSON.stringify(results.accountB)+' list='+ownB.slice(0,1000));
  await contextB.close();

  // Responsive overflow check on phone/tablet/desktop.
  const responsive={};
  const contextR=await browser.newContext();
  const pageR=await contextR.newPage();
  await login(pageR,'test1','pwd1');
  for(const [name,width,height] of [['phone',390,844],['tablet',768,1024],['desktop',1440,1000],['wide',1920,1080]]){
    await pageR.setViewportSize({width,height});
    await pageR.goto(base+'/?_task=mail&_mbox=INBOX',{waitUntil:'domcontentloaded'});
    await pageR.locator('#messagelist').waitFor({state:'attached',timeout:20000});
    responsive[name]=await pageR.evaluate(()=>({viewportWidth:innerWidth,documentWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,horizontalOverflow:document.documentElement.scrollWidth>document.documentElement.clientWidth}));
    await pageR.screenshot({path:out+'/inbox-'+name+'.png',fullPage:true});
  }
  results.responsive=responsive;
  await contextR.close();

  // Summarize runtime process resource snapshot while both reference services are live.
  results.containerResources=execFileSync('docker',['stats','--no-stream','--format','{{.Name}} {{.CPUPerc}} {{.MemUsage}} {{.NetIO}} {{.BlockIO}}','roundcube','greenmail'],{encoding:'utf8'}).trim().split('\n');
} finally { await browser.close(); }
const finishedAt=new Date().toISOString();
const output={target:{name:'Roundcube Webmail',version:'1.7.7',revision:'3b774bc6272db5eeb680a802d83eb75d86a6fbb6'},environment:{os:'Ubuntu 24.04',browser:'Playwright Chromium',syntheticOnly:true,externalMail:false},startedAt,finishedAt,events,results};
await fs.writeFile(out+'/crosscutting-observations.json',JSON.stringify(output,null,2));
console.log('CROSSCUTTING_OBSERVATIONS_BEGIN');
console.log(JSON.stringify(output));
console.log('CROSSCUTTING_OBSERVATIONS_END');
