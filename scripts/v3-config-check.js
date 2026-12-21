require('node:fs').mkdirSync('evidencia/v3', { recursive: true });
const demoId = require('./demo-id');
const {chromium}=require('playwright'),fs=require('fs');
(async()=>{
 const b=await chromium.launch({channel:'chrome'}),c=await b.newContext(),p=await c.newPage();
 const pdf='https://drive.google.com/file/d/' + demoId('B') + '/view';
 await p.goto('http://localhost:8000/libro-v3.html#url='+encodeURIComponent(pdf));
 await p.waitForFunction(()=>app.doc?.finished,null,{timeout:45000});
 const result=await p.evaluate(()=>({hashURL:app.doc.link.id,loaded:app.doc.loaded,
  formats:['https://drive.google.com/file/d/1234567890abc/view','https://drive.google.com/file/d/1234567890abc/preview','https://drive.google.com/open?id=1234567890abc','https://drive.google.com/uc?id=1234567890abc'].map(x=>parseLink(x)?.id),
  invalid:parseLink('https://example.com/file/d/1234567890abc/view')===null,
  beforeTheme:document.documentElement.dataset.theme}));
 await p.click('#themeBtn');result.afterTheme=await p.getAttribute('html','data-theme');
 await p.evaluate(pdf=>{localStorage.removeItem('drive-book-last-url');localStorage.setItem('driveBookUrl',pdf)},pdf);
 await p.goto('http://localhost:8000/libro-v3.html');
 await p.waitForFunction(()=>app.doc?.finished,null,{timeout:45000});
 result.migrated=await p.evaluate(()=>({id:app.doc.link.id,loaded:app.doc.loaded}));
 if(result.loaded!==2||result.formats.some(x=>x!=='1234567890abc')||!result.invalid||result.afterTheme===result.beforeTheme||result.migrated.loaded!==2)throw Error(JSON.stringify(result));
 fs.writeFileSync('evidencia/v3/configuracion.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
