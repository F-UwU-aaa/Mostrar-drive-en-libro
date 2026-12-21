require('node:fs').mkdirSync('evidencia/v3', { recursive: true });
const demoId = require('./demo-id');
const {chromium}=require('playwright'),fs=require('fs');
(async()=>{
 const docs=[demoId('A'),demoId('B'),demoId('C'),demoId('D')];
 const browser=await chromium.launch({channel:'chrome'}),ctx=await browser.newContext(),p=await ctx.newPage();
 await p.goto('http://localhost:8000/libro-v3.html');
 let fetches=0;p.on('request',r=>{if(r.resourceType()==='fetch' && r.frame()===p.mainFrame())fetches++});
 async function load(id){await p.fill('#linkInput','https://drive.google.com/file/d/'+id+'/view');await p.click('#loadBtn');
  await p.waitForFunction(()=>app.doc?.finished,null,{timeout:65000});
  const result=await p.evaluate(()=>({id:app.doc.link.id,total:app.doc.total,loaded:app.doc.loaded,failed:app.doc.failed,log:app.log.slice()}));
  if(result.id!==id||result.loaded!==result.total||result.failed)throw Error(JSON.stringify(result));return result;}
 const results=[];for(const id of docs)results.push(await load(id));
 const before=fetches,returned=await load(docs[0]);const refetches=fetches-before;
 if(refetches!==0||!returned.log.some(x=>x.includes('esta sesión')))throw Error('El primer documento se volvió a descargar');
 const report={results,returned,refetches};fs.writeFileSync('evidencia/v3/cache-cuatro.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
 await p.evaluate(()=>$('driveFrame').src='about:blank');await ctx.close();await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
