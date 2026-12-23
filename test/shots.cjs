const { chromium } = require('/workspace/inkjet-shop/node_modules/playwright-core');
const fs = require('fs');
(async () => {
  const exe = fs.readdirSync(process.env.HOME + '/.cache/ms-playwright').find((d) => d.startsWith('chromium-'));
  const browser = await chromium.launch({ executablePath: `${process.env.HOME}/.cache/ms-playwright/${exe}/chrome-linux/chrome`, args: ['--autoplay-policy=no-user-gesture-required'] }).catch(async () => chromium.launch({ executablePath: '/usr/bin/google-chrome' }));
  const base = process.argv[2] || 'http://localhost:8090/';
  const errors = [];
  for (const [vw, tag] of [[{ width: 1400, height: 900 }, 'desk'], [{ width: 390, height: 844 }, 'mob']]) {
    const page = await browser.newPage({ viewport: vw, deviceScaleFactor: tag === 'mob' ? 2 : 1 });
    page.on('pageerror', (e) => errors.push(`${tag} ${page.url()} ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`${tag} ${page.url()} console: ${m.text()}`); });
    for (const r of ['', 'keys', 'chords', 'theory', 'practice', 'techniques', 'play', 'quiz', 'homework']) {
      await page.goto(base + '#/' + r); await page.waitForTimeout(700);
      await page.screenshot({ path: `shots/${tag}-${r || 'home'}.png`, fullPage: tag === 'desk' ? false : false });
    }
    // interactions
    await page.goto(base + '#/'); await page.waitForTimeout(300);
    await page.selectOption('#scale', 'ionian'); await page.click('[data-root="5"]'); await page.waitForTimeout(200);
    const fNotes = await page.$$eval('.notes-row .nt b', (els) => els.map((e) => e.textContent).join(' '));
    console.log(tag, 'F major in UI:', fNotes);
    await page.selectOption('#pos', '0'); await page.waitForTimeout(200);
    await page.click('g.note.root'); 
    await page.goto(base + '#/play'); await page.waitForTimeout(300); await page.click('#go'); await page.waitForTimeout(2500);
    console.log(tag, 'play live:', await page.textContent('#live'), '| cur col:', await page.$$eval('.tcol.cur', (e) => e.length));
    await page.click('#go');
    await page.goto(base + '#/quiz?q=spelling'); await page.waitForTimeout(300); await page.click('.opt'); await page.waitForTimeout(200);
    console.log(tag, 'quiz feed:', (await page.textContent('#qfeed')).slice(0, 80));
    await page.goto(base + '#/homework'); await page.waitForTimeout(300); await page.click('.hw input[type=checkbox]'); await page.waitForTimeout(200);
    console.log(tag, 'hw:', await page.textContent('.hw-top'));
    await page.goto(base + '#/practice'); await page.waitForTimeout(300); await page.click('#mStart'); await page.waitForTimeout(1500); console.log(tag, 'metro lit:', await page.$$eval('.beat.lit', (e) => e.length)); await page.click('#mStart');
    if (tag === 'desk') { await page.evaluate(() => localStorage.clear()); await page.goto(base + '#/?root=9&scale=minpent'); await page.reload(); await page.waitForTimeout(800); await page.screenshot({ path: 'screenshot.png', fullPage: true }); }
    await page.close();
  }
  console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
  await browser.close();
})();
