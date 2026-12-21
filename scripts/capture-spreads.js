const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, '..', 'evidencia', 'final');
require('node:fs').mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  await page.goto('http://127.0.0.1:8001/libro.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => /En vivo desde Drive|copia incrustada/.test(document.querySelector('#statusText').textContent), null, { timeout: 90000 });
  await page.waitForTimeout(800);
  const spreads = [
    { page: 2, name: 'pliego-2-3' },
    { page: 4, name: 'pliego-4-5' },
    { page: 6, name: 'pliego-6-7' }
  ];
  for (const s of spreads) {
    await page.$eval('#pageSlider', (el, v) => { el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); }, s.page);
    await page.waitForTimeout(500);
    const label = await page.textContent('#pageLabel');
    const stage = page.locator('#stage');
    await stage.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await stage.screenshot({ path: path.join(OUT, s.name + '.png') });
    console.log(s.name, label);
  }
  // end state
  await page.$eval('#pageSlider', el => { el.value = '7'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(400);
  await page.locator('#stage').screenshot({ path: path.join(OUT, 'pliego-fin.png') });
  console.log('fin', await page.textContent('#pageLabel'));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
