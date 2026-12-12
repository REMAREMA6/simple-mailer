import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.env.TEMPLATE_URL || 'http://127.0.0.1:4173';
const out = 'Reverse Engineering Workspace/captures/jmap-webmail-templates';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1000},recordVideo:{dir:out}});
const page=await context.newPage();
const evidence={target:'JMAP Webmail 1.7.3 template React components',sourceCommit:'fc7b22a74a50877c984b5e3427fe086a434d0ad0',runtime:'Vite-mounted actual reference components in Chromium; isolated harness, no JMAP server',scenarios:[],events:[]};
page.on('request',r=>evidence.events.push({type:'request',method:r.method(),url:new URL(r.url()).pathname}));
page.on('response',r=>evidence.events.push({type:'response',status:r.status(),url:new URL(r.url()).pathname}));
async function snap(name){await page.screenshot({path:path.join(out,name+'.png'),fullPage:true});await fs.writeFile(path.join(out,name+'.html'),await page.content());}
try{
 await page.goto(base,{waitUntil:'networkidle'});
 await page.getByTestId('template-count').waitFor();
 await page.getByRole('button',{name:'Open template picker'}).click();
 await page.getByRole('button',{name:/Browser placeholder template/}).click();
 await page.getByRole('dialog',{name:'Fill placeholders'}).waitFor();
 await snap('01-placeholder-prompt');
 // Skip is a deliberate supported action: unresolved variables are inserted raw.
 await page.getByRole('button',{name:'Insert without filling'}).click();
 const skippedSubject=await page.getByTestId('subject').inputValue();
 const skippedBody=await page.getByTestId('body').inputValue();
 if(skippedSubject!=='Hello {{recipient_name}}'||!skippedBody.includes('{{company}}')) throw new Error('Skip did not preserve unresolved placeholders verbatim');
 evidence.scenarios.push({id:'JMAP-TPL-BROWSER-01',status:'observed',action:'Select template then choose Insert without filling',subject:skippedSubject,body:skippedBody,unresolvedPlaceholdersPreserved:true});
 await snap('02-placeholder-skip');
 // Empty confirmed values are distinct from skip: known keys become empty strings; sender_name auto-fill may remain.
 await page.getByRole('button',{name:'Open template picker'}).click();
 await page.getByRole('button',{name:/Browser placeholder template/}).click();
 await page.getByRole('button',{name:'Insert with values'}).click();
 const emptySubject=await page.getByTestId('subject').inputValue();
 const emptyBody=await page.getByTestId('body').inputValue();
 if(emptySubject!=='Hello '||!emptyBody.includes('Dear , your  update')) throw new Error('Empty confirmation did not substitute entered-but-empty values');
 evidence.scenarios.push({id:'JMAP-TPL-BROWSER-02',status:'observed',action:'Select template and confirm with recipient_name/company left blank',subject:emptySubject,body:emptyBody,missingValuesBecomeEmpty:true});
 await snap('03-empty-values-confirmed');
 // Supply one value and leave another missing; verify per-key substitution and preserve the unresolved key.
 await page.getByRole('button',{name:'Open template picker'}).click();
 await page.getByRole('button',{name:/Browser placeholder template/}).click();
 const inputs=page.getByPlaceholder('Enter a value');
 await inputs.nth(0).fill('Amina');
 await page.getByRole('button',{name:'Insert with values'}).click();
 const mixedBody=await page.getByTestId('body').inputValue();
 if(!mixedBody.includes('Dear Amina, your  update')) throw new Error('Partial values did not substitute known value and blank the unfilled company field');
 evidence.scenarios.push({id:'JMAP-TPL-BROWSER-03',status:'observed',action:'Supply recipient_name and leave company blank',body:mixedBody,knownValueSubstituted:true,unfilledFieldSubstitutedWithEmptyString:true});
 await snap('04-partial-values');
 // Reload a real browser page and ensure Zustand persisted the saved template in localStorage.
 await page.reload({waitUntil:'networkidle'});
 await page.getByTestId('template-count').waitFor();
 const count=await page.getByTestId('template-count').innerText();
 await page.getByRole('button',{name:'Open template picker'}).click();
 const persisted=await page.getByRole('button',{name:/Browser placeholder template/}).count();
 if(!count.includes('1')||persisted!==1) throw new Error('Template did not survive full browser reload and remain selectable');
 const storage=await page.evaluate(()=>localStorage.getItem('template-storage'));
 if(!storage||!storage.includes('Browser placeholder template')) throw new Error('Persisted browser localStorage record missing');
 evidence.scenarios.push({id:'JMAP-TPL-BROWSER-04',status:'observed',action:'Reload Chromium page then reopen picker',savedTemplateCount:count,templateSelectableAfterReload:true,localStorageKey:'template-storage',storageContainsTemplate:true});
 await snap('05-after-reload');
 evidence.storage={key:'template-storage',bytes:storage.length,templateNamePresent:true};
 await fs.writeFile(path.join(out,'observations.json'),JSON.stringify(evidence,null,2));
}catch(error){
 evidence.failure=String(error?.stack||error);
 await page.screenshot({path:path.join(out,'failure.png'),fullPage:true}).catch(()=>{});
 await fs.writeFile(path.join(out,'failure.html'),await page.content().catch(()=>''));
 await fs.writeFile(path.join(out,'observations.json'),JSON.stringify(evidence,null,2));
 throw error;
}finally{await context.close();await browser.close();}
