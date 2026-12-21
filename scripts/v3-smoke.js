require('node:fs').mkdirSync('evidencia/v3', { recursive: true });
const demoId = require('./demo-id');
const {chromium}=require('playwright');
const fs=require('fs');
const docs=[
 {name:'usuario',id:demoId('A')},
 {name:'otro',id:demoId('B')}
];
async function test(browser,doc){
 const context=await browser.newContext({viewport:{width:1280,height:900},recordHar:{path:`evidencia/v3/smoke-${doc.name}.har`}});
 const page=await context.newPage();const consoleErrors=[],failed=[];
 page.on('pageerror',e=>consoleErrors.push('JS: '+e.message));
 page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text().slice(0,250));});
 page.on('requestfailed',r=>failed.push({url:r.url().split('?')[0],error:r.failure()?.errorText}));
 const start=Date.now();
 const link=`https://drive.google.com/file/d/${doc.id}/view`;
 await page.goto(`http://localhost:8000/libro-v3.html?url=${encodeURIComponent(link)}`,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>app.doc && (app.doc.finished || $('statusBar').classList.contains('err')),null,{timeout:75000});
 const report=await page.evaluate(()=>({title:$('pageTitle').textContent,status:$('statusText').textContent,
   pages:app.doc?.total,loaded:app.doc?.loaded,failed:app.doc?.failed,firstMs:app.doc?.firstMs,completeMs:app.doc?.completeMs,
   sizes:app.doc?.pages.map(p=>p.image?[p.image.naturalWidth,p.image.naturalHeight]:null),log:app.log}));
 await page.locator('#libro').scrollIntoViewIfNeeded();
 await page.screenshot({path:`evidencia/v3/smoke-${doc.name}-primera.png`});
 if(report.pages>1){await page.click('#nextBtn');await page.screenshot({path:`evidencia/v3/smoke-${doc.name}-segunda.png`});report.afterNext=await page.textContent('#pageLabel');}
 const result={...doc,wallMs:Date.now()-start,...report,consoleErrors,failedRequests:failed};
 await context.close();return result;
}
(async()=>{const browser=await chromium.launch({channel:'chrome'});
 const result=await Promise.allSettled(docs.map(d=>test(browser,d)));
 const report=result.map((r,i)=>r.status==='fulfilled'?r.value:{...docs[i],error:String(r.reason)});
 fs.writeFileSync('evidencia/v3/smoke.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
