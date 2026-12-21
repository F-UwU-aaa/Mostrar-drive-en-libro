const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({channel:'chrome'}),c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),p=await c.newPage();
 await p.goto('http://localhost:8000/libro-v3.html');
 const data=await p.evaluate(()=>{
  $('pageTitle').textContent='Atlas_del_cielo_Observaciones_de_prueba_con_un_titulo_muy_largo.pdf';
  return {width:innerWidth,scroll:document.documentElement.scrollWidth,overflows:[...document.querySelectorAll('*')].filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>({tag:e.tagName,id:e.id,cls:e.className,scroll:e.scrollWidth,client:e.clientWidth,overflow:getComputedStyle(e).overflowX})).slice(0,30)};
 });
 console.log(JSON.stringify(data,null,2));await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
