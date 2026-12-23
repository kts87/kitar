const { chromium } = require('/workspace/inkjet-shop/node_modules/playwright-core');
(async () => {
  const base = process.argv[2] || 'http://localhost:8090/';
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=/tmp/gt-stereo.wav'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, permissions: ['microphone'] });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(base + '#/live'); await page.evaluate(() => { localStorage.removeItem('gt.live'); localStorage.setItem('gt.input', JSON.stringify({ deviceId: 'no-such-device', channel: '1' })); }); await page.reload(); await page.waitForTimeout(400);
  await page.click('#inPanel summary');
  const sample = async (label) => { const seen = new Set(); let st = null; for (let i = 0; i < 40; i++) { await page.waitForTimeout(100); st = await page.evaluate(() => ({ note: document.querySelector('#hOct').textContent.split(' ')[0], m0: document.querySelector('#inM0 .in-db').textContent, m1: document.querySelector('#inM1 .in-db').textContent, status: document.querySelector('#inStatus').textContent, used0: document.querySelector('#inM0').classList.contains('used'), used1: document.querySelector('#inM1').classList.contains('used') })); if (/\d/.test(st.note)) seen.add(st.note); } console.log(label, '| status:', st.status, '| meters ch1', st.m0, 'ch2', st.m1, '| used', st.used0, st.used1, '| notes detected:', [...seen].join(' ') || 'none'); return seen; };
  await page.click('#lvGo'); await page.waitForTimeout(300);
  console.log('devices listed:', await page.$$eval('#inDev option', (o) => o.map((x) => x.textContent).join(' | ')));
  const s1 = await sample('channel 1 (silent input)');
  await page.click('#inCh button[data-v="2"]'); await page.evaluate(() => (document.querySelector('#hOct').textContent = '-'));
  const s2 = await sample('channel 2 (guitar)');
  await page.click('#inCh button[data-v="mix"]'); await page.evaluate(() => (document.querySelector('#hOct').textContent = '-'));
  const s3 = await sample('mix');
  await page.fill('#inGain', '75').catch(() => {}); await page.$eval('#inGain', (e) => { e.value = 75; e.dispatchEvent(new Event('input')); });
  console.log('gain label:', await page.textContent('#inGainV'), '| saved:', await page.evaluate(() => localStorage.getItem('gt.input')));
  await page.screenshot({ path: 'shots/input-panel.png', fullPage: false });
  // play-along page also uses the panel
  await page.goto(base + '#/play'); await page.waitForTimeout(400); await page.click('#inPanel summary'); await page.click('#micBtn'); await page.waitForTimeout(1500);
  console.log('play-along status:', await page.textContent('#inStatus'));
  console.log('RESULT ch1-silent:', s1.size === 0, 'ch2-detects:', s2.size > 0, 'mix-detects:', s3.size > 0);
  console.log('ERRORS:', errors.join('\n') || 'none'); await browser.close();
})();
