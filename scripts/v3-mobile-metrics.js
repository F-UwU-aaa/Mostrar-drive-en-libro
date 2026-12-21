require('node:fs').mkdirSync('evidencia/v3', { recursive: true });
const demoId = require('./demo-id');
const {chromium}=require('playwright'),fs=require('fs');
(async()=>{
 const b=await chromium.launch({channel:'chrome'}),c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),p=await c.newPage();
 await p.goto('http://localhost:8000/libro-v3.html');
 await p.setContent('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"></head><body style="margin:0"></body></html>');
 const html=fs.readFileSync('libro-v3.html','utf8');
 await p.evaluate(html=>{let f=document.createElement('iframe');f.id='f';f.setAttribute('sandbox','allow-scripts');f.style='width:100%;height:100vh;border:0';f.srcdoc=html;document.body.append(f)},html);
 const frame=await (await p.waitForSelector('#f')).contentFrame();
 await frame.fill('#linkInput','https://drive.google.com/file/d/' + demoId('A') + '/view');
 await frame.click('#loadBtn');await frame.waitForFunction(()=>app.doc?.finished,null,{timeout:45000});
 const data=await frame.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,single:$('book').classList.contains('single'),
  offenders:[...document.querySelectorAll('*')].map(e=>({tag:e.tagName,id:e.id,cls:e.className,rect:e.getBoundingClientRect().toJSON(),scroll:e.scrollWidth})).filter(x=>x.rect.right>innerWidth+1).slice(0,20)}));
 console.log(JSON.stringify(data,null,2));fs.writeFileSync('evidencia/v3/medidas-movil.json',JSON.stringify(data,null,2));await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
