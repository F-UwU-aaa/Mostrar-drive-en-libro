const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = 'http://127.0.0.1:8001/libro.html';
const OUT = path.join(__dirname, '..', 'evidencia', 'final');
require('node:fs').mkdirSync(OUT, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const failed = [];
  const bad = [];
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', e => pageErrors.push(String(e)));
  page.on('requestfailed', r => failed.push({ url: r.url(), err: r.failure() && r.failure().errorText }));
  page.on('response', r => { if (r.status() >= 400) bad.push({ url: r.url(), status: r.status() }); });

  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => /En vivo desde Drive|copia incrustada|No hay token/.test(document.querySelector('#statusText').textContent), null, { timeout: 90000 });
  await page.waitForTimeout(4000);

  const info = await page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll('#book img'));
    return {
      status: document.querySelector('#statusText').textContent,
      badge: document.querySelector('#sourceBadge').textContent,
      diag: document.querySelector('#diagLive').textContent,
      diagSource: document.querySelector('#diagSource').textContent,
      label: document.querySelector('#pageLabel').textContent,
      imgCount: imgs.length,
      imgs: imgs.map(i => ({ page: i.dataset.page, w: i.naturalWidth, h: i.naturalHeight, srcHead: i.src.slice(0, 30), complete: i.complete })),
      iframeHidden: document.querySelector('#driveFrame').hidden,
      fallbackHidden: document.querySelector('#viewerFallback').hidden,
      mode: document.querySelector('#book').className,
      pages: EMBEDDED_PAGES.length,
      tokens: LIVE_TOKENS.length,
      hashes: EMBEDDED_META.hashes.length,
      title: document.title
    };
  });
  console.log(JSON.stringify(info, null, 2));
  await page.screenshot({ path: path.join(OUT, 'desktop-inicial.png'), fullPage: false });

  // Flip forward through all spreads
  const labels = [];
  for (let i = 0; i < 5; i++) {
    labels.push(await page.textContent('#pageLabel'));
    const disabled = await page.$eval('#nextBtn', b => b.disabled);
    if (disabled) break;
    await page.click('#nextBtn');
    await page.waitForTimeout(1050);
  }
  labels.push(await page.textContent('#pageLabel'));
  console.log('FORWARD LABELS', labels);
  await page.screenshot({ path: path.join(OUT, 'desktop-final.png') });

  // Back to start
  const back = [];
  for (let i = 0; i < 6; i++) {
    const disabled = await page.$eval('#prevBtn', b => b.disabled);
    if (disabled) break;
    await page.click('#prevBtn');
    await page.waitForTimeout(1050);
    back.push(await page.textContent('#pageLabel'));
  }
  console.log('BACK LABELS', back);

  // Slider to page 5
  await page.$eval('#pageSlider', el => { el.value = '5'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(300);
  console.log('SLIDER LABEL', await page.textContent('#pageLabel'));

  // Keyboard right
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(1050);
  console.log('KEY LABEL', await page.textContent('#pageLabel'));

  // Drag/swipe left (next)
  const box = await page.locator('#stage').boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.mouse.move(cx + 120, cy);
  await page.mouse.down();
  await page.mouse.move(cx - 120, cy, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(1050);
  console.log('DRAG LABEL', await page.textContent('#pageLabel'));

  // Theme
  await page.click('#themeBtn');
  await page.waitForTimeout(300);
  console.log('THEME', await page.getAttribute('html', 'data-theme'));
  await page.screenshot({ path: path.join(OUT, 'desktop-oscuro.png') });

  // Hashes
  await page.click('#diag > summary');
  await page.click('#verifyHashes');
  await page.waitForTimeout(2500);
  const hashRows = await page.$$eval('#hashBody tr', trs => trs.map(tr => tr.innerText.replace(/\s+/g, ' ').trim()));
  console.log('HASH ROWS', hashRows);

  // Canvas extraction of the 7 embedded pages
  const canvases = await page.evaluate(async () => {
    const imgs = Array.from(document.querySelectorAll('#book img')).sort((a, b) => Number(a.dataset.page) - Number(b.dataset.page));
    const out = [];
    for (const el of imgs) {
      const img = new Image();
      img.src = el.src;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      c.getContext('2d').drawImage(img, 0, 0);
      out.push({ page: Number(el.dataset.page) + 1, w: c.width, h: c.height, png: c.toDataURL('image/png') });
    }
    return out;
  });
  for (const c of canvases) {
    fs.writeFileSync(path.join(OUT, `canvas-p${c.page}.png`), Buffer.from(c.png.split(',')[1], 'base64'));
  }
  console.log('CANVAS', canvases.map(c => `${c.page}:${c.w}x${c.h}`).join(' '));

  const report = {
    info, labels, back,
    theme: await page.getAttribute('html', 'data-theme'),
    hashRows,
    consoleErrors, pageErrors,
    failed: failed.filter(f => !/drive\.google\.com|googleusercontent|gstatic/.test(f.url)),
    failedAll: failed,
    bad: bad.filter(b => !/drive\.google\.com|googleusercontent|gstatic/.test(b.url)),
    badAll: bad
  };
  fs.writeFileSync(path.join(OUT, 'test-desktop.json'), JSON.stringify(report, null, 2));
  console.log('CONSOLE ERRORS', consoleErrors.length, consoleErrors.slice(0, 5));
  console.log('PAGE ERRORS', pageErrors);
  console.log('FAILED OUR', report.failed);
  console.log('BAD OUR', report.bad);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
