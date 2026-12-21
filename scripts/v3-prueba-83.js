// Prueba sintética de lotes: las respuestas repetidas son deliberadas; no se
// usa para afirmar que un PDF real tiene páginas diferentes o idénticas.
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{
 const b=await chromium.launch(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'});
 const ctx=await b.newContext();
 const bytes=fs.readFileSync('ejemplo/p1.png');
 let requests=0,active=0,maxActive=0;
 await ctx.route('**/*',async r=>{
  const u=r.request().url();let target='';
   if(u.startsWith('http://localhost:8000/libro-v3.html?'))return r.fulfill({path:'libro-v3.html',contentType:'text/html; charset=utf-8'});
   if(u.startsWith('https://lh3.googleusercontent.com/d/'))return r.fulfill({status:200,contentType:'image/png',headers:{'Access-Control-Allow-Origin':'*'},body:bytes});
  if(u.startsWith('https://cors.raghu.workers.dev/')) target=new URL(u).searchParams.get('url')||'';
  else if(u.startsWith('https://proxy.cors.dev/'))target=u.slice('https://proxy.cors.dev/'.length);
  else if(u.startsWith('https://proxy.corsfix.com/?'))target=u.slice('https://proxy.corsfix.com/?'.length);
  else if(u.startsWith('https://drive.google.com/file/d/'))return r.fulfill({status:200,contentType:'text/html',body:'visor simulado'});
   else return r.abort();
  active++;maxActive=Math.max(maxActive,active);
  try{
   if(target.includes('/viewer/upload?'))return await r.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify({page:'img?id=mock',meta:'meta?id=mock'})});
   if(target.includes('/viewer/meta?'))return await r.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify({pages:83})});
   if(target.includes('/viewer/img?')){requests++;return await r.fulfill({status:200,contentType:'image/png',headers:{'Access-Control-Allow-Origin':'*'},body:bytes});}
   if(target.includes('/preview'))return await r.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},contentType:'text/html',body:'<title>PDF simulado</title><script>"https://drive.google.com/viewer/upload?ds\\u003dmock"</script>'});
   return await r.fulfill({status:404,headers:{'Access-Control-Allow-Origin':'*'}});
  } finally{active--;}
 });
 const p=await ctx.newPage();
 await p.goto('http://localhost:8000/libro-v3.html?url='+encodeURIComponent('https://drive.google.com/file/d/FAKE_DOCUMENT_1234567890/view'));
 await p.waitForFunction(()=>app.doc?.finished,null,{timeout:60000});
 const result=await p.evaluate(()=>({total:app.doc.total,loaded:app.doc.loaded,failed:app.doc.failed,status:$('statusText').textContent}));
 await p.$eval('#pageSlider',el=>{el.value='83';el.dispatchEvent(new Event('input',{bubbles:true}));});
 result.lastLabel=await p.textContent('#pageLabel');result.requests=requests;result.maxActive=maxActive;
 if(result.total!==83||result.loaded!==83||result.failed||result.lastLabel!=='Páginas 82–83 de 83')throw Error(JSON.stringify(result));
  console.log(JSON.stringify(result,null,2));
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
