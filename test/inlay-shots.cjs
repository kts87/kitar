const { chromium } = require('/workspace/inkjet-shop/node_modules/playwright-core');
(async () => {
  const base = process.argv[2] || 'http://localhost:8090/';
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const errors = [], dialogs = [];
  const views = { landscape: { width: 1180, height: 820 }, portrait: { width: 390, height: 844 } };
  async function open(vp) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message)); page.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss(); });
    await page.goto(base + '#/live'); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('gt.live', JSON.stringify({ root: 9, scale: 'minpent', minF: 0, maxF: 24, orient: 'auto', allFlash: true })); }); await page.reload(); await page.waitForTimeout(300);
    await page.click('.inl-panel summary'); return { ctx, page };
  }
  const shoot = async (page, name, orient) => {
    await page.evaluate(() => { window.__liveTest.light(57); }); await page.waitForTimeout(120);
    const info = await page.evaluate(() => { const s = document.querySelector('#lfb svg'); const g = s.querySelector('.inlays'); const kids = [...s.children]; const gi = kids.indexOf(g); const di = kids.findIndex((k) => k.querySelector && k.querySelector('circle.lit, .lit')); return { n: g ? g.querySelectorAll('image').length : 0, orient: s.getAttribute('data-orient') || s.getAttribute('class'), below: gi >= 0 && kids.slice(gi + 1).some((k) => /dot|note/.test(k.getAttribute('class') || '')) || gi < kids.length - 1 }; });
    if (orient === 'portrait') await page.$eval('.stage', (e) => e.scrollIntoView({ block: 'start' }));
    await page.waitForTimeout(name.includes('custom') ? 2600 : 50); if (orient === 'portrait') await page.screenshot({ path: `shots/${name}.png` }); else await page.locator('#lfb').screenshot({ path: `shots/${name}.png` });
    console.log(name, 'inlays:', info.n, 'under dots:', info.below);
  };
  for (const [orient, vp] of Object.entries(views)) {
    const { ctx, page } = await open(vp);
    for (const s of ['dots', 'birds', 'stars', 'beer', 'jack']) { await page.click(`[data-inl="${s}"]`); await page.waitForTimeout(100); await shoot(page, `inlay-${s}-${orient}`, orient); }
    await page.locator('#inlFile').setInputFiles(orient === 'landscape' ? '/tmp/custom-inlay.png' : '/tmp/custom-inlay.svg'); await page.waitForTimeout(600);
    await shoot(page, `inlay-custom-${orient}`, orient);
    const stored = await page.evaluate(() => { const v = JSON.parse(localStorage.getItem('gt.inlay')); return { style: v.style, kind: v.custom.slice(0, 26), len: v.custom.length, hasScript: /script|onload|onclick|evil/i.test(v.custom.startsWith('data:image/svg') ? decodeURIComponent(v.custom.split(',')[1]) : '') }; });
    console.log('  custom stored:', JSON.stringify(stored));
    if (orient === 'landscape') { // persistence + main fretboard
      await page.reload(); await page.waitForTimeout(300); console.log('  after reload style:', await page.evaluate(() => JSON.parse(localStorage.getItem('gt.inlay')).style), 'imgs:', await page.$$eval('#lfb .inlays image', (x) => x.length));
      await page.goto(base + '#/scales'); await page.waitForTimeout(400); await page.click('.inl-panel summary'); await page.click('[data-inl="birds"]'); await page.waitForTimeout(150);
      console.log('  scales page inlays:', await page.$$eval('.fretboard .inlays image, svg .inlays image', (x) => x.length));
      await page.locator('svg.fb, .fb-wrap svg, svg').first().screenshot({ path: 'shots/inlay-mainfretboard-birds.png' });
    }
    await ctx.close();
  }
  console.log('dialogs (should be none):', dialogs.length, '| ERRORS:', errors.join('\n') || 'none'); await browser.close();
})();
