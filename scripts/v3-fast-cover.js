require('node:fs').mkdirSync('evidencia/v3', { recursive: true });
const demoId = require('./demo-id');
const {chromium}=require('playwright'),fs=require('fs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'}),ctx=await browser.newContext({viewport:{width:1280,height:900}});
 let release;const gate=new Promise(resolve=>{release=resolve});
 await ctx.route('**/*',async route=>{
  const r=route.request(),u=r.url();
  if(r.resourceType()==='fetch' && (u.includes('cors.raghu.workers.dev')||u.includes('proxy.cors.dev')||u.includes('proxy.corsfix.com')) && u.includes('preview')){
   await gate;return route.continue().catch(()=>{});
  }
  return route.continue().catch(()=>{});
 });
 const page=await ctx.newPage();
 const link='https://drive.google.com/file/d/' + demoId('A') + '/view';
 await page.goto('http://localhost:8000/libro-v3.html?url='+encodeURIComponent(link),{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>!!app.doc?.pages[0]?.preview,null,{timeout:15000});
 const early=await page.evaluate(()=>({firstMs:app.doc.firstMs,loaded:app.doc.loaded,total:app.doc.total,recStatus:app.doc.pages[0].status,
   label:$('pageLabel').textContent,status:$('statusText').textContent,alt:$('rightPage').querySelector('img')?.alt}));
 if(early.loaded!==0||early.total!==null||!early.alt?.includes('vista rápida'))throw Error('La miniatura se contó como libro completo: '+JSON.stringify(early));
 await page.locator('#libro').scrollIntoViewIfNeeded();await page.screenshot({path:'evidencia/v3/vista-rapida.png'});
 release();
 await page.waitForFunction(()=>app.doc?.finished,null,{timeout:60000});
 const final=await page.evaluate(()=>({loaded:app.doc.loaded,total:app.doc.total,failed:app.doc.failed,firstMs:app.doc.firstMs,completeMs:app.doc.completeMs,alt:$('rightPage').querySelector('img')?.alt,preview:!!app.doc.pages[0].preview}));
 if(final.loaded!==18||final.total!==18||final.failed||final.preview||final.alt!=='Página 1')throw Error('No se sustituyó la vista rápida por la página real: '+JSON.stringify(final));
 const out={early,final};fs.writeFileSync('evidencia/v3/vista-rapida.json',JSON.stringify(out,null,2));console.log(JSON.stringify(out,null,2));
 await page.evaluate(()=>$('driveFrame').src='about:blank');await ctx.close();await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
