require('node:fs').mkdirSync('evidencia/v3', { recursive: true });
const demoId = require('./demo-id');
const { chromium, request } = require('playwright');
const crypto = require('crypto');
const fs = require('fs');
const root='http://localhost:8000/libro-v3.html';
const A=demoId('A');
const B=demoId('B');
const C=demoId('C');
const url=id=>`https://drive.google.com/file/d/${id}/view?usp=sharing`;
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const assert=(v,msg)=>{if(!v)throw Error(msg)};
const errorsFor=page=>{
 const out={console:[],requests:[]};
 page.on('pageerror',e=>out.console.push(e.message));
 page.on('console',m=>{if(m.type()==='error')out.console.push(m.text().slice(0,220));});
 page.on('requestfailed',r=>out.requests.push({url:r.url().split('?')[0],error:r.failure()?.errorText}));
 return out;
};
async function ready(frame){
 await frame.waitForFunction(()=>app.doc?.finished || $('statusBar').classList.contains('err'),null,{timeout:65000});
 const d=await frame.evaluate(()=>({id:app.doc?.link.id,total:app.doc?.total,loaded:app.doc?.loaded,failed:app.doc?.failed,
   firstMs:app.doc?.firstMs,completeMs:app.doc?.completeMs,title:$('pageTitle').textContent,
   state:$('statusText').textContent,source:$('diagSource').textContent,log:app.log.slice()}));
 assert(d.total && d.loaded===d.total && !d.failed,JSON.stringify(d));
 return d;
}
async function hashes(frame){
 return frame.evaluate(()=>Promise.all(app.doc.pages.map(async p=>{
   const bytes=await (await fetch(p.objectURL)).arrayBuffer();
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('');
   const canvas=document.createElement('canvas');canvas.width=80;canvas.height=100;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(p.image,0,0,80,100);
   const pix=ctx.getImageData(0,0,80,100).data;let notWhite=0;
   for(let i=0;i<pix.length;i+=4)if(pix[i]<240 || pix[i+1]<240 || pix[i+2]<240)notWhite++;
   return {hash:digest,notWhite,width:p.image.naturalWidth,height:p.image.naturalHeight};
 })));
}
async function settlePaint(frame){
 await frame.evaluate(()=>Promise.all([...document.querySelectorAll('#book img')].map(i=>i.decode().catch(()=>{}))));
 await frame.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
}
async function reference(browser,id,name){
 const ctx=await browser.newContext({viewport:{width:1280,height:900},recordHar:{path:`evidencia/v3/verificacion-visor-${name}.har`}});
 const page=await ctx.newPage();
 const awaited=page.waitForResponse(r=>r.url().includes('/viewer/upload?') && r.status()===200,{timeout:45000});
 await page.goto(`https://drive.google.com/file/d/${id}/preview`,{waitUntil:'domcontentloaded',timeout:45000});
 const response=await awaited, text=await response.text(), info=JSON.parse(text.slice(text.indexOf('{')));
 const api=await request.newContext();
 const metaResponse=await api.get('https://drive.google.com/viewer/'+info.meta,{timeout:20000});
 const metaText=await metaResponse.text(), meta=JSON.parse(metaText.slice(metaText.indexOf('{')));
 const blobs=Array(meta.pages),base=new URL('https://drive.google.com/viewer/'+info.page);let next=0;
 async function worker(){while(next<meta.pages){const i=next++;const u=new URL(base);u.searchParams.set('page',String(i));u.searchParams.set('w','800');u.searchParams.set('webp','true');const r=await api.get(u.href,{timeout:25000});assert(r.ok(),`visor página ${i+1}: ${r.status()}`);blobs[i]=sha(await r.body());}}
 await Promise.all(Array.from({length:5},worker));
 await page.screenshot({path:`evidencia/v3/visor-${name}.png`});
 await api.dispose();await ctx.close();return {pages:meta.pages,hashes:blobs};
}
async function userPdf(browser){
 const ctx=await browser.newContext({viewport:{width:1280,height:900},...(process.env.V3_NOHAR?{}:{recordHar:{path:'evidencia/v3/verificacion-usuario.har',content:'omit',mode:'minimal'}})});
 const page=await ctx.newPage();const errors=errorsFor(page);
 await page.goto(root+'?url='+encodeURIComponent(url(A)),{waitUntil:'domcontentloaded'});
 const info=await ready(page);assert(info.total===18,'El PDF del usuario debe tener 18 páginas');
 const pages=await hashes(page);
 assert(pages.every(p=>p.width===800 && p.height>500 && p.notWhite>100),'Página vacía o de error');
 assert(new Set(pages.map(p=>p.hash)).size===18,'Páginas duplicadas');
 await page.locator('#libro').scrollIntoViewIfNeeded();await settlePaint(page);
 await page.screenshot({path:'evidencia/v3/libro-usuario-p1.png'});
 let spreads=[];
 for(let n=0;n<10;n++){
  spreads.push({label:await page.textContent('#pageLabel'),images:await page.locator('#book img').evaluateAll(imgs=>imgs.map(i=>i.alt))});
  if(await page.locator('#nextBtn').isDisabled())break;
  await page.click('#nextBtn');
  if(n===0){await settlePaint(page);await page.screenshot({path:'evidencia/v3/libro-usuario-p2-p3.png',animations:'disabled'});}
 }
 assert(spreads.at(-1).label==='Página 18 de 18','No se pudo llegar a la última página');
 for(let n=0;n<spreads.length-1;n++)await page.click('#prevBtn');
 assert((await page.textContent('#pageLabel')).includes('Página 1 de 18'),'No volvió a la primera');
 const imgSet=spreads.flatMap(x=>x.images.map(y=>Number(y.replace('Página ',''))));
 assert(new Set(imgSet).size===18,'No se mostraron todas las imágenes al pasar páginas');
 const out={info,pages,spreads,errors};
 fs.writeFileSync('evidencia/v3/usuario-resultados.json',JSON.stringify(out,null,2));
 await page.evaluate(()=>$('driveFrame').src='about:blank');
 await ctx.close();return out;
}
async function load(frame,id){
 await frame.fill('#linkInput',url(id));await frame.click('#loadBtn');const d=await ready(frame);assert(d.id===id,'Se conservó el documento anterior');return d;
}
async function changes(browser){
 const ctx=await browser.newContext({viewport:{width:1280,height:900},...(process.env.V3_NOHAR?{}:{recordHar:{path:'evidencia/v3/verificacion-cambios.har',content:'omit',mode:'minimal'}})});
 const page=await ctx.newPage(),errs=errorsFor(page);await page.goto(root);
 let fetchCount=0;page.on('request',r=>{if(r.resourceType()==='fetch' && r.frame()===page.mainFrame())fetchCount++;});
 const runs=[];runs.push(await load(page,A));runs.push(await load(page,B));
 let before=fetchCount;runs.push(await load(page,A));let cacheA=fetchCount-before;
 before=fetchCount;runs.push(await load(page,B));let cacheB=fetchCount-before;
 assert(cacheA===0 && cacheB===0,'La vuelta a un documento completo no se sirvió desde memoria');
 const canceled=page.waitForEvent('requestfailed',{predicate:r=>r.url().includes(C),timeout:15000});
 const started=page.waitForRequest(r=>r.resourceType()==='fetch' && r.url().includes(C),{timeout:15000});
 await page.fill('#linkInput',url(C));await page.click('#loadBtn');await started;
 await page.fill('#linkInput',url(B));await page.click('#loadBtn');
 const cancelledRequest=await canceled;
 let afterRace=await ready(page);assert(afterRace.id===B,'Una respuesta anterior pisó el nuevo enlace');
 afterRace.cancelled=cancelledRequest.failure()?.errorText;
 await page.fill('#linkInput','esto no es un enlace');await page.click('#loadBtn');
 let invalid=await page.evaluate(()=>({status:$('statusText').textContent,error:!$('errorBox').hidden,iframe:$('iframeWrap').hidden,pages:$('book').querySelectorAll('img').length}));
 assert(invalid.error && invalid.pages===0 && invalid.iframe,'Error o limpieza insuficiente para un enlace inválido');
 const fake='https://drive.google.com/file/d/DEMO_NO_EXISTE/view';
 await page.fill('#linkInput',fake);await page.click('#loadBtn');
 await page.waitForFunction(()=>!$('errorBox').hidden,null,{timeout:45000});
 const missing=await page.evaluate(()=>({status:$('statusText').textContent,detail:$('errorDetail').textContent,pages:app.doc?.pages.length||0}));
 assert(/no se pudo/i.test(missing.status),'No hubo un error claro para archivo inaccesible');
 const recovered=await load(page,B);const output={runs,cacheA,cacheB,afterRace,invalid,missing,recovered,errs};
 await page.evaluate(()=>$('driveFrame').src='about:blank');await ctx.close();return output;
}
async function sandbox(browser){
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,...(process.env.V3_NOHAR?{}:{recordHar:{path:'evidencia/v3/verificacion-sandbox.har',content:'omit',mode:'minimal'}})});
 const page=await ctx.newPage(),errs=errorsFor(page);await page.goto(root);
 await page.setContent('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"></head><body style="margin:0"></body></html>');
 const html=fs.readFileSync('libro-v3.html','utf8');
 await page.evaluate(html=>{document.body.innerHTML='';const f=document.createElement('iframe');f.id='sandbox-test';f.setAttribute('sandbox','allow-scripts');f.style='width:100%;height:100vh;border:0';f.srcdoc=html;document.body.append(f);},html);
 const element=await page.waitForSelector('#sandbox-test');const frame=await element.contentFrame();assert(frame,'No se creó srcdoc');
 const info=await load(frame,A);assert(info.total===18,'PDF móvil inesperado');
 const origin=await frame.evaluate(()=>window.origin);assert(origin==='null','El origen no es opaco');
 const labels=[await frame.textContent('#pageLabel')];
 for(let i=1;i<18;i++){await frame.click('#nextBtn');labels.push(await frame.textContent('#pageLabel'));}
 assert(labels.at(-1)==='Página 18 de 18','No llegó a la última página móvil');
 for(let i=1;i<18;i++)await frame.click('#prevBtn');
 assert((await frame.textContent('#pageLabel'))==='Página 1 de 18','No regresó a la primera página móvil');
 const stage=frame.locator('#stage');await stage.scrollIntoViewIfNeeded();
 const box=await stage.boundingBox();assert(box,'No hay escenario');
 await page.mouse.move(box.x+box.width*.8,box.y+box.height*.5);await page.mouse.down();
 await page.mouse.move(box.x+box.width*.2,box.y+box.height*.5,{steps:5});await page.mouse.up();
 const dragNext=await frame.textContent('#pageLabel');
 await page.mouse.move(box.x+box.width*.2,box.y+box.height*.5);await page.mouse.down();
 await page.mouse.move(box.x+box.width*.8,box.y+box.height*.5,{steps:5});await page.mouse.up();
 const dragPrev=await frame.textContent('#pageLabel');
 assert(dragNext==='Página 2 de 18' && dragPrev==='Página 1 de 18','Falló giro móvil: '+dragNext+' / '+dragPrev);
 await frame.locator('#linkInput').press('Enter');const enter=await ready(frame);
 assert(enter.id===A && enter.total===18,'Enter no cargó el documento');
 await settlePaint(frame);await page.screenshot({path:'evidencia/v3/libro-sandbox-movil.png'});
 const dimensions=await frame.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,images:$('book').querySelectorAll('img').length,single:$('book').classList.contains('single')}));
 assert(dimensions.width<=390 && dimensions.single && dimensions.width===dimensions.scrollWidth,'Viewport o modo móvil incorrecto');
 const output={info,origin,labels,dragNext,dragPrev,enter,dimensions,errs};
 await frame.evaluate(()=>$('driveFrame').src='about:blank');await ctx.close();return output;
}
async function fileProtocol(browser){
 const ctx=await browser.newContext();const p=await ctx.newPage(),errs=errorsFor(p);
 await p.goto('file://'+process.cwd()+'/libro-v3.html?url='+encodeURIComponent(url(B)),{waitUntil:'domcontentloaded'});
 const info=await ready(p);await p.locator('#libro').scrollIntoViewIfNeeded();await settlePaint(p);
 await p.screenshot({path:'evidencia/v3/libro-file.png'});
 const out={info,origin:await p.evaluate(()=>origin),errs};await ctx.close();return out;
}
async function fallback(browser){
 const ctx=await browser.newContext();await ctx.route('https://cors.raghu.workers.dev/**',r=>r.abort('blockedbyclient'));
 const p=await ctx.newPage();await p.goto(root+'?url='+encodeURIComponent(url(B)));const info=await ready(p);
 const out={info,log:await p.evaluate(()=>app.log.slice())};await ctx.close();return out;
}
async function repeat(browser){
 const runs=[];
 for(let i=0;i<3;i++){
  const ctx=await browser.newContext();const p=await ctx.newPage();const errs=errorsFor(p);
  await p.goto(root+'?url='+encodeURIComponent(url(B)));const info=await ready(p);const images=await hashes(p);
  assert(images.length===2 && new Set(images.map(x=>x.hash)).size===2 && images.every(x=>x.notWhite>100),'PDF de repetición incompleto');
  runs.push({info,images,errs});await ctx.close();
 }
 return runs;
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const tasks={referenceA:()=>reference(browser,A,'usuario'),referenceB:()=>reference(browser,B,'otro'),
   usuario:()=>userPdf(browser),cambios:()=>changes(browser),sandbox:()=>sandbox(browser),archivo:()=>fileProtocol(browser),respaldo:()=>fallback(browser),repeticiones:()=>repeat(browser)};
 const requested=process.env.V3_TESTS ? new Set(process.env.V3_TESTS.split(',')) : null;
 const selected=Object.entries(tasks).filter(([name])=>!requested || requested.has(name));
 const start=Date.now();const entries=await Promise.all(selected.map(async ([name,fn])=>{
  try{return [name,{ok:true,result:await fn()}]}catch(e){return [name,{ok:false,error:String(e),stack:e.stack}]}
 }));
 const report=Object.fromEntries(entries);
 const earlier=fs.existsSync('evidencia/v3/verificacion-final.json')?JSON.parse(fs.readFileSync('evidencia/v3/verificacion-final.json','utf8')):{};
 const refA=report.referenceA?.ok?report.referenceA:earlier.referenceA;
 const refB=report.referenceB?.ok?report.referenceB:earlier.referenceB;
 if(report.usuario?.ok && refA?.ok){
  const actual=report.usuario.result.pages.map(x=>x.hash), expected=refA.result.hashes;
  report.comparacion={ok:actual.length===expected.length && actual.every((v,i)=>v===expected[i]),pages:actual.length,matches:actual.map((v,i)=>v===expected[i])};
 }
 if(report.repeticiones?.ok && refB?.ok){
  const ref=refB.result.hashes;
  report.comparacionRepeticiones=report.repeticiones.result.map(r=>r.images.every((img,i)=>img.hash===ref[i]));
 }
 report.elapsedMs=Date.now()-start;
 fs.writeFileSync('evidencia/v3/'+(process.env.V3_REPORT || (requested?'verificacion-repetida.json':'verificacion-final.json')),JSON.stringify(report,null,2));
 const summary=Object.fromEntries(Object.entries(report).map(([k,v])=>[k,typeof v==='object' && 'ok' in v?{ok:v.ok,error:v.error}:v]));
 console.log(JSON.stringify(summary,null,2));await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
