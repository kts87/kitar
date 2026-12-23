const { chromium } = require('/workspace/inkjet-shop/node_modules/playwright-core');
(async () => {
  const base = process.argv[2] || 'http://localhost:8090/';
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=/tmp/gt-notes.wav'] });
  const errors = [];
  const run = async (name, vp, dpr, setup) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: dpr, permissions: ['microphone'], isMobile: vp.width < 900, hasTouch: true });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(name + ' ' + e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(name + ' ' + m.text()));
    await page.goto(base + '#/live'); await page.evaluate(() => localStorage.removeItem('gt.live')); await page.reload(); await page.waitForTimeout(500);
    if (setup) await setup(page);
    await page.click('#lvGo');
    // wait until a note is glowing (fake mic plays A3 first), then a bit for the glow
    await page.waitForFunction(() => document.querySelectorAll('.ld.hit,.ld.out').length > 0, null, { timeout: 15000 });
    await page.waitForTimeout(120);
    const info = await page.evaluate(() => { const st = document.querySelector('#stage'); const svg = document.querySelector('#lfb svg'); const lit = [...document.querySelectorAll('.ld.hit,.ld.hit2,.ld.out,.ld.out2')].map((g) => g.dataset.s + ':' + g.dataset.f); const b = svg.getBoundingClientRect(); return { cls: st.className, svgClass: svg.getAttribute('class'), svgW: Math.round(b.width), svgH: Math.round(b.height), note: document.querySelector('#hOct').textContent, lit: lit.join(' '), range: [...new Set([...document.querySelectorAll('.ld')].map((g) => +g.dataset.f))].sort((a, b) => a - b).join(',') }; });
    console.log(name, JSON.stringify(info));
    return { page, ctx };
  };
  let r = await run('phone-portrait', { width: 390, height: 844 }, 3);
  await r.page.waitForTimeout(800); await r.page.waitForFunction(() => document.querySelectorAll('.ld.hit,.ld.out').length > 0, null, { timeout: 15000 }); await r.page.waitForTimeout(100); console.log('phone shot lit:', await r.page.evaluate(() => [...document.querySelectorAll('.ld.hit,.ld.out')].map((g) => g.dataset.s + ':' + g.dataset.f).join(' '))); await r.page.screenshot({ path: 'shots/live-portrait-phone.png' });
  // fullscreen attempt on phone
  try { await r.page.click('#lvGo'); await r.page.click('#lvFs'); await r.page.waitForTimeout(400); await r.page.click('#lvGo2'); await r.page.waitForTimeout(300); await r.page.waitForFunction(() => document.querySelectorAll('.ld.hit,.ld.out').length > 0, null, { timeout: 15000 }); await r.page.waitForTimeout(100); console.log('fullscreen element:', await r.page.evaluate(() => document.fullscreenElement && document.fullscreenElement.id)); await r.page.screenshot({ path: 'shots/live-portrait-phone-fullscreen.png' }); } catch (e) { console.log('fullscreen skipped', e.message.split('\n')[0]); }
  await r.ctx.close();
  r = await run('phone-portrait-box1', { width: 390, height: 844 }, 3, async (p) => { await p.selectOption('#lvPos', '0'); await p.waitForTimeout(200); });
  await r.page.screenshot({ path: 'shots/live-portrait-phone-box.png' }); await r.ctx.close();
  r = await run('tablet-portrait', { width: 820, height: 1180 }, 2);
  await r.page.screenshot({ path: 'shots/live-portrait-tablet.png' });
  // rotate live: resize to landscape → layout must switch automatically
  await r.page.setViewportSize({ width: 1180, height: 820 }); await r.page.waitForTimeout(400);
  console.log('after rotate:', await r.page.evaluate(() => document.querySelector('#lfb svg').getAttribute('class')));
  await r.ctx.close();
  r = await run('tablet-landscape', { width: 1180, height: 820 }, 2);
  await r.page.screenshot({ path: 'shots/live-tablet-landscape.png' }); await r.ctx.close();
  r = await run('desktop-forced-portrait', { width: 1440, height: 900 }, 1, async (p) => { await p.selectOption('#lvOri', 'portrait'); await p.waitForTimeout(200); });
  await r.page.reload(); await r.page.waitForTimeout(400); console.log('persisted orient:', await r.page.inputValue('#lvOri')); await r.ctx.close();
  console.log('ERRORS:', errors.join('\n') || 'none');
  await browser.close();
})();
