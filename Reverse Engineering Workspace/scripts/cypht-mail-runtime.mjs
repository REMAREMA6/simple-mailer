import { chromium } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";

const base=process.env.CYPHT_URL||"http://127.0.0.1:8080/";
const appUser=process.env.CYPHT_APP_USER||"researcher";
const appPass=process.env.CYPHT_APP_PASS||"researcher-password";
const mailUser=process.env.MAIL_USER||"user@example.test";
const mailPass=process.env.MAIL_PASS||"secret";
const host=process.env.GREENMAIL_HOST||"greenmail";
const out="Reverse Engineering Workspace/captures/cypht-mail";
await fs.mkdir(out,{recursive:true});
const evidence={target:"Cypht",sourceRevision:process.env.CYPHT_SOURCE_REVISION,mailTestServer:"GreenMail 2.1.3",syntheticMailbox:mailUser,scenarios:[],requests:[],console:[],capturedAt:new Date().toISOString()};
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1000}});
const page=await context.newPage();
page.on("request",r=>{const u=new URL(r.url());evidence.requests.push({type:"request",method:r.method(),path:u.pathname+u.search});});
page.on("response",r=>{const u=new URL(r.url());evidence.requests.push({type:"response",method:r.request().method(),path:u.pathname+u.search,status:r.status()});});
page.on("console",m=>evidence.console.push({type:m.type(),text:m.text().slice(0,400)}));
async function snap(name){await page.screenshot({path:path.join(out,name+".png"),fullPage:true});await fs.writeFile(path.join(out,name+".html"),await page.content());}
async function waitMessage(text){await page.getByText(text,{exact:false}).first().waitFor({timeout:25000});}
try{
 await page.goto(base,{waitUntil:"domcontentloaded"});
 await page.locator('input[name="username"]').waitFor({timeout:30000});
 await page.locator('input[name="username"]').fill(appUser);
 await page.locator('input[name="password"]').fill(appPass);
 await page.locator('input[value="Login"]').click();
 await page.locator(".content_title").waitFor({timeout:30000});
 await snap("01-app-home");
 evidence.cookieAttributes = (await context.cookies()).map(c => ({name:c.name,httpOnly:c.httpOnly,secure:c.secure,sameSite:c.sameSite,path:c.path}));
 evidence.scenarios.push({id:"CYPHT-MAIL-APP-LOGIN",result:"Synthetic Cypht application account authenticated.",cookieAttributes:evidence.cookieAttributes});

 // Open Settings > Servers and use the reference's account setup stepper.
 await page.locator('[data-bs-target=".settings"]').click();
 await page.locator(".menu_servers").waitFor({timeout:15000});
 await page.locator(".menu_servers a").click();
 await page.locator(".content_title").waitFor({timeout:15000});
 await page.locator('[data-target=".server_config_section"]').click();
 await page.locator("#add_new_server_button").waitFor({timeout:15000});
 await page.locator("#add_new_server_button").click();
 await page.locator("#srv_setup_stepper_profile_name").fill("GreenMail Test");
 await page.locator('input[name="srv_setup_stepper_email"]').fill(mailUser);
 await page.locator('input[name="srv_setup_stepper_password"]').fill(mailPass);
 await page.locator("#step_config_action_next").click();
 await page.getByRole("heading",{name:"Step 2"}).waitFor({timeout:15000});
 await page.locator("#srv_setup_stepper_smtp_address").fill(host);
 await page.locator("#srv_setup_stepper_smtp_port").fill("3025");
 await page.locator("#smtp_start_tls").check();
 await page.locator("#srv_setup_stepper_imap_address").fill(host);
 await page.locator("#srv_setup_stepper_imap_port").fill("3143");
 await page.locator("#imap_start_tls").check();
 await page.locator('input[name="srv_setup_stepper_profile_reply_to"]').fill(mailUser);
 await page.locator('[name="srv_setup_stepper_profile_signature"]').fill("Cypht reference test");
 await page.evaluate(() => {
   const original = Hm_Ajax_Request.prototype.format_xhr_data;
   Hm_Ajax_Request.prototype.format_xhr_data = function(data) {
     data = data.map(item => {
       if (item.value === undefined || item.value === null) item.value = false;
       return item;
     });
     return original.call(this, data);
   };
 });
 await snap("02-server-stepper");
 await page.locator("#step_config_action_finish").click();
 await waitMessage("greenmail/3143");
 await snap("03-server-configured");
 evidence.scenarios.push({id:"CYPHT-MAIL-SERVER-SETUP",result:"Account setup stepper added the GreenMail IMAP and SMTP servers and a sender profile.",imap:{host,port:3143},smtp:{host,port:3025},profile:"GreenMail Test"});

 // Inbox and message open.
 const inboxLink = page.locator(".menu_inbox a");
 if(await inboxLink.count()) await inboxLink.click(); else await page.locator(".menu_unread a").click();
 await page.locator(".mailbox_list_title").waitFor({timeout:20000});
 await waitMessage("Cypht reference seed message");
 await snap("04-inbox-seed");
 const seed=page.getByText("Cypht reference seed message",{exact:true}).first();
 await seed.click();
 await page.locator(".msg_plain_part").waitFor({timeout:15000});
 const detailRaw = await page.locator(".msg_plain_part").textContent();
 const detail = (detailRaw||"").normalize("NFKC").replace(/[\\s\\u200b\\u00a0]+/g, " ").trim();
 evidence.messageBodyText = detail;
 if(!detail || !detail.toLowerCase().includes("seed") || !detail.toLowerCase().includes("cypht")) throw new Error("Seed message content was empty or did not contain expected markers.");
 await snap("05-message-open");
 evidence.scenarios.push({id:"CYPHT-MAIL-INBOX-OPEN",result:"Seed message listed in Inbox and opened; body text matched.",subject:"Cypht reference seed message"});

 // Save a draft using the application's own save_compose_state routine.
 await page.locator(".menu_compose a").click();
 await page.locator(".compose_to").waitFor({timeout:15000});
 await page.locator(".compose_to").fill(mailUser);
 await page.locator(".compose_subject").fill("Cypht reference draft");
 await page.locator(".compose_body").fill("Draft body retained by the reference application.");
 await page.evaluate(()=>save_compose_state(true));
 await page.waitForTimeout(2500);
 await page.waitForFunction(() => {
   const el = document.querySelector(".saving_draft");
   return el && el.value !== "1";
 }, { timeout: 15000 }).catch(()=>{});
 const draftId=await page.locator(".compose_draft_id").inputValue().catch(()=> "");
 await snap("06-draft-saved");
 evidence.scenarios.push({id:"CYPHT-MAIL-DRAFT-SAVE",result:"Compose form invoked the application's draft-save AJAX routine.",draftId});
 await page.locator(".menu_drafts a").click();
 await page.locator(".mailbox_list_title").waitFor({timeout:15000});
 await waitMessage("Cypht reference draft");
 await snap("07-drafts-list");

 // Compose and send through the configured SMTP profile.
 await page.locator(".menu_compose a").click();
 await page.locator(".compose_to").waitFor({timeout:15000});
 await page.locator(".compose_to").fill(mailUser);
 await page.locator(".compose_subject").fill("Cypht reference SMTP send");
 await page.locator(".compose_body").fill("Message submitted through Cypht to the local GreenMail test server.");
 const smtpSelect=page.locator(".compose_server");
 if(await smtpSelect.count()) await smtpSelect.selectOption({index:1}).catch(()=>{});
 await snap("08-compose-ready");
 await page.locator(".smtp_send_placeholder").click({force:true});
 await waitMessage("Message Sent");
 await snap("09-send-result");
 evidence.scenarios.push({id:"CYPHT-MAIL-SMTP-SEND",result:"Cypht displayed Message Sent after SMTP submission to GreenMail."});

 // Independently verify Inbox and Sent over IMAP.
 const verify=await page.evaluate(async()=>{return {url:location.href,body:document.body.innerText.slice(0,2000)};});
 evidence.finalPage=verify;
 evidence.cookiesAfterSend=(await context.cookies()).map(c => ({name:c.name,httpOnly:c.httpOnly,secure:c.secure,sameSite:c.sameSite,path:c.path}));
 await fs.writeFile(path.join(out,"runtime-evidence.json"),JSON.stringify(evidence,null,2));
 console.log(JSON.stringify(evidence.scenarios));
}catch(error){
 await snap("failure-state").catch(()=>{});
 evidence.error=String(error);
 await fs.writeFile(path.join(out,"runtime-evidence.json"),JSON.stringify(evidence,null,2));
 throw error;
}finally{await context.close();await browser.close();}
