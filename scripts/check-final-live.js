const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 const c=await b.newContext({viewport:{width:1280,height:900}});
 const p=await c.newPage();
 const fails=[]; const bads=[]; const errs=[];
 p.on('requestfailed',r=>fails.push({url:r.url().slice(0,90),err:r.failure()&&r.failure().errorText}));
 p.on('response',r=>{if(r.status()>=400)bads.push({url:r.url().slice(0,90),status:r.status()});});
 p.on('console',m=>{if(m.type()==='error')errs.push(m.text());});
 await p.goto('http://127.0.0.1:8001/libro-final.html',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>/En vivo desde Drive|Drive no respondió|No se pudo|copia incrustada/i.test(document.querySelector('#statusText').textContent),null,{timeout:90000});
 await p.waitForTimeout(3000);
 const st=await p.evaluate(()=>({status:document.querySelector('#statusText').textContent,badge:document.querySelector('#sourceBadge').textContent,diag:document.querySelector('#diagLive').textContent}));
 console.log(JSON.stringify({st,fails,bads,errs},null,2));
 await b.close();
})();
