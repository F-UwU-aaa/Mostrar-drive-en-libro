const { chromium } = require('playwright');
const path = require('path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  try {
    for (const name of ['libro.html', 'libro-final.html']) {
      for (const width of [1280, 390]) {
        const page = await browser.newPage({ viewport: { width, height: 900 }, offline: true });
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()); });
        await page.goto(pathToFileURL(path.join(__dirname, '..', name)).href);
        await page.waitForFunction(() => document.querySelector('#book img')?.naturalWidth === 800);
        assert.equal(await page.textContent('#pageLabel'), 'Página 1 de 7');
        await page.click('#nextBtn');
        await page.waitForFunction(() => document.querySelector('#pageLabel').textContent.includes('2'));
        assert.equal(await page.textContent('#pageLabel'), width === 390 ? 'Página 2 de 7' : 'Páginas 2–3 de 7');
        await page.click('#diag summary');
        await page.click('#verifyHashes');
        await page.waitForFunction(() => document.querySelectorAll('#hashBody tr').length === 7);
        assert.equal(await page.locator('#hashBody .ok').count(), 7);
        assert.deepEqual(errors, []);
        await page.close();
        console.log(`${name} · ${width}px · navegación y 7 imágenes verificadas sin red`);
      }
    }
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
