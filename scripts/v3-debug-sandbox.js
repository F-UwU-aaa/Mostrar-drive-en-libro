require('node:fs').mkdirSync('evidencia/v3', { recursive: true });
const demoId = require('./demo-id');
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const page=await context.newPage();const errors=[];
 page.on('pageerror',e=>errors.push('pageerror '+e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))});
 page.on('requestfailed',r=>errors.push((r.failure()?.errorText||'')+' '+r.url().slice(0,100)));
 await page.goto('http://localhost:8000/',{waitUntil:'domcontentloaded'});
 const html=fs.readFileSync('libro-v3.html','utf8');
 await page.evaluate(html=>{document.body.innerHTML='';const f=document.createElement('iframe');f.id='wrapper';f.setAttribute('sandbox','allow-scripts');f.style='width:100%;height:100vh;border:0';f.srcdoc=html;document.body.append(f);},html);
 const h=await page.waitForSelector('#wrapper');const frame=await h.contentFrame();
 await frame.waitForSelector('#linkInput');
 await frame.fill('#linkInput','https://drive.google.com/file/d/' + demoId('C') + '/view');
 await frame.click('#loadBtn');
 try{await frame.waitForFunction(()=>app.doc?.finished || $('statusBar').classList.contains('err'),null,{timeout:45000});}catch(e){errors.push(String(e));}
 const state=await frame.evaluate(()=>({origin,hasDoc:!!app.doc,finished:app.doc?.finished,total:app.doc?.total,loaded:app.doc?.loaded,failed:app.doc?.failed,status:$('statusText').textContent,log:app.log,visibleError:!$('errorBox').hidden}));
 await page.screenshot({path:'evidencia/v3/debug-sandbox.png'});
 fs.writeFileSync('evidencia/v3/debug-sandbox.json',JSON.stringify({state,errors},null,2));console.log(JSON.stringify({state,errors},null,2));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
