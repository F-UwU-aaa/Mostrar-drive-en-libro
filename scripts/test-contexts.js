const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = 'http://127.0.0.1:8001/libro.html';
const OUT = path.join(__dirname, '..', 'evidencia', 'final');
require('node:fs').mkdirSync(OUT, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

function attach(page) {
  const rec = { consoleErrors: [], pageErrors: [], failed: [], bad: [] };
  page.on('console', m => { if (m.type() === 'error') rec.consoleErrors.push(m.text()); });
  page.on('pageerror', e => rec.pageErrors.push(String(e)));
  page.on('requestfailed', r => rec.failed.push({ url: r.url(), err: r.failure() && r.failure().errorText }));
  page.on('response', r => { if (r.status() >= 400) rec.bad.push({ url: r.url(), status: r.status() }); });
  return rec;
}
const ours = u => !/drive\.google\.com|googleusercontent|gstatic|googleapis/.test(u);

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const report = {};

  /* ---------- 1. Sandboxed iframe via srcdoc ---------- */
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const rec = attach(page);
    await page.goto('http://127.0.0.1:8001/scripts/wrapper-sandbox.html', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);
    const frame = page.frames().find(f => f !== page.mainFrame());
    if (!frame) throw new Error('no se creó el iframe sandbox');
    await frame.waitForFunction(() => document.querySelector('#statusText') && /En vivo desde Drive|copia incrustada|No hay token/.test(document.querySelector('#statusText').textContent), null, { timeout: 90000 });
    await page.waitForTimeout(1200);
    const info = await frame.evaluate(() => ({
      origin: String(window.origin),
      status: document.querySelector('#statusText').textContent,
      badge: document.querySelector('#sourceBadge').textContent,
      label: document.querySelector('#pageLabel').textContent,
      imgs: Array.from(document.querySelectorAll('#book img')).map(i => `${i.naturalWidth}x${i.naturalHeight}`),
      frameHidden: document.querySelector('#driveFrame').hidden,
      fallbackHidden: document.querySelector('#viewerFallback').hidden,
      noteHidden: document.querySelector('#sandboxNote').hidden,
      noteText: document.querySelector('#sandboxNote').textContent.slice(0, 140),
      mode: document.querySelector('#book').className,
      cryptoSubtle: !!(window.crypto && window.crypto.subtle)
    }));
    // flip once
    await frame.click('#nextBtn');
    await page.waitForTimeout(1100);
    info.labelAfterNext = await frame.textContent('#pageLabel');
    await page.screenshot({ path: path.join(OUT, 'sandbox-srcdoc.png') });
    report.sandbox = { info, consoleErrors: rec.consoleErrors, pageErrors: rec.pageErrors, failed: rec.failed, bad: rec.bad };
    console.log('SANDBOX', JSON.stringify(report.sandbox, null, 2));
    await context.close();
  }

  /* ---------- 2. Mobile viewport ---------- */
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    const rec = attach(page);
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => /En vivo desde Drive|copia incrustada/.test(document.querySelector('#statusText').textContent), null, { timeout: 90000 });
    await page.waitForTimeout(600);
    const info = await page.evaluate(() => ({
      status: document.querySelector('#statusText').textContent,
      mode: document.querySelector('#book').className,
      label: document.querySelector('#pageLabel').textContent,
      viewport: [innerWidth, innerHeight],
      bodyScrollWidth: document.body.scrollWidth,
      bookWidth: document.querySelector('#book').getBoundingClientRect().width,
      img: (() => { const i = document.querySelector('#book .single-page img'); return i ? `${i.naturalWidth}x${i.naturalHeight}` : null; })()
    }));
    const labels = [info.label];
    for (let i = 0; i < 6; i++) {
      await page.click('#nextBtn');
      await page.waitForTimeout(950);
      labels.push(await page.textContent('#pageLabel'));
    }
    const prevDisabled = await page.$eval('#prevBtn', b => b.disabled);
    const nextDisabled = await page.$eval('#nextBtn', b => b.disabled);
    await page.screenshot({ path: path.join(OUT, 'movil-pagina7.png'), fullPage: false });
    // swipe right to go back
    const box = await page.locator('#stage').boundingBox();
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await page.mouse.move(cx - 100, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 100, cy, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(1000);
    const afterSwipe = await page.textContent('#pageLabel');
    report.mobile = { info, labels, prevDisabled, nextDisabled, afterSwipe, consoleErrors: rec.consoleErrors, pageErrors: rec.pageErrors, failed: rec.failed, bad: rec.bad };
    console.log('MOBILE', JSON.stringify(report.mobile, null, 2));
    await context.close();
  }

  /* ---------- 3. Primary live route blocked ---------- */
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const rec = attach(page);
    await page.route('**/viewer/img**', route => route.abort('failed'));
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => /copia incrustada/.test(document.querySelector('#statusText').textContent), null, { timeout: 90000 });
    await page.waitForTimeout(500);
    const info = await page.evaluate(() => ({
      status: document.querySelector('#statusText').textContent,
      badge: document.querySelector('#sourceBadge').textContent,
      diag: document.querySelector('#diagLive').textContent,
      label: document.querySelector('#pageLabel').textContent,
      imgs: Array.from(document.querySelectorAll('#book img')).map(i => `${i.naturalWidth}x${i.naturalHeight}`),
      errorHidden: document.querySelector('#errorBox').hidden
    }));
    await page.click('#nextBtn');
    await page.waitForTimeout(1050);
    info.labelAfterNext = await page.textContent('#pageLabel');
    await page.screenshot({ path: path.join(OUT, 'fallback-sin-viewer-img.png') });
    report.blocked = { info, consoleErrors: rec.consoleErrors, pageErrors: rec.pageErrors, failedOurs: rec.failed.filter(f => ours(f.url)), badOurs: rec.bad.filter(b => ours(b.url)) };
    console.log('BLOCKED', JSON.stringify(report.blocked, null, 2));
    await context.close();
  }

  /* ---------- 4. Three consecutive fresh contexts ---------- */
  {
    report.runs = [];
    for (let run = 1; run <= 3; run++) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      const page = await context.newPage();
      const rec = attach(page);
      const t0 = Date.now();
      await page.goto(BASE, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => /En vivo desde Drive|copia incrustada/.test(document.querySelector('#statusText').textContent), null, { timeout: 90000 });
      await page.waitForTimeout(400);
      const info = await page.evaluate(() => ({
        status: document.querySelector('#statusText').textContent,
        label: document.querySelector('#pageLabel').textContent,
        pages: document.querySelectorAll('#book img').length,
        dims: Array.from(document.querySelectorAll('#book img')).every(i => i.naturalWidth === 800 && i.naturalHeight === 1042)
      }));
      await page.click('#nextBtn');
      await page.waitForTimeout(1050);
      info.afterNext = await page.textContent('#pageLabel');
      report.runs.push({ run, ms: Date.now() - t0, info, consoleErrors: rec.consoleErrors, pageErrors: rec.pageErrors, failedOurs: rec.failed.filter(f => ours(f.url)), badOurs: rec.bad.filter(b => ours(b.url)) });
      console.log('RUN', run, JSON.stringify(report.runs[run - 1]));
      await context.close();
    }
  }

  fs.writeFileSync(path.join(OUT, 'test-contexts.json'), JSON.stringify(report, null, 2));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
