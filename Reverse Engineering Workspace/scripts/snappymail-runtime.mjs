import { chromium } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";

const base=process.env.SNAPPYMAIL_URL||"http://127.0.0.1:8888/";
const email=process.env.SNAPPYMAIL_USER||"user@example.test";
const password=process.env.SNAPPYMAIL_PASS||"secret";
const otherEmail=process.env.SNAPPYMAIL_OTHER_USER||"other@example.test";
const otherPassword=process.env.SNAPPYMAIL_OTHER_PASS||"othersecret";
const out="Reverse Engineering Workspace/captures/snappymail";
await fs.mkdir(out,{recursive:true});
const evidence={target:"SnappyMail",sourceRevision:process.env.SNAPPYMAIL_SOURCE_REVISION,mailTestServer:"GreenMail 2.1.3",syntheticMailbox:email,requests:[],responses:[],console:[],scenarios:[],capturedAt:new Date().toISOString()};
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1000}});
const page=await context.newPage();
page.on("request",r=>{const u=new URL(r.url());evidence.requests.push({method:r.method(),path:u.pathname+u.search});});
page.on("response",r=>{const u=new URL(r.url());evidence.responses.push({method:r.request().method(),path:u.pathname+u.search,status:r.status()});});
page.on("console",m=>evidence.console.push({type:m.type(),text:m.text().slice(0,400)}));
async function snap(name,target=page){await target.screenshot({path:path.join(out,name+".png"),fullPage:true});await fs.writeFile(path.join(out,name+".html"),await target.content());}
async function completeIdentity(target,displayName){
 const dialog=target.locator("#V-PopupsIdentity");
 if(await dialog.count() && await dialog.isVisible()){
   await snap("identity-setup-required",target);
   await dialog.locator('input[name="Name"]').fill(displayName);
   await dialog.locator("button.buttonAddIdentity").click();
   await dialog.waitFor({state:"hidden",timeout:15000});
   return true;
 }
 return false;
}
try{
 await page.goto(base,{waitUntil:"domcontentloaded"});
 await page.locator('input[type="password"]').first().waitFor({timeout:30000});
 const inputs=await page.locator("input").evaluateAll(ns=>ns.map(n=>({type:n.type,name:n.name,id:n.id,placeholder:n.placeholder,aria:n.getAttribute("aria-label")})));
 await snap("01-login");
 evidence.scenarios.push({id:"SNAPPY-RT-LOGIN-FORM",result:"Login page rendered with email/password inputs.",inputs});

 const emailInput=page.locator('input[type="email"],input[type="text"]').filter({visible:true}).first();
 await emailInput.fill(email);
 await page.locator('input[type="password"]').first().fill(password);
 const submit=page.locator('button[type="submit"],input[type="submit"]').filter({visible:true}).first();
 if(await submit.count()) await submit.click(); else await page.locator('input[type="password"]').first().press("Enter");
 await page.getByText("SnappyMail reference seed message",{exact:true}).first().waitFor({timeout:45000});
 const identitySetupRequired=await completeIdentity(page,"Reference Test Sender");
 await page.waitForTimeout(1000);
 await snap("02-inbox");
 evidence.scenarios.push({id:"SNAPPY-RT-IDENTITY-SETUP",result:identitySetupRequired?"First login presented Edit Identity and required a display name before normal message interaction.":"No first-login identity dialog appeared.",displayName:"Reference Test Sender"});
 const cookies=await context.cookies();
 evidence.cookieAttributes=cookies.map(c=>({name:c.name,httpOnly:c.httpOnly,secure:c.secure,sameSite:c.sameSite,path:c.path}));
 evidence.scenarios.push({id:"SNAPPY-RT-LOGIN",result:"Synthetic mailbox account authenticated and Inbox navigation rendered.",cookieAttributes:evidence.cookieAttributes});

 await page.getByText("SnappyMail reference seed message",{exact:true}).first().click();
 await page.waitForTimeout(1200);
 await snap("03-message-open");
 const frameTexts=await Promise.all(page.frames().map(f=>f.locator("body").innerText().catch(()=>"")));
 const body=[await page.locator("body").innerText(),...frameTexts].join("\\n").normalize("NFKC").replace(/[\\s\\u200b\\u00a0]+/g," ");
 if(!body.includes("Seed body for SnappyMail runtime reference testing.")) throw new Error("Seed message body was not visible in the page or embedded content frame.");
 evidence.scenarios.push({id:"SNAPPY-RT-MESSAGE-OPEN",result:"Seed message opened and expected body text was visible.",subject:"SnappyMail reference seed message"});

 const otherContext=await browser.newContext({viewport:{width:1440,height:1000}});
 const otherPage=await otherContext.newPage();
 otherPage.on("request",r=>{const u=new URL(r.url());evidence.requests.push({account:"other",method:r.method(),path:u.pathname+u.search});});
 await otherPage.goto(base,{waitUntil:"domcontentloaded"});
 await otherPage.locator('input[type="password"]').first().waitFor({timeout:30000});
 const otherEmailInput=otherPage.locator('input[type="email"],input[type="text"]').filter({visible:true}).first();
 await otherEmailInput.fill(otherEmail);
 await otherPage.locator('input[type="password"]').first().fill(otherPassword);
 const otherSubmit=otherPage.locator('button[type="submit"],input[type="submit"]').filter({visible:true}).first();
 if(await otherSubmit.count()) await otherSubmit.click(); else await otherPage.locator('input[type="password"]').first().press("Enter");
 await otherPage.getByText("SnappyMail second-account marker",{exact:true}).first().waitFor({timeout:45000});
 const otherIdentitySetup=await completeIdentity(otherPage,"Reference Test Other");
 const otherInbox=await otherPage.locator("body").innerText();
 if(otherInbox.includes("SnappyMail reference seed message")) throw new Error("Second mailbox unexpectedly displayed first mailbox's marker.");
 await otherPage.screenshot({path:path.join(out,"04-second-account-inbox.png"),fullPage:true});
 evidence.scenarios.push({id:"SNAPPY-RT-ACCOUNT-ISOLATION",result:"Second synthetic account displayed its own marker and did not display the first account's marker.",account:otherEmail,identitySetupRequired:otherIdentitySetup,firstAccountMarkerAbsent:true,secondAccountMarkerPresent:true});
 await otherContext.close();

 await fs.writeFile(path.join(out,"runtime-evidence.json"),JSON.stringify(evidence,null,2));
 console.log(JSON.stringify(evidence.scenarios));
}catch(error){
 await snap("failure-state").catch(()=>{});
 evidence.error=String(error);
 evidence.inputsAfterFailure=await page.locator("input").evaluateAll(ns=>ns.map(n=>({type:n.type,name:n.name,id:n.id,placeholder:n.placeholder}))).catch(()=>[]);
 evidence.bodyAfterFailure=await page.locator("body").innerText().catch(()=>"");
 await fs.writeFile(path.join(out,"runtime-evidence.json"),JSON.stringify(evidence,null,2));
 throw error;
}finally{await context.close();await browser.close();}
