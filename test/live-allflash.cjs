const { chromium } = require('/workspace/inkjet-shop/node_modules/playwright-core');
(async () => {
  const base = process.argv[2] || 'http://localhost:8090/';
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=/tmp/gt-notes.wav'] });
  const errors = []; const EXPECT = { A3: 4, C4: 5, D4: 5, 'E♭4': 5, E4: 6, G4: 5, A4: 5, E2: 1, E3: 3, 'B♭4': 4 };
  for (const [name, vp, dpr] of [['tablet-landscape-box1', { width: 1180, height: 820 }, 2], ['phone-portrait-box1', { width: 390, height: 844 }, 3]]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: dpr, permissions: ['microphone'], isMobile: vp.width < 900, hasTouch: true });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(name + ' ' + e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(name + ' ' + m.text()));
    await page.goto(base + '#/live'); await page.evaluate(() => localStorage.removeItem('gt.live')); await page.reload(); await page.waitForTimeout(500);
    console.log(name, 'defaults: allFlash', await page.isChecked('#lvAll'), 'gate', await page.evaluate(() => window.__liveTest.L.gate));
    await page.selectOption('#lvPos', '0'); await page.waitForTimeout(200);
    await page.click('#lvGo');
    const seen = new Map(); let shotDone = false;
    for (let i = 0; i < 135; i++) {
      await page.waitForTimeout(90);
      const st = await page.evaluate(() => ({ note: document.querySelector('#hOct').textContent.split(' ')[0], badge: document.querySelector('#hBadge').textContent, lit: [...document.querySelectorAll('.ld.hit,.ld.hit2,.ld.out,.ld.out2')].map((g) => g.dataset.s + ':' + g.dataset.f + (g.classList.contains('hit') || g.classList.contains('out') ? '*' : '')), edges: (document.querySelector('#edgeB').textContent + ' ' + document.querySelector('#edgeA').textContent).trim() }));
      if (st.lit.length || st.edges) { const prev = seen.get(st.note); if (!prev || st.lit.length + (st.edges ? 1 : 0) > prev.lit.length + (prev.edges ? 1 : 0)) seen.set(st.note, st); }
      if (name.startsWith('tablet') && !shotDone && st.note === 'E♭4' && st.lit.length === 5) { await page.waitForTimeout(60); await page.screenshot({ path: 'shots/live-allflash.png' }); shotDone = true; }
      if (name.startsWith('phone') && st.note === 'E2' && st.edges && !seen.get('_shot')) { await page.screenshot({ path: 'shots/live-allflash-phone-edge.png' }); seen.set('_shot', 1); }
    }
    seen.delete('_shot');
    console.log(name, 'notes flashed:');
    for (const [k, v] of seen) console.log(`   ${k.padEnd(4)} ${v.badge.padEnd(10)} drawn lit ${v.lit.length} (expected positions ${EXPECT[k]}) [${v.lit.join(' ')}] ${v.edges ? '| edge: ' + v.edges : ''}`);
    const missing = Object.keys(EXPECT).filter((k) => !seen.has(k)); console.log('   missing notes:', missing.join(',') || 'none');
    console.log('   counters in/out:', await page.textContent('#cIn'), await page.textContent('#cOut'));
    await ctx.close();
  }
  console.log('ERRORS:', errors.join('\n') || 'none'); await browser.close();
})();
