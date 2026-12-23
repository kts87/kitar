const { chromium } = require('/workspace/inkjet-shop/node_modules/playwright-core');
const fs = require('fs');
(async () => {
  const exe = fs.readdirSync(process.env.HOME + '/.cache/ms-playwright').find((d) => d.startsWith('chromium-'));
  const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=/tmp/gt-notes.wav', '--autoplay-policy=no-user-gesture-required'] });
  const base = process.argv[2] || 'http://localhost:8090/';
  const errors = [];
  for (const [vw, tag] of [[{ width: 1440, height: 900 }, 'desktop'], [{ width: 1180, height: 820 }, 'tablet-landscape']]) {
    const ctx = await browser.newContext({ viewport: vw, deviceScaleFactor: tag === 'desktop' ? 1 : 2, permissions: ['microphone'] });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(tag + ' ' + e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(tag + ' console ' + m.text()));
    await page.goto(base + '#/live'); await page.waitForTimeout(600);
    await page.click('#lvGo');
    const seen = []; let shot = false;
    for (let i = 0; i < 125; i++) {
      await page.waitForTimeout(100);
      const st = await page.evaluate(() => ({ note: document.querySelector('#hOct').textContent, badge: document.querySelector('#hBadge').textContent, hits: document.querySelectorAll('.ld.hit,.ld.hit2,.ld.out,.ld.out2').length, lit: [...document.querySelectorAll('.ld.hit,.ld.hit2,.ld.out,.ld.out2')].map((g) => g.dataset.s + ':' + g.dataset.f).join(' ') }));
      const key = st.note.split(' ')[0];
      if (st.hits && (!seen.length || seen[seen.length - 1].key !== key)) seen.push({ key, badge: st.badge, lit: st.lit });
      if (!shot && st.hits >= 3) { await page.screenshot({ path: `shots/live-${tag}.png` }); shot = true; }
      if (tag === 'desktop' && st.badge === 'นอกสเกล' && !fs.existsSync('shots/live-out.png')) await page.screenshot({ path: 'shots/live-out.png' });
    }
    console.log(tag, 'detected sequence:'); seen.forEach((x) => console.log('  ', x.key, x.badge, '→', x.lit));
    console.log(tag, 'trail:', await page.textContent('#trail'), '| in/out:', await page.textContent('#cIn'), await page.textContent('#cOut'));
    if (tag === 'desktop') fs.copyFileSync(`shots/live-${tag}.png`, 'screenshot-live.png');
    await ctx.close();
  }
  console.log('ERRORS:', errors.join('\n') || 'none');
  await browser.close();
})();
