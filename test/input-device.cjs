const { chromium } = require('/workspace/inkjet-shop/node_modules/playwright-core');
(async () => {
  const base = process.argv[2] || 'http://localhost:8090/';
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=/tmp/gt-stereo.wav'] });
  const ctx = await browser.newContext({ permissions: ['microphone'] }); const page = await ctx.newPage(); const errors = []; const dialogs = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('dialog', (d) => { dialogs.push(d.message().slice(0, 60)); d.accept(); });
  await page.goto(base + '#/live'); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForTimeout(300); await page.click('#inPanel summary');
  console.log('monitor default checked:', await page.isChecked('#inMon'));
  await page.click('#lvGo'); await page.waitForTimeout(500);
  const opts = await page.$$eval('#inDev option', (o) => o.map((x) => [x.value, x.textContent]));
  const target = opts.find((o) => /Input 2/.test(o[1])); await page.selectOption('#inDev', target[0]); await page.waitForTimeout(800);
  console.log('selected:', target[1], '| status:', await page.textContent('#inStatus'), '| saved id matches:', (await page.evaluate(() => JSON.parse(localStorage.getItem('gt.input')).deviceId)) === target[0]);
  await page.check('#inMon'); await page.waitForTimeout(200); console.log('monitor on after confirm:', await page.isChecked('#inMon'), '| warning dialog:', dialogs[0]);
  await page.reload(); await page.waitForTimeout(300); await page.click('#lvGo'); await page.waitForTimeout(600);
  console.log('after reload device:', await page.$eval('#inDev', (s) => s.options[s.selectedIndex].textContent), '| status:', await page.textContent('#inStatus'));
  console.log('ERRORS:', errors.join('\n') || 'none'); await browser.close();
})();
