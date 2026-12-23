# ทฤษฎีกีต้าร์ไฟฟ้า KITAR
รุ่น **v1.0.0** · [ฝึกสเกลใน Live](https://kitar.vasperklaye.workers.dev/#/live) · [ดูวิธีใช้และเครดิตเสียง](RELEASES.md)

Static SPA (plain ES modules, no build) in `www/`. Live: [เปิด KITAR](https://kitar.vasperklaye.workers.dev/)

[แผนพัฒนาเสียงกีตาร์และมือ 3D ในคลังคอร์ด](ROADMAP.md)

- `www/js/theory.js` – engine (notes, intervals, scales, chords, voicings, positions) generated from interval formulas
- `www/js/practice.js` – YIN pitch detection, Karplus-Strong synth core, play-along exercises, quiz generators, daily homework
- `www/js/content.js` – Thai text · `app.js`/`ui.js`/`audio.js` – UI + Web Audio
- Test: `node test/test.mjs` · Screenshots: `node test/shots.cjs [url]` · Deploy: `npx wrangler deploy` (Worker `guitar-theory`, static assets)
