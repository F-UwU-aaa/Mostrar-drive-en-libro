'use strict';

// Solo se transmiten enlaces a documentos públicos. No se usan cuentas ni claves.
const providers = [
  {name:'Raghu', url:u=>'https://cors.raghu.workers.dev/?url='+encodeURIComponent(u)},
  {name:'cors.dev', url:u=>'https://proxy.cors.dev/'+u},
  {name:'corsfix', url:u=>'https://proxy.corsfix.com/?'+u}
];
const $ = id => document.getElementById(id);
const cache = new Map();
const app = {doc:null, seq:0, position:0, theme:'light', log:[]};
const int = n => Math.round(n);
const isCurrent = d => app.doc === d && !d.controller.signal.aborted;
const usableProviders = () => window.origin==='null' ? providers.filter(p=>p.name!=='corsfix') : providers;
function restrictedFrame() {
  try { return window.origin==='null' && window!==window.top; } catch (_) { return window.origin==='null'; }
}

function log(message) {
  app.log.push(message);
  if (app.log.length > 30) app.log.shift();
  $('diagLog').textContent = app.log.join('\n');
}
function status(message, type='info') {
  $('statusText').textContent = message;
  $('statusBar').className = 'statusbar '+type;
}
function badge(message, type='') {
  $('sourceBadge').className = 'badge'+(type?' '+type:'');
  $('sourceBadge').textContent = message;
}
function error(title, detail) {
  $('errorTitle').textContent=title;
  $('errorDetail').textContent=detail;
  $('errorBox').hidden=false;
}
function storageGet(key) { try { return localStorage.getItem(key); } catch (_) { return null; } }
function storageSet(key,value) { try { localStorage.setItem(key,value); } catch (_) {} }

function parseLink(raw) {
  let u;
  try { u=new URL(raw.trim()); } catch (_) { return null; }
  if (u.protocol !== 'https:' || u.hostname.toLowerCase() !== 'drive.google.com') return null;
  const m=u.pathname.match(/^\/file\/d\/([\w-]{10,})(?:\/|$)/);
  const id=m ? m[1] : u.searchParams.get('id');
  if (!id || !/^[\w-]{10,}$/.test(id)) return null;
  const key=u.searchParams.get('resourcekey') || u.searchParams.get('resourceKey') || '';
  if (key && !/^[\w-]+$/.test(key)) return null;
  const preview=new URL('https://drive.google.com/file/d/'+encodeURIComponent(id)+'/preview');
  if (key) preview.searchParams.set('resourcekey',key);
  return {id, key, raw:raw.trim(), preview:preview.href, cacheKey:id+'|'+key};
}

function validViewerURL(value, path) {
  const u=new URL(value,'https://drive.google.com/viewer/');
  if (u.protocol!=='https:' || u.hostname!=='drive.google.com' || u.pathname!==path) throw new Error('Respuesta de Drive no válida');
  return u.href;
}
function previewInfo(text) {
  const m=text.match(/https:\/\/drive\.google\.com\/viewer\/upload\?[^"\s]+/);
  if (!m) throw new Error('El visor no publicó las páginas; el archivo puede ser privado o no ser un PDF');
  const upload=validViewerURL(JSON.parse('"'+m[0]+'"'),'/viewer/upload');
  let title='Documento de Google Drive';
  const t=text.match(/<title>([^<]+)<\/title>/i);
  if (t) {
    const el=document.createElement('textarea');
    el.innerHTML=t[1];
    title=el.value.replace(/\s*-\s*Google Drive\s*$/i,'').trim().slice(0,200)||title;
  }
  return {upload,title};
}
function googleJSON(text) {
  const from=text.indexOf('{'), to=text.lastIndexOf('}');
  if (from<0 || to<from) throw new Error('Respuesta de Drive sin datos');
  return JSON.parse(text.slice(from,to+1));
}
function uploadInfo(text) {
  const j=googleJSON(text);
  return {meta:validViewerURL(j.meta,'/viewer/meta'), page:validViewerURL(j.page,'/viewer/img')};
}
function metaInfo(text) {
  const data=googleJSON(text);
  const total=Number(data.pages);
  if (!Number.isInteger(total) || total < 1 || total > 10000) throw new Error('Número de páginas no válido');
  return total;
}

// Cada etapa prueba varios intermediarios en paralelo y usa la primera respuesta válida.
async function raceText(doc, target, label, parse) {
  const choices=usableProviders();
  const controllers=choices.map(()=>new AbortController());
  const abortAll=()=>controllers.forEach(c=>c.abort());
  doc.controller.signal.addEventListener('abort',abortAll,{once:true});
  const began=performance.now();
  const tasks=choices.map(async (provider,index)=>{
    const c=controllers[index];
    const timer=setTimeout(()=>c.abort(),12000);
    try {
      const response=await fetch(provider.url(target),{credentials:'omit',signal:c.signal,referrerPolicy:'no-referrer'});
      if (!response.ok) throw new Error('HTTP '+response.status);
      const content=await response.text();
      return {data:parse(content), provider, index, ms:int(performance.now()-began)};
    } finally { clearTimeout(timer); }
  });
  try {
    const winner=await Promise.any(tasks);
    controllers.forEach((c,i)=>{if(i!==winner.index)c.abort()});
    if (isCurrent(doc)) log(label+': '+winner.provider.name+' · '+winner.ms+' ms');
    return winner;
  } catch (e) {
    if (doc.controller.signal.aborted) throw new DOMException('Cancelado','AbortError');
    throw new Error('No se pudo obtener '+label.toLowerCase()+' mediante los intermediarios disponibles.');
  } finally { doc.controller.signal.removeEventListener('abort',abortAll); }
}

function updateLinks(link) {
  for (const id of ['openDrive','openDrive2','errorDrive']) {
    const a=$(id);
    a.hidden=!link;
    if (link) a.href=link.raw; else a.removeAttribute('href');
  }
  const blocked=!!link && restrictedFrame();
  $('iframeWrap').hidden=!link || blocked;
  $('viewerEmpty').hidden=!!link && !blocked;
  $('viewerEmpty').textContent=blocked?'Visor no disponible dentro del iframe aislado. Abre el enlace en Drive.':'Carga un enlace para mostrar el visor.';
  $('sandboxNote').hidden=!blocked;
  $('driveFrame').src=link && !blocked ? link.preview : 'about:blank';
}
function setTheme(theme) {
  app.theme=theme;
  document.documentElement.dataset.theme=theme;
  $('themeBtn').textContent=theme==='dark'?'☀ Modo claro':'◐ Modo oscuro';
  storageSet('drive-book-theme',theme);
}

function cover(panel, title, sub) {
  const c=document.createElement('div'); c.className='v3-cover';
  const t=document.createElement('strong');t.textContent=title;
  const s=document.createElement('small');s.textContent=sub;
  c.append(t,s); panel.replaceChildren(c);
}
function drawPage(panel, rec, number) {
  if (rec && (rec.status==='ready' || rec.preview)) {
    const image=rec.status==='ready'?rec.image:rec.preview;
    // No desmontar una imagen ya visible en cada actualización de progreso:
    // algunos navegadores tardan varios fotogramas en volver a pintarla.
    if (panel.firstElementChild!==image || panel.children.length!==1) panel.replaceChildren(image);
    return;
  }
  const p=document.createElement('div');p.className='v3-placeholder';
  p.textContent=rec && rec.status==='error'?'No se pudo cargar la página '+number+'. Usa Reintentar.':'Cargando página '+number+'…';
  panel.replaceChildren(p);
}
function mobile() { return innerWidth<=820; }
function spreadPosition(index) { return index<=0?0:(Math.floor((index+1)/2)*2-1); }
function drawBook() {
  const doc=app.doc, book=$('book');
  book.classList.toggle('single',mobile());
  if (!doc || !doc.pages.length) {
    cover($('leftPage'),'Libro desde Drive','Las páginas aparecerán aquí.');
    cover($('rightPage'),'Sin páginas','Carga un enlace público.');
    $('pageLabel').textContent='Sin páginas'; $('pageBadge').textContent='Sin páginas';
    $('prevBtn').disabled=true; $('nextBtn').disabled=true; $('pageSlider').disabled=true;
    return;
  }
  const total=doc.total || doc.pages.length;
  const pos=Math.max(0,Math.min(app.position,total-1));
  let label;
  if (mobile()) {
    drawPage($('rightPage'),doc.pages[pos],pos+1);
    label=doc.total?'Página '+(pos+1)+' de '+total:'Página 1 · contando…';
  } else if (pos===0) {
    cover($('leftPage'),doc.title || 'Libro desde Drive','Desliza o usa las flechas →');
    drawPage($('rightPage'),doc.pages[0],1);
    label=doc.total?'Página 1 de '+total:'Página 1 · contando…';
  } else {
    drawPage($('leftPage'),doc.pages[pos],pos+1);
    if (pos+1<total) drawPage($('rightPage'),doc.pages[pos+1],pos+2);
    else cover($('rightPage'),'Fin del libro',total+' páginas');
    label=pos+1<total?'Páginas '+(pos+1)+'–'+(pos+2)+' de '+total:'Página '+(pos+1)+' de '+total;
  }
  $('pageLabel').textContent=label; $('pageBadge').textContent=label;
  $('pageSlider').max=String(total); $('pageSlider').value=String(pos+1);
  $('pageSlider').disabled=!doc.total || total<2;
  $('prevBtn').disabled=pos===0;
  $('nextBtn').disabled=!doc.total || (mobile()?pos>=total-1:pos===0?total<=1:pos+2>=total);
  $('book').setAttribute('aria-label','Libro. '+label);
}
function navigate(direction) {
  const d=app.doc;
  if (!d || !d.total) return;
  const old=app.position;
  if (mobile()) app.position=Math.max(0,Math.min(d.total-1,old+direction));
  else if (direction>0) app.position=old===0?Math.min(1,d.total-1):Math.min(old+2,d.total-1);
  else app.position=old<=1?0:old-2;
  if (old===app.position) return;
  drawBook();
  const book=$('book');book.classList.remove('v3-turn-next','v3-turn-prev');
  void book.offsetWidth;
  book.classList.add(direction>0?'v3-turn-next':'v3-turn-prev');
}

function showProgress(doc) {
  if (!isCurrent(doc)) return;
  const total=doc.total;
  $('diagId').textContent=doc.link.id;
  $('diagSource').textContent=doc.source || 'Buscando…';
  $('diagPages').textContent=doc.loaded+' / '+(total || '…');
  $('diagTime').textContent=(doc.firstMs==null?'Primera página: pendiente':'Primera página: '+(doc.firstMs/1000).toFixed(2)+' s')+
    (doc.completeMs==null?'':' · completas: '+(doc.completeMs/1000).toFixed(2)+' s');
  $('heroPages').textContent=total ? total+' páginas' : 'Contando páginas…';
  if (doc.finished && doc.failed) {
    status('Carga incompleta: '+doc.loaded+' de '+total+' páginas. Reintenta las que faltan.','warn');
    badge('Incompleto','warn');
    error('Faltan páginas','Algunas páginas no pudieron descargarse. Revisa tu conexión o reintenta.');
  } else if (doc.finished && total) {
    status('Libro completo: '+doc.loaded+' de '+total+' páginas cargadas.','ok');
    badge('Completo · '+doc.loaded+'/'+total,'ok');
    $('errorBox').hidden=true;
  } else {
    status('Cargando páginas… '+doc.loaded+' de '+(total || '…')+'.','info');
    badge('Cargando '+doc.loaded+'/'+(total || '…'),'warn');
  }
  $('progressWrap').classList.toggle('on',!!total && !doc.finished);
  $('progressBar').style.width=total?((doc.loaded/total)*100)+'%':'0%';
}

async function getImageBlob(doc, remote, firstProvider) {
  const list=[firstProvider,...usableProviders().filter(p=>p!==firstProvider)];
  for (const p of list) {
    if (!isCurrent(doc)) throw new DOMException('Cancelado','AbortError');
    const ctrl=new AbortController();
    const abort=()=>ctrl.abort();
    doc.controller.signal.addEventListener('abort',abort,{once:true});
    const timer=setTimeout(abort,15000);
    try {
      const r=await fetch(p.url(remote),{credentials:'omit',signal:ctrl.signal,referrerPolicy:'no-referrer'});
      if (!r.ok) throw new Error('HTTP '+r.status);
      const blob=await r.blob();
      if (!blob.type.startsWith('image/') || blob.size<200) throw new Error('No es una imagen');
      return {blob,provider:p};
    } catch (e) {
      if (!isCurrent(doc)) throw new DOMException('Cancelado','AbortError');
      log('Página: '+p.name+' no respondió; probando respaldo.');
    } finally {
      clearTimeout(timer);
      doc.controller.signal.removeEventListener('abort',abort);
    }
  }
  throw new Error('Los intermediarios no devolvieron la imagen.');
}
async function loadPage(doc,index) {
  const rec=doc.pages[index];
  if (!rec || rec.status==='ready') return;
  rec.status='loading';
  try {
    const remote=new URL(doc.imageBase);
    remote.searchParams.set('page',String(index));
    remote.searchParams.set('w','800');
    remote.searchParams.set('webp','true');
    const {blob,provider}=await getImageBlob(doc,remote.href,doc.imageProvider);
    if (!isCurrent(doc)) return;
    const objectURL=URL.createObjectURL(blob);
    const image=new Image();image.alt='Página '+(index+1);image.draggable=false;image.decoding='async';
    try {
      await new Promise((resolve,reject)=>{
        image.onload=()=>image.naturalWidth>=50?resolve():reject(new Error('Imagen vacía'));
        image.onerror=()=>reject(new Error('Imagen ilegible'));
        image.src=objectURL;
      });
      if (image.decode) await image.decode();
    } catch (e) { URL.revokeObjectURL(objectURL); throw e; }
    if (!isCurrent(doc)) {URL.revokeObjectURL(objectURL);return;}
    rec.image=image;rec.objectURL=objectURL;rec.status='ready';rec.provider=provider.name;
    doc.loaded++;
    if (index===0 && doc.firstMs==null) doc.firstMs=int(performance.now()-doc.started);
    if (rec.previewURL) {URL.revokeObjectURL(rec.previewURL);rec.previewURL=null;rec.preview=null;}
  } catch (e) {
    if (!isCurrent(doc)) return;
    rec.status='error';doc.failed++;
    log('Página '+(index+1)+': '+e.message);
  }
  if (isCurrent(doc)) {showProgress(doc);drawBook();}
}
function record() {return {status:'waiting',image:null,objectURL:null,preview:null,previewURL:null};}

// La miniatura pública solo adelanta visualmente la página 1; no se cuenta
// como página terminada y se reemplaza por la imagen real del visor.
async function loadFastCover(doc) {
  if (doc.link.key) return; // La miniatura no acepta todas las claves de recurso.
  const ctrl=new AbortController();
  const abort=()=>ctrl.abort();
  doc.controller.signal.addEventListener('abort',abort,{once:true});
  const timer=setTimeout(abort,8000);
  let objectURL=null;
  try {
    const url='https://lh3.googleusercontent.com/d/'+encodeURIComponent(doc.link.id)+'=w800';
    const response=await fetch(url,{credentials:'omit',signal:ctrl.signal,referrerPolicy:'no-referrer'});
    if (!response.ok) return;
    const blob=await response.blob();
    if (!blob.type.startsWith('image/') || blob.size<200 || !isCurrent(doc)) return;
    const rec=doc.pages[0];
    if (!rec || rec.status==='ready') return;
    objectURL=URL.createObjectURL(blob);
    const image=new Image();image.alt='Página 1 (vista rápida)';image.draggable=false;image.decoding='async';
    await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=objectURL;});
    if (image.decode) await image.decode();
    if (!isCurrent(doc) || rec.status==='ready') return;
    rec.preview=image;rec.previewURL=objectURL;objectURL=null;
    if (doc.firstMs==null) doc.firstMs=int(performance.now()-doc.started);
    log('Primera página: vista rápida de Google; cargando la página completa.');
    showProgress(doc);drawBook();
  } catch (_) {
    // El libro completo sigue por su ruta habitual aunque falle la miniatura.
  } finally {
    if (objectURL) URL.revokeObjectURL(objectURL);
    clearTimeout(timer);
    doc.controller.signal.removeEventListener('abort',abort);
  }
}

function cancelDocument() {
  const old=app.doc;
  app.doc=null;
  if (!old) return;
  old.controller.abort();
  if (!old.finished || old.failed || !old.total || old.loaded!==old.total) {
    for (const page of old.pages) {
      if(page.objectURL) URL.revokeObjectURL(page.objectURL);
      if(page.previewURL) URL.revokeObjectURL(page.previewURL);
    }
  }
}
async function loadLink(raw) {
  cancelDocument();app.seq++;app.position=0;app.log=[];$('diagLog').textContent='';
  $('errorBox').hidden=true;$('pageTitle').textContent='Libro desde Google Drive';
  document.title='Libro desde Google Drive';
  $('diagId').textContent='—';$('diagSource').textContent='—';$('diagPages').textContent='—';$('diagTime').textContent='—';
  $('heroPages').textContent='Sin documento';$('progressWrap').classList.remove('on');
  const link=parseLink(raw);
  updateLinks(link); drawBook();
  if (!link) {
    status('Enlace de Drive no válido.','err');badge('Enlace inválido','err');
    error('Revisa el enlace','Pega un enlace HTTPS de archivo de Google Drive, por ejemplo /file/d/…/view o /open?id=….');
    return;
  }
  storageSet('drive-book-last-url',link.raw);
  const saved=cache.get(link.cacheKey);
  if (saved && saved.finished && !saved.failed) {
    saved.controller=new AbortController();app.doc=saved;
    $('pageTitle').textContent=saved.title;document.title=saved.title+' · Libro desde Drive';
    log('Copia de esta sesión: no se descargaron las páginas de nuevo.');
    showProgress(saved);drawBook();return;
  }
  const doc={link,controller:new AbortController(),pages:[],total:null,loaded:0,failed:0,finished:false,
    started:performance.now(),firstMs:null,completeMs:null,title:'Documento de Google Drive',source:''};
  app.doc=doc;
  doc.pages=[record()];
  drawBook();
  loadFastCover(doc);
  status('Buscando el documento y sus páginas…');badge('Conectando…','warn');
  $('diagId').textContent=link.id;
  try {
    const preview=await raceText(doc,link.preview,'Visor',previewInfo);
    if (!isCurrent(doc)) return;
    doc.title=preview.data.title;$('pageTitle').textContent=doc.title;document.title=doc.title+' · Libro desde Drive';
    const upload=await raceText(doc,preview.data.upload,'Direcciones de páginas',uploadInfo);
    if (!isCurrent(doc)) return;
    doc.imageBase=upload.data.page;doc.imageProvider=upload.provider;doc.source=upload.provider.name;
    showProgress(doc);drawBook();
    const first=loadPage(doc,0);
    const meta=await raceText(doc,upload.data.meta,'Recuento de páginas',metaInfo);
    if (!isCurrent(doc)) return;
    doc.total=meta.data;
    while(doc.pages.length<doc.total) doc.pages.push(record());
    showProgress(doc);drawBook();
    let next=1;
    async function worker() {
      while (isCurrent(doc)) {
        const n=next++;
        if(n>=doc.total)return;
        await loadPage(doc,n);
        if(n%80===79) await new Promise(resolve=>setTimeout(resolve,0));
      }
    }
    await Promise.all([first,...Array.from({length:Math.min(5,Math.max(0,doc.total-1))},worker)]);
    if (!isCurrent(doc)) return;
    doc.finished=true;
    if (!doc.failed && doc.loaded===doc.total) {
      doc.completeMs=int(performance.now()-doc.started);
      cache.set(link.cacheKey,doc);
      log('Libro completo: '+doc.loaded+'/'+doc.total+' imágenes reales.');
    }
    showProgress(doc);drawBook();
  } catch (e) {
    if (!isCurrent(doc)) return;
    // Impide que una descarga tardía sobrescriba el error de esta carga.
    doc.controller.abort();
    doc.finished=true;
    if (!doc.total && !doc.pages[0]?.preview && !doc.pages[0]?.image) doc.pages=[];
    status('No se pudo cargar el libro completo.','err');badge('No disponible','err');
    error('No se pudo acceder a todas las páginas','Comprueba que el enlace sea público y corresponda a un PDF. También puede haber fallado el intermediario; prueba Reintentar.');
    log('Carga detenida: '+e.message);
    $('diagSource').textContent='No disponible';drawBook();
  }
}

$('loadBtn').addEventListener('click',()=>loadLink($('linkInput').value));
$('linkInput').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();loadLink($('linkInput').value);}});
$('errorRetry').addEventListener('click',()=>loadLink($('linkInput').value));
$('themeBtn').addEventListener('click',()=>setTheme(app.theme==='dark'?'light':'dark'));
$('prevBtn').addEventListener('click',()=>navigate(-1));
$('nextBtn').addEventListener('click',()=>navigate(1));
$('pageSlider').addEventListener('input',e=>{
  const target=Number(e.target.value)-1;
  app.position=mobile()?target:spreadPosition(target);drawBook();
});
window.addEventListener('resize',()=>{if(app.doc){if(!mobile())app.position=spreadPosition(app.position);drawBook();}});
window.addEventListener('keydown',e=>{
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return;
  if(e.key==='ArrowRight'){e.preventDefault();navigate(1);}
  if(e.key==='ArrowLeft'){e.preventDefault();navigate(-1);}
});
let pointer=null;
$('stage').addEventListener('pointerdown',e=>{if(e.button===0)pointer={x:e.clientX,y:e.clientY,id:e.pointerId};});
$('stage').addEventListener('pointerup',e=>{
  if(!pointer || pointer.id!==e.pointerId)return;
  const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;pointer=null;
  if(Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy))navigate(dx<0?1:-1);
});
$('stage').addEventListener('pointercancel',()=>{pointer=null;});

setTheme(storageGet('drive-book-theme') || (matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));
drawBook();
let initial='';
try { initial=new URLSearchParams(location.search).get('url') || new URLSearchParams(location.hash.slice(1)).get('url') || ''; } catch (_) {}
initial=initial || storageGet('drive-book-last-url') || storageGet('driveBookUrl') || '';
if(initial){$('linkInput').value=initial;loadLink(initial);}
