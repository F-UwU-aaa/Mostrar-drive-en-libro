require('node:fs').mkdirSync('evidencia/v3', { recursive: true });
const demoId = require('./demo-id');
const {chromium}=require('playwright'),fs=require('fs');
const id=demoId('A');
const share='https://drive.google.com/file/d/'+id+'/view';
async function check(browser,kind){
 const context=await browser.newContext({viewport:{width:1280,height:900}});const page=await context.newPage();
 const errors=[];page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))});
 const url=kind==='http'?'http://localhost:8000/libro-v3.html':'file://'+process.cwd()+'/libro-v3.html';
 await page.goto(url+'?url='+encodeURIComponent(share),{waitUntil:'domcontentloaded'});
 const handle=await page.waitForSelector('#driveFrame');const frame=await handle.contentFrame();
 await frame.waitForFunction(()=>[...document.querySelectorAll('img')].some(x=>x.src.startsWith('blob:') && x.naturalWidth>0),null,{timeout:30000});
 const info=await frame.evaluate(()=>({url:location.href,body:document.body.innerText.slice(0,300),images:[...document.querySelectorAll('img')].filter(i=>i.src.startsWith('blob:')).length}));
 await page.locator('#iframeWrap').scrollIntoViewIfNeeded();
 await page.screenshot({path:`evidencia/v3/visor-incrustado-${kind}.png`});
 await page.evaluate(()=>$('driveFrame').src='about:blank');await context.close();
 return {...info,errors};
}
(async()=>{const browser=await chromium.launch({channel:'chrome'});
 const res=await Promise.allSettled(['http','file'].map(k=>check(browser,k)));
 const out=Object.fromEntries(res.map((v,i)=>[['http','file'][i],v.status==='fulfilled'?{ok:true,...v.value}:{ok:false,error:String(v.reason)}]));
 fs.writeFileSync('evidencia/v3/visor-incrustado.json',JSON.stringify(out,null,2));console.log(JSON.stringify(out,null,2));await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
