require('node:fs').mkdirSync('evidencia/v3', { recursive: true });
const demoId = require('./demo-id');
const { chromium }=require('playwright');
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 const c=await b.newContext({viewport:{width:1280,height:900}});const p=await c.newPage();
 const link='https://drive.google.com/file/d/' + demoId('A') + '/view';
 await p.goto('http://localhost:8000/libro-v3.html?url='+encodeURIComponent(link));
 await p.waitForFunction(()=>app.doc?.finished,null,{timeout:50000});
 await p.locator('#libro').scrollIntoViewIfNeeded();
 const inspect=()=>p.evaluate(()=>{
  const el=$('rightPage'),img=el.querySelector('img');
  const rect=img?.getBoundingClientRect();
  return {html:el.innerHTML.slice(0,300),hasImg:!!img,imgConnected:img?.isConnected,src:img?.src,
   complete:img?.complete,natural:img?[img.naturalWidth,img.naturalHeight]:null,
   rect:rect&&[rect.x,rect.y,rect.width,rect.height],style:img&&{display:getComputedStyle(img).display,visibility:getComputedStyle(img).visibility,opacity:getComputedStyle(img).opacity},
   p0:app.doc.pages[0].status,p0connected:app.doc.pages[0].image?.isConnected};
 });
 console.log('initial',await inspect());
 await p.screenshot({path:'evidencia/v3/inspect-inicial.png'});
 await p.click('#nextBtn');
 await p.waitForTimeout(700);
 console.log('next',await inspect());
 await p.screenshot({path:'evidencia/v3/inspect-next.png'});
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
