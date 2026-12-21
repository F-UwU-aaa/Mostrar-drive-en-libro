require('node:fs').mkdirSync('evidencia/v3', { recursive: true });
const demoId = require('./demo-id');
const {chromium}=require('playwright'),fs=require('fs');
const A=demoId('A');
(async()=>{
 const ref=JSON.parse(fs.readFileSync('evidencia/v3/verificacion-final.json','utf8')).referenceA.result.hashes;
 const browser=await chromium.launch({channel:'chrome'}),runs=[];
 for(let run=1;run<=3;run++){
  const ctx=await browser.newContext();const page=await ctx.newPage(),consoleErrors=[];
  page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text())});
  page.on('pageerror',e=>consoleErrors.push(e.message));
  const link='https://drive.google.com/file/d/'+A+'/view';
  await page.goto('http://localhost:8000/libro-v3.html?url='+encodeURIComponent(link));
  await page.waitForFunction(()=>app.doc?.finished,null,{timeout:65000});
  const result=await page.evaluate(async()=>{
   const hashes=await Promise.all(app.doc.pages.map(async p=>{
    const bytes=await (await fetch(p.objectURL)).arrayBuffer();
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,'0')).join('');
   }));
   return {count:app.doc.total,loaded:app.doc.loaded,failed:app.doc.failed,firstMs:app.doc.firstMs,completeMs:app.doc.completeMs,hashes};
  });
  result.matches=result.hashes.map((h,i)=>h===ref[i]);result.unique=new Set(result.hashes).size;result.consoleErrors=consoleErrors;
  if(result.count!==18||result.loaded!==18||result.failed||result.unique!==18||!result.matches.every(Boolean))throw Error('Falló la ejecución '+run+': '+JSON.stringify(result));
  runs.push({run,...result});await page.evaluate(()=>$('driveFrame').src='about:blank');await ctx.close();
 }
 fs.writeFileSync('evidencia/v3/tres-usuario.json',JSON.stringify(runs,null,2));
 console.log(JSON.stringify(runs.map(({run,count,loaded,firstMs,completeMs,unique,consoleErrors})=>({run,count,loaded,firstMs,completeMs,unique,consoleErrors})),null,2));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
