const { chromium } = require('playwright');
const path = require('path');
const OUT = path.join(__dirname, '..', 'evidencia', 'final');
require('node:fs').mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const report = {};
  for (const [name, url] of [
    ['sandbox-scripts', 'http://127.0.0.1:8001/scripts/wrapper-sandbox.html'],
    ['sandbox-sameorigin', 'http://127.0.0.1:8001/scripts/wrapper-sandbox-sameorigin.html']
  ]) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);
    const frame = page.frames().find(f => f !== page.mainFrame());
    await frame.waitForFunction(() => /En vivo desde Drive|copia incrustada/.test(document.querySelector('#statusText').textContent), null, { timeout: 90000 });
    await page.waitForTimeout(5000);
    const info = await frame.evaluate(() => ({
      winOrigin: String(window.origin),
      locOrigin: String(window.location.origin),
      status: document.querySelector('#statusText').textContent,
      frameHidden: document.querySelector('#driveFrame').hidden,
      wrapHidden: document.querySelector('#iframeWrap').hidden,
      fallbackHidden: document.querySelector('#viewerFallback').hidden,
      skeletonHidden: document.querySelector('#iframeSkeleton').hidden,
      frameSrc: document.querySelector('#driveFrame').src,
      pages: document.querySelectorAll('#book img').length
    }));
    await page.screenshot({ path: path.join(OUT, name + '-final.png') });
    report[name] = { info, errors };
    console.log(name, JSON.stringify(report[name], null, 2));
    await context.close();
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
