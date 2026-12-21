const { chromium } = require('playwright');
const path = require('path');
const OUT = path.join(__dirname, '..', 'evidencia', 'final');
require('node:fs').mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const page = await context.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('http://127.0.0.1:8001/scripts/wrapper-sandbox.html', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  const frame = page.frames().find(f => f !== page.mainFrame());
  await frame.waitForFunction(() => /En vivo desde Drive|copia incrustada/.test(document.querySelector('#statusText').textContent), null, { timeout: 90000 });
  await page.waitForTimeout(600);
  const info = await frame.evaluate(() => {
    const img = document.querySelector('#viewerFallbackImg');
    return {
      origin: String(window.origin),
      fallbackHidden: document.querySelector('#viewerFallback').hidden,
      fallbackNatural: [img.naturalWidth, img.naturalHeight],
      fallbackComplete: img.complete,
      frameHidden: document.querySelector('#driveFrame').hidden,
      note: document.querySelector('#sandboxNote').textContent,
      status: document.querySelector('#statusText').textContent
    };
  });
  console.log('SANDBOX TOP', JSON.stringify(info, null, 2));
  await page.screenshot({ path: path.join(OUT, 'sandbox-visor-captura.png') });
  // hashes inside sandbox
  await frame.click('#diag > summary');
  await frame.click('#verifyHashes');
  await frame.waitForTimeout(2500);
  const rows = await frame.$$eval('#hashBody tr', trs => trs.map(tr => tr.innerText.replace(/\s+/g, ' ').trim()));
  console.log('SANDBOX HASHES', rows);
  console.log('CONSOLE ERRORS', errors);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
