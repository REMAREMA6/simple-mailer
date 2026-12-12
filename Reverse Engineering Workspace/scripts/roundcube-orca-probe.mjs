import { firefox } from 'playwright';
import fs from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
const base=process.env.ROUNDCUBE_URL||'http://127.0.0.1:8080';
const out='Reverse Engineering Workspace/captures/roundcube/crosscutting';
const browser=await firefox.launch({headless:false});
try{
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 const page=await context.newPage();
 await page.goto(base+'/',{waitUntil:'domcontentloaded'});
 await page.locator('#rcmloginuser').fill('test1');
 await page.locator('#rcmloginpwd').fill('pwd1');
 await page.locator('#rcmloginsubmit').click();
 await page.locator('#messagelist').waitFor({state:'attached',timeout:30000});
 const focus=[];
 const windowIds=execFileSync('xdotool',['search','--onlyvisible','--name','Roundcube Webmail']).toString().trim().split('\\n');
 const windowId=windowIds[0];
 execFileSync('xdotool',['windowactivate','--sync',windowId]);
 execFileSync('xdotool',['windowfocus','--sync',windowId]);
 execFileSync('xdotool',['mousemove','--sync','150','75','click','1']);
 await page.waitForTimeout(1000);
 await page.locator('#rcmbtn103').focus();
 await page.waitForTimeout(1500);
 execFileSync('xdotool',['key','Escape']);
 for(let i=0;i<18;i++){
  execFileSync('xdotool',['key','Tab']);
  focus.push(await page.evaluate(()=>{const e=document.activeElement;return {tag:e?.tagName,id:e?.id||null,role:e?.getAttribute?.('role')||null,name:e?.getAttribute?.('aria-label')||e?.getAttribute?.('title')||e?.innerText?.trim()?.slice(0,80)||null};}));
  await page.waitForTimeout(500);
 }
 execFileSync('xdotool',['key','KP_Add']);
 await page.waitForTimeout(10000);
 await page.screenshot({path:out+'/orca-keyboard-screen.png',fullPage:true});
 const tree=await page.locator('body').ariaSnapshot();
 await fs.writeFile(out+'/orca-browser-accessibility-tree.txt',tree);
 await fs.writeFile(out+'/orca-focus-sequence.json',JSON.stringify(focus,null,2));
 console.log('ORCA_FOCUS_SEQUENCE '+JSON.stringify(focus));
 await context.close();
}finally{await browser.close();}
