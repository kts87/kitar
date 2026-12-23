import { mountTonePicker } from './tones.js';
import { bindGrips } from './gripPanel.js';
import { strokes } from './grip.js';
import { rootButtons, scaleChoicesHTML, positionsHTML, bindScalePicker, renderPositions } from './scalePicker.js';
import * as T from './theory.js';
import * as P from './practice.js';
import { SCALE_INFO, TECHNIQUES, PRACTICE, BASICS, FUNCTION_DESC } from './content.js';
import { $, $$, esc, fmtNote, fmtDeg, store, fretboardSVG, chordDiagramSVG, toast } from './ui.js';
import * as A from './audio.js';
import { pageLive } from './live.js';
import { inputPanelHTML, bindInputPanel } from './inputui.js';

// ---------------- global state ----------------
const S = Object.assign({ tuning: 'std', flats: false, labels: 'name', showAll: true, root: 9, scale: 'minpent', pos: -1, keyRoot: 0, keyMode: 'ionian', chordRoot: 0, chordType: 'maj' }, store.get('settings', {}));
const save = () => store.set('settings', { tuning: S.tuning, flats: S.flats, labels: S.labels, showAll: S.showAll, root: S.root, scale: S.scale, keyRoot: S.keyRoot, keyMode: S.keyMode, chordRoot: S.chordRoot, chordType: S.chordType });
const tun = () => T.TUNING_BY_ID[S.tuning].midi;
const metro = new A.Metronome();
let cleanup = null;

const ROOT_LABEL = (p) => ([1, 3, 6, 8, 10].includes(p) ? `${T.pcName(p)}/${T.pcName(p, true)}` : T.pcName(p));

const tuningOptions = () => T.TUNINGS.map((t) => `<option value="${t.id}" ${t.id === S.tuning ? 'selected' : ''}>${t.name}</option>`).join('');
const stepPattern = (semis) => semis.map((x, i) => (i + 1 < semis.length ? semis[i + 1] : 12) - x).map((d) => ({ 1: 'H', 2: 'W', 3: 'W+H', 4: '2W' }[d] || d)).join(' – ');
const chordName = (root, q) => fmtNote(T.noteName(root) + T.CHORD_BY_ID[q].sym);
function playVoicing(frets) { A.playChord(strokes(frets).map(n => n.midi)); }

function playScale(notes) { const c = A.ac(); const t = c.currentTime + 0.05; notes.forEach((m, i) => A.playMidi(m, { when: t + i * 0.28, dur: 0.5 })); }

function bindFretClicks(el) {
  el.addEventListener('click', (e) => { const g = e.target.closest('g.note'); if (!g) return; const s = +g.dataset.s, f = +g.dataset.f; const m = T.midiAt(tun(), s, f); A.playMidi(m); showPicked(s, f, m); });
}
function showPicked(s, f, m) { const el = $('#picked'); if (el) el.innerHTML = `สาย ${s} เฟร็ต ${f}: <b>${fmtNote(T.pcName(m, S.flats))}${Math.floor(m / 12) - 1}</b> = ${T.midiToFreq(m).toFixed(2)} Hz`; }

// ---------------- page: fretboard & scale explorer ----------------
function pageScales(q) {
  if (q.root != null) S.root = +q.root;
  if (q.scale && T.SCALE_BY_ID[q.scale]) S.scale = q.scale;
  S.pos = q.pos != null ? +q.pos : -1;
  const v = $('#view');
  v.innerHTML = `
  <section class="card">
    <h2>เฟรตบอร์ดกีต้าร์ไฟฟ้า <small>(Fretboard 0–24)</small></h2>
    <div class="controls">
      <label>จูนสาย (Tuning) <select id="tuning">${tuningOptions()}</select></label>
      <div class="seg" id="acc"><button data-v="0">♯ ชาร์ป</button><button data-v="1">♭ แฟลต</button></div>
      <div class="seg" id="lab"><button data-v="name">ชื่อโน้ต</button><button data-v="degree">ขั้น (Degree)</button></div>
      <div class="seg" id="mode"><button data-v="all">แสดงทุกโน้ต</button><button data-v="scale">เฉพาะสเกล</button></div>
    </div>
    <div id="scaleSound"></div>
    ${positionsHTML}
    <div class="fb-wrap" id="fb"></div>
    ${scaleChoicesHTML}
    <div class="controls">
      <button class="btn" id="playScale">▶ ฟังสเกล</button>
    </div>
    <div class="hint" id="picked">แตะโน้ตเพื่อฟังเสียง (A4 = 440 Hz, สาย 6 เปล่า = E2 82.41 Hz)</div>
  </section>
  <section class="card">
    <h2>สเกลและคีย์ <small>(Key & Scale Explorer)</small></h2>
    <div class="label">โน้ตราก (Root)</div>${rootButtons(S.root, 'root')}
    <div id="scaleInfo"></div>
  </section>`;
  $$('#acc button').forEach((b) => b.classList.toggle('on', +b.dataset.v === +S.flats));
  const draw = () => {
    const tuning = tun(), sc = T.SCALE_BY_ID[S.scale];
    const root = T.bestRoot(S.root, S.scale, S.flats);
    const notes = T.spellScale(root, S.scale, S.flats);
    const pcs = notes.map(T.notePc);
    const positions = T.scalePositions(tuning, S.root, S.scale);
    renderPositions(S, root, sc, positions);
    const marks = new Map();
    const inPos = S.pos >= 0 && positions[S.pos] ? new Set(positions[S.pos].notes.map((n) => `${n.s}-${n.f}`)) : null;
    for (let s = 1; s <= 6; s++) for (let f = 0; f <= T.MAX_FRET; f++) {
      const p = T.pcAt(tuning, s, f), i = pcs.indexOf(p);
      if (i < 0) continue;
      if (inPos && !inPos.has(`${s}-${f}`)) continue;
      marks.set(`${s}-${f}`, { label: S.labels === 'degree' ? sc.formula[i] : T.noteName(notes[i]), cls: i === 0 ? 'root' : 'scale' });
    }
    const chromDeg = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7'];
    const allLabel = S.labels === 'degree' ? (p) => chromDeg[T.mod(p - S.root, 12)] : null;
    $('#fb').innerHTML = fretboardSVG({ tuning, marks, showAll: S.showAll && !inPos, flats: S.flats, allLabel, showInlays: false });
    if (inPos) {
      const board = $('#fb');
      const bounds = $$('#fb .note:not(.hit)').map(n => n.getBoundingClientRect());
      if (bounds.length) {
        const center = (Math.min(...bounds.map(r => r.left)) + Math.max(...bounds.map(r => r.right))) / 2;
        board.scrollLeft += center - board.getBoundingClientRect().left - board.clientWidth / 2;
      }
    }
    $$('#lab button').forEach((b) => b.classList.toggle('on', b.dataset.v === S.labels));
    $$('#mode button').forEach((b) => b.classList.toggle('on', (b.dataset.v === 'all') === (S.showAll && !inPos)));
    $$('[data-root]').forEach((b) => b.classList.toggle('on', +b.dataset.root === S.root));
    // info
    const info = SCALE_INFO[S.scale];
    const semis = T.scaleSemis(S.scale);
    const tie = T.enharmonicTie(S.root, S.scale);
    const fits = info.fits.map((q) => `<button class="chip sm" data-chord="${T.notePc(root)}|${q}">${chordName(root, q)}</button>`).join(' ');
    let parent = '';
    if (sc.parent && sc.parent[1] > 0) { const ps = T.SCALE_BY_ID[sc.parent[0]]; const parRoot = T.bestRoot(T.mod(S.root - T.scaleSemis(sc.parent[0])[sc.parent[1]], 12), sc.parent[0], S.flats); parent = `<p>โหมดที่ ${sc.parent[1] + 1} ของ <b>${fmtNote(T.noteName(parRoot))} ${ps.en}</b> (โน้ตชุดเดียวกัน เริ่มคนละตัว)</p>`; }
    const sig = (S.scale === 'ionian' || S.scale === 'aeolian') ? (() => { const k = T.keySignature(root, S.scale); return `<p>เครื่องหมายประจำคีย์: ${k.sharps ? k.sharps + ' ♯' : k.flats ? k.flats + ' ♭' : 'ไม่มี ♯/♭'} · ${S.scale === 'ionian' ? `ไมเนอร์ญาติ (Relative minor): <b>${fmtNote(T.noteName(T.relativeMinor(root)))}m</b>` : `เมเจอร์ญาติ (Relative major): <b>${fmtNote(T.noteName(T.relativeMajor(root)))}</b>`}</p>`; })() : '';
    $('#scaleInfo').innerHTML = `
      <h3>${fmtNote(T.noteName(root))} ${sc.name} <small>(${sc.en})</small></h3>
      <div class="notes-row">${notes.map((n, i) => `<div class="nt ${i === 0 ? 'root' : ''}"><b>${fmtNote(T.noteName(n))}</b><span>${fmtDeg(sc.formula[i])}</span></div>`).join('')}</div>
      <table class="kv">
        <tr><th>สูตรขั้น (Formula)</th><td>${fmtDeg(sc.f)}${sc.alt ? ` <span class="muted">(เขียนแบบเทนชัน: ${fmtDeg(sc.alt)})</span>` : ''}</td></tr>
        <tr><th>ระยะห่าง (Steps)</th><td>${stepPattern(semis)} <span class="muted">(H = ครึ่งเสียง, W = เต็มเสียง)</span></td></tr>
        <tr><th>ครึ่งเสียงจากราก</th><td>${semis.join(', ')}</td></tr>
        <tr><th>อารมณ์เสียง</th><td>${info.mood}</td></tr>
        <tr><th>แนวเพลง/การใช้</th><td>${info.usage}</td></tr>
        <tr><th>ใช้กับคอร์ด</th><td>${fits} <div class="muted">${info.fitText}</div></td></tr>
      </table>
      ${parent}${sig}
      ${tie ? `<p class="muted">หมายเหตุ: คีย์นี้สะกดได้ทั้ง ${tie.map((r) => fmtNote(T.noteName(r))).join(' และ ')} (จำนวนเครื่องหมายเท่ากัน) — กดปุ่ม ♯/♭ ด้านบนเพื่อสลับ</p>` : ''}
      ${sc.chromatic || ['wholetone', 'dimhw', 'dimwh'].includes(S.scale) ? '<p class="muted">สเกลสมมาตรมีโน้ตไม่เท่ากับ 7 ตัว จึงไม่สามารถใช้ตัวอักษรละ 1 ครั้งได้ การสะกดใช้ตามสูตรขั้นที่นิยมในตำรา</p>' : ''}`;
    $('#playScale').onclick = () => { const base = 52 + T.mod(S.root - 4, 12); playScale([...semis.map((x) => base + x), base + 12]); };
    $$('[data-chord]').forEach((b) => (b.onclick = () => { const [rp, qq] = b.dataset.chord.split('|'); const v = T.voicingsFor(+rp, qq)[0]; if (v) playVoicing(v.frets); }));
  };
  $('#tuning').onchange = (e) => { S.tuning = e.target.value; save(); draw(); };
  $('#acc').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; S.flats = b.dataset.v === '1'; $$('#acc button').forEach((x) => x.classList.toggle('on', x === b)); save(); draw(); };
  $('#lab').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; S.labels = b.dataset.v; save(); draw(); };
  $('#mode').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; S.showAll = b.dataset.v === 'all'; if (S.showAll) S.pos = -1; save(); draw(); };
  bindScalePicker(S, change => {
    S.showAll = false;
    if (change === 'scale') save();
    draw();
  });
  v.querySelector('[data-root]').parentElement.onclick = (e) => { const b = e.target.closest('[data-root]'); if (!b) return; S.root = +b.dataset.root; save(); draw(); };
  bindFretClicks($('#fb'));
  draw();
}

// ---------------- page: diatonic chords ----------------
const KEY_MODES = [['ionian', 'เมเจอร์ (Major)'], ['aeolian', 'เนเชอรัลไมเนอร์ (Natural Minor)'], ['harmmin', 'ฮาร์มอนิกไมเนอร์ (Harmonic Minor)'], ['melmin', 'เมโลดิกไมเนอร์ (Melodic Minor)']];
function pageKeys() {
  const v = $('#view');
  v.innerHTML = `<section class="card"><h2>คอร์ดประจำคีย์ <small>(Diatonic Chords)</small></h2>
    <div class="label">คีย์ (Key)</div>${rootButtons(S.keyRoot, 'key')}
    <div class="controls"><div class="seg" id="kmode">${KEY_MODES.map(([id, n]) => `<button data-v="${id}">${n}</button>`).join('')}</div></div>
    <div id="keyOut"></div></section>
    <section class="card"><h2>ทางคอร์ดยอดนิยม <small>(Common Progressions)</small></h2><p class="muted">ทรานสโพสอัตโนมัติไปยังคีย์ที่เลือก — คีย์ไมเนอร์ใช้รากเดียวกัน (เช่นคีย์ A → A ไมเนอร์) · แตะเพื่อฟัง</p><div id="progOut"></div></section>`;
  const draw = () => {
    $$('[data-key]').forEach((b) => b.classList.toggle('on', +b.dataset.key === S.keyRoot));
    $$('#kmode button').forEach((b) => b.classList.toggle('on', b.dataset.v === S.keyMode));
    const root = T.bestRoot(S.keyRoot, S.keyMode, S.flats);
    const tri = T.diatonicChords(root, S.keyMode, false), sev = T.diatonicChords(root, S.keyMode, true);
    const isStd = S.keyMode === 'ionian' || S.keyMode === 'aeolian';
    const row = (c) => `<tr data-q="${T.notePc(c.root)}|${c.quality}"><td class="rn">${fmtDeg(c.roman)}</td><td><b>${fmtNote(c.symbol)}</b></td><td>${c.notes.map((n) => fmtNote(T.noteName(n))).join(' – ')}</td><td>${T.CHORD_BY_ID[c.quality].en}</td>${isStd ? `<td><span class="fn fn-${c.fn}">${T.FUNCTION_TH[c.fn]}</span></td>` : ''}</tr>`;
    $('#keyOut').innerHTML = `<h3>${fmtNote(T.noteName(root))} ${KEY_MODES.find((k) => k[0] === S.keyMode)[1]}: ${T.spellScale(root, S.keyMode).map((n) => fmtNote(T.noteName(n))).join(' ')}</h3>
      <h4>ทรัยแอด (Triads)</h4><div class="tbl"><table class="grid"><tr><th>ขั้น</th><th>คอร์ด</th><th>โน้ต</th><th>ชนิด</th>${isStd ? '<th>หน้าที่</th>' : ''}</tr>${tri.map(row).join('')}</table></div>
      <h4>คอร์ดเซเวนท์ (7th Chords)</h4><div class="tbl"><table class="grid"><tr><th>ขั้น</th><th>คอร์ด</th><th>โน้ต</th><th>ชนิด</th>${isStd ? '<th>หน้าที่</th>' : ''}</tr>${sev.map(row).join('')}</table></div>
      ${isStd ? `<ul class="muted">${Object.entries(FUNCTION_DESC).map(([k, d]) => `<li><span class="fn fn-${k}">${k}</span> ${d}</li>`).join('')}</ul>` : '<p class="muted">ในคีย์ไมเนอร์ ฮาร์มอนิกไมเนอร์ทำให้ได้คอร์ด V (เมเจอร์) และ vii° ส่วนเมโลดิกไมเนอร์ให้ IV เมเจอร์ด้วย นักดนตรีมักผสมทั้ง 3 แบบในเพลงเดียว</p>'}
      <p class="muted">เลขโรมันเขียนเทียบกับสเกลเมเจอร์ (เช่น ♭III = ขั้น 3 ที่ต่ำลงครึ่งเสียง) ตัวพิมพ์ใหญ่ = เมเจอร์, ตัวพิมพ์เล็ก = ไมเนอร์, ° = ดิมินิชท์, ø = ฮาล์ฟดิมินิชท์, + = ออกเมนเต็ด</p>`;
    $$('#keyOut tr[data-q]').forEach((tr) => (tr.onclick = () => { const [rp, q] = tr.dataset.q.split('|'); const vv = T.voicingsFor(+rp, q)[0]; if (vv) playVoicing(vv.frets); else A.playChord(T.chordPcs(+rp, q).map((p) => 48 + p)); }));
    const majRoot = T.bestRoot(S.keyRoot, 'ionian', S.flats), minRoot = T.bestRoot(S.keyRoot, 'aeolian', S.flats);
    $('#progOut').innerHTML = T.PROGRESSIONS.map((p) => { const ch = T.realizeProgression(p, p.mode === 'minor' ? minRoot : majRoot); return `<div class="prog" data-p="${p.id}"><div class="prog-h"><b>${fmtDeg(p.name)}</b> <span class="muted">— ${p.desc} · คีย์ ${fmtNote(T.noteName(p.mode === 'minor' ? minRoot : majRoot))}${p.mode === 'minor' ? ' ไมเนอร์' : ' เมเจอร์'}</span></div><div class="prog-c">${ch.map((c) => `<span class="pc"><b>${fmtNote(c.symbol)}</b><i>${fmtDeg(c.roman)}</i></span>`).join('')}</div></div>`; }).join('');
    $$('.prog').forEach((d) => (d.onclick = () => { const p = T.PROGRESSIONS.find((x) => x.id === d.dataset.p); const ch = T.realizeProgression(p, p.mode === 'minor' ? minRoot : majRoot); ch.forEach((c, i) => setTimeout(() => { const vv = T.voicingsFor(T.notePc(c.root), c.quality)[0]; if (vv) playVoicing(vv.frets); }, i * 900)); }));
  };
  v.querySelector('.roots').onclick = (e) => { const b = e.target.closest('[data-key]'); if (!b) return; S.keyRoot = +b.dataset.key; save(); draw(); };
  $('#kmode').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; S.keyMode = b.dataset.v; save(); draw(); };
  draw();
}

// ---------------- page: chord library ----------------
function pageChords() {
  const v = $('#view');
  const types = T.CHORD_TYPES.filter((c) => !c.hidden);
  v.innerHTML = `<section class="card"><h2>คลังคอร์ดยอดนิยม <small>(Chord Library)</small></h2>
    <div class="label">โน้ตราก (Root)</div>${rootButtons(S.chordRoot, 'croot')}
    <div class="label">ชนิดคอร์ด</div><div class="roots">${types.map((c) => `<button class="chip" data-ct="${c.id}">${c.sym || 'maj'}</button>`).join('')}</div>
    <div id="chordSound"></div>
    <div id="chordOut"></div>
    <p class="muted">ทุกรูปคอร์ดถูกตรวจด้วยโปรแกรม: โน้ตที่ได้จากการกดต้องตรงกับชุดโน้ตของคอร์ด และโน้ตเบสต้องเป็นราก (จูนมาตรฐาน) · E-shape = รากอยู่สาย 6, A-shape = รากอยู่สาย 5 · ● สีส้ม = ราก</p></section>`;
  let closeGrip;
  const draw = () => {
    closeGrip?.();

    $$('[data-croot]').forEach((b) => b.classList.toggle('on', +b.dataset.croot === S.chordRoot));
    $$('[data-ct]').forEach((b) => b.classList.toggle('on', b.dataset.ct === S.chordType));
    const ct = T.CHORD_BY_ID[S.chordType];
    // choose spelling of root: prefer the major-key spelling, respecting sharps/flats pref
    const root = T.bestRoot(S.chordRoot, ['min', 'm7', 'dim', 'm7b5', 'dim7'].includes(S.chordType) ? 'aeolian' : 'ionian', S.flats);
    const notes = T.spellChord(root, S.chordType);
    const vs = T.voicingsFor(S.chordRoot, S.chordType);
    $('#chordOut').innerHTML = `<h3>${chordName(root, S.chordType)} <small>${ct.name} (${ct.en})</small></h3>
      <table class="kv"><tr><th>สูตร</th><td>${fmtDeg(ct.f)}</td></tr><tr><th>โน้ต</th><td>${notes.map((n, i) => `<b>${fmtNote(T.noteName(n))}</b> <span class="muted">(${fmtDeg(ct.formula[i])})</span>`).join(' · ')}</td></tr></table>
      <div class="diagrams">${vs.map((vv, i) => { const labels = vv.frets.map((f, k) => (f == null ? '' : T.pcName(T.STD[k] + f, S.flats))); return `<div class="diag" data-i="${i}">${chordDiagramSVG(vv.frets, { title: chordName(root, S.chordType), rootPc: S.chordRoot, labels: spellLabels(vv.frets, notes), barre: vv.barre })}<div class="dname">${vv.name}</div><div class="frets">${vv.frets.map((f) => (f == null ? 'x' : f)).join(' ')}</div></div>`; }).join('') || '<p>ไม่มีรูปคอร์ด</p>'}</div>`;
    closeGrip = bindGrips($('#chordOut'), vs);
    $$('.diag').forEach(d => d.onclick = () => {
      closeGrip();
      playVoicing(vs[+d.dataset.i].frets);
    });
  };
  function spellLabels(frets, notes) { return frets.map((f, i) => { if (f == null) return ''; const p = T.mod(T.STD[i] + f, 12); const n = notes.find((x) => T.notePc(x) === p); return n ? T.noteName(n) : '?'; }); }
  v.querySelectorAll('.roots')[0].onclick = (e) => { const b = e.target.closest('[data-croot]'); if (!b) return; S.chordRoot = +b.dataset.croot; save(); draw(); };
  v.querySelectorAll('.roots')[1].onclick = (e) => { const b = e.target.closest('[data-ct]'); if (!b) return; S.chordType = b.dataset.ct; save(); draw(); };
  draw();
  return () => closeGrip?.();
}

// ---------------- page: theory basics ----------------
function pageTheory() {
  const C = T.parseNote('C');
  const v = $('#view');
  const chapters = ['โน้ตและเฟรต','ขั้นคู่','สเกล','คอร์ด','วงจรคู่ 5','คีย์ญาติ'];
  const chromatic = Array.from({length:13}, (_,i) =>
    `<button data-step="${i}" aria-pressed="${i===0}"><b>${fmtNote(ROOT_LABEL(i%12))}</b><small>${i+3}</small></button>`).join('');
  const listen = (label, notes, together=false) =>
    `<button class="listen" data-sound="${notes.join(',')}" data-together="${together}"><span aria-hidden="true">▶</span> ${label}</button>`;
  const ivRows = T.INTERVALS.map((iv) => { const d = iv.deg.split('/')[0]; const n = T.transpose(C, d === '8' ? '8' : d); return `<tr><td>${listen('C → '+fmtNote(T.noteName(n)),[48,48+iv.semis])}</td><td>${iv.semis}</td><td><b>${iv.short}</b></td><td>${iv.th}</td><td>${iv.en}</td><td>${iv.semis} เฟร็ต</td></tr>`; }).join('');
  const triads = ['maj', 'min', 'dim', 'aug', 'maj7', '7', 'm7', 'm7b5', 'dim7'].map((q) => { const ct = T.CHORD_BY_ID[q]; return `<tr><td>${listen('C'+ct.sym,ct.formula.map(d=>48+T.intervalSemis(d)),true)}</td><td>${ct.name} (${ct.en})</td><td>${fmtDeg(ct.f)}</td><td>${T.spellChord(C, q).map((n) => fmtNote(T.noteName(n))).join(' ')}</td></tr>`; }).join('');
  v.innerHTML = `<section class="card study">
    <h2>ทฤษฎีพื้นฐาน <small>เรียนผ่านเสียงกีตาร์</small></h2>
    <nav class="chapters" aria-label="เลือกบทเรียน">${chapters.map((name,i)=>
      `<button data-chapter="${i}"><small>0${i+1}</small>${name}</button>`).join('')}</nav>
    <article hidden><h3>โน้ตและครึ่งเสียง (Notes & Half steps)</h3><p>ลองเล่นสาย 5 ที่เฟรต 3 จะได้โน้ต C ขยับไปทางตัวกีตาร์หนึ่งเฟรต เสียงจะสูงขึ้นครึ่งเสียง</p>
      <div class="note-demo">
        <div class="demo-head"><strong id="stepReadout" aria-live="polite">C · เฟรต 3</strong>${listen('ฟัง C ถึง C', Array.from({length:13},(_,i)=>48+i))}</div>
        <div class="note-steps" role="group" aria-label="แตะฟังโน้ตบนสาย 5">${chromatic}</div>
        <small>แตะโน้ตเพื่อฟังเสียง · ตัวเลขคือเฟรตบนสาย 5 ในการจูนมาตรฐาน</small>
      </div>
      <p>${BASICS.natural}</p>
      <details><summary>ทำไม C♯ กับ D♭ ถึงอยู่เฟรตเดียวกัน?</summary><p>${BASICS.enharmonic}</p><p>${BASICS.notes}</p><p>${BASICS.guitar}</p></details></article>
    <article hidden><h3>ขั้นคู่ (Intervals)</h3><p>ขั้นคู่คือระยะห่างระหว่างโน้ตสองตัว ลองฟัง C → E♭ แล้วเทียบกับ C → E เสียงที่สองต่างกันเพียงเฟรตเดียว</p><div class="tbl"><table class="grid"><tr><th>แตะฟัง</th><th>ครึ่งเสียง</th><th>ย่อ</th><th>ชื่อไทย</th><th>English</th><th>บนสายเดียว</th></tr>${ivRows}</table></div></article>
    <article hidden><h3>การสร้างสเกล (Scale construction)</h3><p>${BASICS.scaleBuild}</p>
    <p class="study-tip">แตะชื่อสเกลเพื่อฟังจาก C ถึง C · W = 2 เฟรต และ H = 1 เฟรต</p><div class="tbl"><table class="grid"><tr><th>สเกล</th><th>สูตร</th><th>ระยะห่าง</th><th>ตัวอย่าง (C)</th></tr>${['ionian', 'aeolian', 'harmmin', 'melmin', 'majpent', 'minpent', 'blues'].map((id) => `<tr><td>${listen(T.SCALE_BY_ID[id].name,[...T.scaleSemis(id),12].map(n=>48+n))}</td><td>${fmtDeg(T.SCALE_BY_ID[id].f)}</td><td>${stepPattern(T.scaleSemis(id))}</td><td>${T.spellScale(C, id).map((n) => fmtNote(T.noteName(n))).join(' ')}</td></tr>`).join('')}</table></div></article>
    <article hidden><h3>การสร้างคอร์ด (Chord construction)</h3><p>${BASICS.chordBuild}</p><p class="study-tip">ลองฟัง C กับ Cm สังเกตว่า E ลดลงครึ่งเสียงเป็น E♭ ส่วน C และ G อยู่ที่เดิม</p><div class="tbl"><table class="grid"><tr><th>คอร์ด</th><th>ชนิด</th><th>สูตร</th><th>โน้ต</th></tr>${triads}</table></div><p>${BASICS.diatonic}</p></article>
    <article hidden><h3>วงจรคู่ 5 (Circle of Fifths)</h3><p>${BASICS.circle}</p>
    <p class="study-tip">แตะวงนอกเพื่อเลือกคีย์เมเจอร์ วงในแสดงไมเนอร์ญาติ</p><div class="circle-wrap"><div id="circle"></div><div id="circleInfo" class="circle-info"></div></div></article>
    <article hidden><h3>คีย์ญาติ เมเจอร์/ไมเนอร์ (Relative Major/Minor)</h3><p>${BASICS.relative}</p>
    <div class="demo-head">${listen('C Major',[48,50,52,53,55,57,59,60])}${listen('A Minor',[45,47,48,50,52,53,55,57])}</div><p>ทั้งสองสเกลใช้โน้ตชุดเดียวกัน ลองฟังว่าเมื่อเปลี่ยนโน้ตเริ่มและจบ ความรู้สึกเปลี่ยนไปอย่างไร</p><div class="tbl"><table class="grid"><tr><th>เมเจอร์</th><th>ไมเนอร์ญาติ</th><th>เครื่องหมาย</th></tr>${T.circleOfFifths().map((k) => `<tr><td>${k.major.map((n) => fmtNote(T.noteName(n))).join(' / ')}</td><td>${fmtNote(T.noteName(k.minor))}m</td><td>${k.sig.sharps ? k.sig.sharps + '♯' : k.sig.flats ? k.sig.flats + '♭' : '—'}${k.major[1] ? ' / 6♭' : ''}</td></tr>`).join('')}</table></div></article>
    <div class="study-footer"><button class="btn sm" id="prevLesson">← ก่อนหน้า</button><span></span><button class="btn sm" id="nextLesson"></button></div>
  </section>`;
  const lessons = $$('.study article');
  const tabs = $$('[data-chapter]');
  const steps = $$('[data-step]');
  let chapter = 0, timers = [], playing;
  function stopDemo() {
    timers.forEach(clearTimeout);
    timers = [];
    playing?.classList.remove('playing');
    playing = null;
  }
  function selectStep(i) {
    steps.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    $('#stepReadout').innerHTML = fmtNote(ROOT_LABEL(i%12)) + ' · เฟรต ' + (i+3);
  }
  steps.forEach((b,i)=>b.onclick=()=>{stopDemo(); selectStep(i); A.playMidi(48+i);});
  $$('[data-sound]').forEach(b=>b.onclick=()=>{
    const toggle = playing===b;
    stopDemo();
    if(toggle) return;
    A.ac();
    const notes = b.dataset.sound.split(',').map(Number);
    const gap = b.dataset.together==='true' ? 28 : notes.length===2 ? 550 : 310;
    playing = b;
    b.classList.add('playing');
    notes.forEach((m,i)=>timers.push(setTimeout(()=>{
      A.playMidi(m,{dur:gap<100?1:.42,gain:.23});
      if(chapter===0) selectStep(i);
    },gap*i)));
    timers.push(setTimeout(stopDemo,gap*(notes.length-1)+500));
  });
  function go(i) {
    stopDemo();
    chapter=i;
    lessons.forEach((el,j)=>el.hidden=i!==j);
    tabs.forEach((el,j)=>el.setAttribute('aria-pressed',String(i===j)));
    $('#prevLesson').disabled=i===0;
    $('.study-footer span').textContent=`${i+1} / ${chapters.length}`;
    $('#nextLesson').textContent=i===5?'ไปทำแบบทดสอบ →':'ถัดไป →';
  }
  tabs.forEach((b,i)=>b.onclick=()=>go(i));
  function turn(i) {
    if(i===chapters.length) {location.hash='/quiz';return;}
    go(i);
    tabs[i].focus({preventScroll:true});
    $('.chapters').scrollIntoView({block:'start'});
  }
  $('#prevLesson').onclick=()=>turn(chapter-1);
  $('#nextLesson').onclick=()=>turn(chapter+1);
  go(0);
  const cof = T.circleOfFifths();
  const R = 150, r2 = 100, cx = 175, cy = 175;
  let svg = `<svg viewBox="0 0 350 350" class="cof">`;
  cof.forEach((k, i) => { const a = (i * 30 - 90) * Math.PI / 180; const x = cx + R * Math.cos(a), y = cy + R * Math.sin(a), x2 = cx + r2 * Math.cos(a), y2 = cy + r2 * Math.sin(a); svg += `<g class="cof-k" data-i="${i}"><circle cx="${x}" cy="${y}" r="24"/><text x="${x}" y="${y + 5}">${fmtNote(k.major.map(T.noteName).join('/'))}</text></g><g class="cof-m" data-i="${i}"><circle cx="${x2}" cy="${y2}" r="19"/><text x="${x2}" y="${y2 + 4}">${fmtNote(T.noteName(k.minor))}m</text></g>`; });
  svg += `<text x="${cx}" y="${cy - 4}" class="cof-c">♯ ตามเข็ม</text><text x="${cx}" y="${cy + 14}" class="cof-c">♭ ทวนเข็ม</text></svg>`;
  $('#circle').innerHTML = svg;
  const show = (i) => {
    const k = cof[i]; const root = k.major[0];
    $$('.cof-k,.cof-m').forEach((g) => g.classList.toggle('on', +g.dataset.i === i));
    const ch = T.diatonicChords(root, 'ionian');
    const nb = [cof[(i + 11) % 12], cof[(i + 1) % 12]];
    $('#circleInfo').innerHTML = `<h4>${fmtNote(k.major.map(T.noteName).join(' / '))} เมเจอร์</h4><p>เครื่องหมาย: ${k.sig.sharps ? k.sig.sharps + ' ♯' : k.sig.flats ? k.sig.flats + ' ♭' : 'ไม่มี'}${k.major[1] ? ' (หรือ Gb = 6 ♭)' : ''}<br>โน้ต: ${T.spellScale(root, 'ionian').map((n) => fmtNote(T.noteName(n))).join(' ')}<br>ไมเนอร์ญาติ: <b>${fmtNote(T.noteName(k.minor))}m</b><br>คอร์ด I–IV–V: <b>${[0, 3, 4].map((j) => fmtNote(ch[j].symbol)).join(' – ')}</b><br>คีย์เพื่อนบ้าน: ${nb.map((x) => fmtNote(T.noteName(x.major[0]))).join(', ')}</p><p class="muted">${ch.map((c) => `${fmtDeg(c.roman)}=${fmtNote(c.symbol)}`).join(' · ')}</p>`;
  };
  $('#circle').onclick = (e) => { const g = e.target.closest('[data-i]'); if (g) show(+g.dataset.i); };
  show(0);
  return stopDemo;
}

// ---------------- metronome widget ----------------
const TIME_SIGS = [[2, 4], [3, 4], [4, 4], [5, 4], [6, 8], [7, 8], [12, 8]];
function metronomeHTML() {
  return `<div class="metro card inner" id="metro"><h3>🥁 เมโทรนอม (Metronome)</h3>
    <div class="metro-bpm"><button class="btn sm" data-d="-5">−5</button><button class="btn sm" data-d="-1">−1</button><input id="bpmN" type="number" min="30" max="300" value="${metro.bpm}"><span>BPM</span><button class="btn sm" data-d="1">+1</button><button class="btn sm" data-d="5">+5</button></div>
    <input id="bpmR" type="range" min="30" max="300" value="${metro.bpm}">
    <div class="controls"><label>อัตราจังหวะ <select id="ts">${TIME_SIGS.map(([a, b]) => `<option value="${a}" ${a === metro.beats ? 'selected' : ''}>${a}/${b}</option>`).join('')}</select></label>
    <label>ซอยจังหวะ <select id="sub"><option value="1">ไม่ซอย (1/4)</option><option value="2">1/8</option><option value="3">1/8 triplet</option><option value="4">1/16</option></select></label>
    <label class="chk"><input type="checkbox" id="acc1" checked> เน้นจังหวะ 1</label></div>
    <div class="beats" id="beats"></div>
    <div class="controls"><button class="btn primary" id="mStart">▶ เริ่ม</button><button class="btn" id="tap">แตะจับจังหวะ (Tap)</button></div>
    <p class="muted">ใน 6/8, 7/8, 12/8 คลิก 1 ครั้ง = โน้ตตัวเขบ็ด 1 ชั้น (1/8) และ BPM หมายถึงจำนวนคลิกต่อนาที</p></div>`;
}
function bindMetronome() {
  const setB = (b) => { metro.bpm = Math.max(30, Math.min(300, Math.round(b))); $('#bpmN').value = metro.bpm; $('#bpmR').value = metro.bpm; };
  const drawBeats = () => { $('#beats').innerHTML = [...Array(metro.beats)].map((_, i) => `<span class="beat ${i === 0 ? 'one' : ''}">${i + 1}</span>`).join(''); };
  $$('#metro [data-d]').forEach((b) => (b.onclick = () => setB(metro.bpm + +b.dataset.d)));
  $('#bpmN').onchange = (e) => setB(+e.target.value); $('#bpmR').oninput = (e) => setB(+e.target.value);
  $('#ts').onchange = (e) => { metro.beats = +e.target.value; drawBeats(); };
  $('#sub').onchange = (e) => (metro.sub = +e.target.value);
  $('#acc1').onchange = (e) => (metro.accentOn = e.target.checked);
  metro.onBeat = (i) => { $$('#beats .beat').forEach((x, k) => x.classList.toggle('lit', k === i)); };
  $('#mStart').onclick = () => { if (metro.running) { metro.stop(); $('#mStart').textContent = '▶ เริ่ม'; } else { A.ac(); metro.start(); $('#mStart').textContent = '■ หยุด'; } };
  let taps = [];
  $('#tap').onclick = () => { const t = performance.now(); taps = taps.filter((x) => t - x < 2500); taps.push(t); if (taps.length >= 2) { const d = (taps[taps.length - 1] - taps[0]) / (taps.length - 1); setB(60000 / d); } };
  drawBeats();
  if (metro.running) $('#mStart').textContent = '■ หยุด';
}

// ---------------- page: practice guide ----------------
function pagePractice() {
  const v = $('#view');
  const level = +store.get('practiceLevel',0);
  v.innerHTML = `<section class="card"><h2>วิธีซ้อม <small>เลือกแผนตามเวลาที่มี</small></h2>
    <div class="pick-grid routine" role="group" aria-label="แผนซ้อม">
      ${PRACTICE.levels.map((l,i)=>`<button data-level="${i}">${l.name.split(' (')[0]}<small>${l.minutes} นาที / วัน</small></button>`).join('')}
    </div>
    <div class="routine-body">
      <ol id="schedule"></ol>
      ${metronomeHTML()}
    </div>
    <h3>คู่มือและแบบฝึก</h3>
      <details class="guide"><summary>หลักการซ้อมที่ได้ผล</summary><ul>${PRACTICE.principles.map((x) => `<li>${x}</li>`).join('')}</ul></details>
      <details class="guide"><summary>การใช้เมโทรนอม & เป้าหมาย BPM</summary><ul>${PRACTICE.metronome.map((x) => `<li>${x}</li>`).join('')}</ul></details>
      <details class="guide"><summary>แบบฝึกหัดสไปเดอร์ (Spider Exercise)</summary><p>${PRACTICE.spider.desc}</p><pre class="tab">${esc(PRACTICE.spider.tab)}</pre><ul>${PRACTICE.spider.variants.map((x) => `<li>${x}</li>`).join('')}</ul><ul class="muted">${PRACTICE.spider.tips.map((x) => `<li>${x}</li>`).join('')}</ul><a class="btn" href="#/play?ex=spider">▶ ฝึกเล่นตามสไปเดอร์</a></details>
      <details class="guide"><summary>เรียนสเกลให้ทั่วคอกีต้าร์</summary><ol>${PRACTICE.neck.map((x) => `<li>${x}</li>`).join('')}</ol></details>
      <details class="guide"><summary>ฝึกหู (Ear Training)</summary><ul>${PRACTICE.ear.map((x) => `<li>${x}</li>`).join('')}</ul><a class="btn" href="#/quiz?q=earint">🎧 ไปฝึกหู</a></details>
  </section>`;
  function showLevel(i) {
    $$('.routine button').forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
    $('#schedule').innerHTML = PRACTICE.levels[i].blocks.map(([time,text]) =>
      `<li><b>${time}</b><span>${text}</span></li>`).join('');
  }
  $$('.routine button').forEach((b,i)=>b.onclick=()=>{
    store.set('practiceLevel',i);
    showLevel(i);
  });
  showLevel(PRACTICE.levels[level] ? level : 0);
  bindMetronome();
}

// ---------------- page: techniques ----------------
function pageTechniques(q) {
  const v = $('#view');
  const groups = [
    ['การดีด',['alt','econ','sweep','hybrid','tremolo']],
    ['การใช้นิ้ว',['hammer','pull','legato','slide','tap']],
    ['การคุมเสียง',['bend','vibrato','palm','mute','whammy']],
    ['ฮาร์โมนิก',['pinch','natural']],
  ];
  const selected = TECHNIQUES.find(t=>t.id===q.t);
  v.innerHTML = `<section class="card"><h2>เทคนิคกีตาร์ไฟฟ้า <small>${TECHNIQUES.length} เทคนิคพร้อมแท็บ</small></h2>
    <div class="roots technique-filter" role="group" aria-label="หมวดเทคนิค">
      ${['ทั้งหมด',...groups.map(g=>g[0])].map((name,i)=>`<button class="chip" data-filter="${i}">${name}</button>`).join('')}
    </div>
    <div id="tech-list">
    ${TECHNIQUES.map((t,i) => `<details class="tech" id="t-${t.id}" ${selected===t?'open':''}>
      <summary><span class="lesson-number">${String(i+1).padStart(2,'0')}</span><span><b>${t.name}</b><small>${t.en}</small></span></summary>
    <p>${t.desc}</p><h4>ขั้นตอน</h4><ol>${t.steps.map((s) => `<li>${s}</li>`).join('')}</ol>
    <h4>ข้อผิดพลาดที่พบบ่อย</h4><ul class="bad">${t.mistakes.map((s) => `<li>${s}</li>`).join('')}</ul>
    <h4>แบบฝึกหัด</h4><pre class="tab">${esc(t.tab)}</pre><p>🎯 <b>ความเร็วเป้าหมาย:</b> ${t.tempo}</p></details>`).join('')}
  </div><details class="guide"><summary>วิธีอ่านสัญลักษณ์แท็บ</summary><p class="muted">h = แฮมเมอร์ออน, p = พูลออฟ, / \\ = สไลด์ขึ้น/ลง, b = เบนด์, r = ปล่อย (release), pb = พรีเบนด์, ~ = ไวบราโต, x = มิวท์, t = แท็ป, &lt;12&gt; = ฮาร์โมนิกธรรมชาติ, P.M. = ปาล์มมิวท์</p></details></section>`;
  const filters = $$('[data-filter]');
  function filter(i) {
    filters.forEach((b,n)=>{
      b.classList.toggle('on',n===i);
      b.setAttribute('aria-pressed',String(n===i));
    });
    TECHNIQUES.forEach(t=>{
      $('#t-'+t.id).hidden = i>0 && !groups[i-1][1].includes(t.id);
    });
  }
  filters.forEach((b,i)=>b.onclick=()=>filter(i));
  filter(selected ? groups.findIndex(g=>g[1].includes(selected.id))+1 : 0);
  if (selected) $('#t-'+selected.id).scrollIntoView({block:'start'});

}

// ---------------- page: live play-along ----------------
function pagePlay(q) {
  const v = $('#view');
  const st = { ex: q.ex && P.EX_BY_ID[q.ex] ? q.ex : 'pent', key: q.key != null ? +q.key : 9, box: 0, pos: q.pos != null ? +q.pos : 1, prog: 'I-V-vi-IV', bpm: 70, loop: true, demo: true, mic: null, running: false };
  st.bpm = P.EX_BY_ID[st.ex].bpm;
  v.innerHTML = `<section class="card"><h2>ฝึกเล่นตาม <small>(Live Play-along)</small></h2>
    <div id="playSound"></div>
    <div class="controls">
      <label>แบบฝึกหัด <select id="ex">${P.EXERCISES.map((e) => `<option value="${e.id}" ${e.id === st.ex ? 'selected' : ''}>[${e.cat}] ${e.name}</option>`).join('')}</select></label>
      <label id="o-key">คีย์ <select id="key">${[...Array(12).keys()].map((p) => `<option value="${p}" ${p === st.key ? 'selected' : ''}>${ROOT_LABEL(p)}</option>`).join('')}</select></label>
      <label id="o-box">บ็อกซ์/รูปแบบ <select id="box"></select></label>
      <label id="o-pos">เฟร็ตเริ่ม <select id="pos">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((p) => `<option ${p === st.pos ? 'selected' : ''}>${p}</option>`).join('')}</select></label>
      <label id="o-prog">ทางคอร์ด <select id="prog">${T.PROGRESSIONS.filter((p) => p.chords.length <= 4).map((p) => `<option value="${p.id}">${p.name}</option>`).join('')}</select></label>
    </div>
    <div class="controls"><label>BPM <input type="number" id="pbpm" min="30" max="240" value="${st.bpm}" style="width:80px"></label>
      <label class="chk"><input type="checkbox" id="loop" checked> วนซ้ำ</label>
      <label class="chk"><input type="checkbox" id="demo" checked> เล่นเสียงตัวอย่าง</label>
      <button class="btn" id="micBtn">🎤 เปิดไมค์ตรวจโน้ต</button></div>
    ${inputPanelHTML()}
    <div class="controls"><button class="btn primary" id="go">▶ เริ่ม (นับ 1 ห้อง)</button><div class="live" id="live">—</div></div>
    <div class="stats" id="stats"></div>
    <div class="tabview" id="tabv"></div>
    <div class="fb-wrap" id="pfb"></div>
    <p class="muted">วิธีใช้: เสียบกีต้าร์ผ่านออดิโออินเทอร์เฟซ หรือวางมือถือ/โน้ตบุ๊กใกล้แอมป์ แล้วกด "เปิดไมค์" แอปจะฟังด้วยอัลกอริทึม YIN และเทียบระดับเสียงกับโน้ตที่ต้องเล่น (ยอมรับคลาดเคลื่อน ±45 เซนต์ และไม่นับผิดถ้าเป็นโน้ตเดียวกันต่างออกเทฟ) · เมื่อเปิดไมค์ แนะนำให้ปิด "เสียงตัวอย่าง" และใช้หูฟัง · ถ้าไม่อนุญาตไมค์ ก็ยังเล่นตามได้ (ไม่มีการให้คะแนน)</p></section>`;
  const show = () => {
    const opts = P.EX_BY_ID[st.ex].opts;
    $('#o-key').style.display = opts.includes('key') ? '' : 'none';
    $('#o-box').style.display = opts.includes('box5') || opts.includes('box7') ? '' : 'none';
    $('#o-pos').style.display = opts.includes('pos') ? '' : 'none';
    $('#o-prog').style.display = opts.includes('prog') ? '' : 'none';
    const n = opts.includes('box7') ? 7 : 5;
    $('#box').innerHTML = [...Array(n).keys()].map((i) => `<option value="${i}" ${i === st.box ? 'selected' : ''}>${n === 5 ? 'Box' : '3NPS #'} ${i + 1}</option>`).join('');
  };
  let ex = null, results = [];
  const build = () => { ex = P.buildExercise(st.ex, { keyPc: st.key, box: st.box, pos: st.pos, prog: st.prog, tuning: T.STD }); results = ex.events.map(() => null); renderTab(-1); renderFb(-1); renderStats(); };
  const renderStats = () => { const j = results.filter((r) => r != null); const ok = j.filter((r) => r).length; const best = store.get('best', {})[st.ex]; $('#stats').innerHTML = `ความแม่น: <b>${j.length ? Math.round((ok / j.length) * 100) : 0}%</b> (${ok}/${j.length}) ${best != null ? `· สถิติดีที่สุด ${best}%` : ''}${st.mic ? '' : ' · <span class="muted">ไม่ได้เปิดไมค์ = ไม่ให้คะแนน</span>'}`; };
  const renderTab = (cur) => {
    let cols = ex.events.map((e, i) => {
      const cell = (s) => { if (e.chord) { const nn = e.notes.find((n) => n.s === s); return nn ? String(nn.f) : ''; } const nn = e.notes.find((n) => n.s === s); if (!nn) return ''; return (e.tech === 'h' ? 'h' : e.tech === 'p' ? 'p' : '') + nn.f + (e.bend ? (e.bend === 2 ? 'b' : '½b') : ''); };
      return `<div class="tcol ${i === cur ? 'cur' : ''} ${results[i] === true ? 'ok' : results[i] === false ? 'bad' : ''}" data-i="${i}">${e.chord ? `<div class="tch">${fmtNote(e.chord)}</div>` : '<div class="tch"></div>'}${[1, 2, 3, 4, 5, 6].map((s) => `<div class="tc">${cell(s)}</div>`).join('')}</div>`;
    }).join('');
    $('#tabv').innerHTML = `<div class="tlab"><div class="tch"></div>${['e', 'B', 'G', 'D', 'A', 'E'].map((x) => `<div class="tc">${x}</div>`).join('')}</div><div class="tscroll">${cols}</div>`;
    if (cur >= 0) { const c = $(`#tabv .tcol[data-i="${cur}"]`); const sc = $('#tabv .tscroll'); if (c && sc) sc.scrollLeft = c.offsetLeft - sc.clientWidth / 3; }
  };
  const renderFb = (cur) => {
    const marks = new Map();
    const seen = new Set();
    ex.events.forEach((e) => e.notes.forEach((n) => { const k = `${n.s}-${n.f}`; if (!seen.has(k)) { seen.add(k); marks.set(k, { label: T.pcName(T.STD[6 - n.s] + n.f, S.flats), cls: 'dim' }); } }));
    if (cur >= 0) { ex.events[cur].notes.forEach((n) => marks.set(`${n.s}-${n.f}`, { label: T.pcName(n.midi, S.flats), cls: 'cur' })); const nx = ex.events[cur + 1]; if (nx) nx.notes.forEach((n) => { const k = `${n.s}-${n.f}`; if (marks.get(k)?.cls !== 'cur') marks.set(k, { label: T.pcName(T.STD[6 - n.s] + n.f, S.flats), cls: 'next' }); }); }
    const maxF = Math.min(24, Math.max(12, ...ex.events.flatMap((e) => e.notes.map((n) => n.f + 2))));
    $('#pfb').innerHTML = fretboardSVG({ tuning: T.STD, marks, maxFret: maxF });
  };
  let raf = 0, timer = 0;
  const stop = () => { st.running = false; cancelAnimationFrame(raf); clearInterval(timer); $('#go').textContent = '▶ เริ่ม (นับ 1 ห้อง)'; };
  const start = () => {
    build(); const c = A.ac(); st.running = true; $('#go').textContent = '■ หยุด';
    const spb = 60 / st.bpm, bpb = ex.beatsPerBar;
    const t0 = c.currentTime + 0.15, startT = t0 + bpb * spb;
    const total = ex.events.reduce((a, e) => a + e.beats, 0);
    const starts = []; let acc = 0; ex.events.forEach((e) => { starts.push(acc); acc += e.beats; });
    let schedBeat = 0, schedEv = 0, cycle = 0;
    const frames = ex.events.map(() => ({ hits: 0, voiced: 0 }));
    // scheduler: clicks (count-in + all beats) and demo notes
    const sched = () => {
      const horizon = c.currentTime + 0.15;
      while (t0 + schedBeat * spb < horizon) { const isCount = schedBeat < bpb; const bInBar = schedBeat % bpb; A.click(t0 + schedBeat * spb, bInBar === 0); schedBeat++; if (!st.loop && !isCount && schedBeat - bpb >= total) break; }
      while (true) { const idx = schedEv % ex.events.length, cyc = Math.floor(schedEv / ex.events.length); if (!st.loop && cyc > 0) break; const tt = startT + (cyc * total + starts[idx]) * spb; if (tt > horizon) break; if (st.demo) { const e = ex.events[idx]; if (e.chord) e.notes.forEach((n, k) => A.playMidi(n.midi, { when: tt + k * 0.025, dur: e.beats * spb * 0.9, gain: 0.22 })); else A.playMidi(e.notes[0].midi, { when: tt, dur: Math.max(0.25, e.beats * spb), gain: 0.3 }); } schedEv++; }
    };
    sched(); timer = setInterval(sched, 25);
    let lastIdx = -1;
    const judge = (i) => { if (!st.mic) return; results[i] = frames[i].hits >= 3; frames[i] = { hits: 0, voiced: 0 }; };
    const loop = () => {
      if (!st.running) return;
      const now = c.currentTime;
      const f = st.mic ? st.mic.read() : -1;
      if (st.mic) { const lv = Math.min(100, Math.round(st.mic.level * 400)); $('#live').innerHTML = f > 0 ? `ได้ยิน: <b>${T.freqToNote(f, S.flats).label}</b> ${T.freqToNote(f).cents > 0 ? '+' : ''}${T.freqToNote(f).cents}¢ <span class="meter"><i style="width:${lv}%"></i></span>` : `กำลังฟัง… <span class="meter"><i style="width:${lv}%"></i></span>`; }
      if (now < startT) { const beat = Math.floor((now - t0) / spb); if (beat >= 0) $('#live').innerHTML = st.mic ? $('#live').innerHTML : `นับเข้า: <b>${bpb - beat}</b>`; raf = requestAnimationFrame(loop); return; }
      const pos = (now - startT) / spb; const cyc = Math.floor(pos / total);
      if (!st.loop && cyc > 0) { if (lastIdx >= 0) judge(lastIdx); finish(); return; }
      const inCyc = pos - cyc * total; let idx = 0; while (idx + 1 < starts.length && starts[idx + 1] <= inCyc) idx++;
      if (idx !== lastIdx) {
        if (lastIdx >= 0) judge(lastIdx);
        if (idx === 0 && lastIdx > 0) { saveBest(); results = ex.events.map(() => null); }
        lastIdx = idx; renderTab(idx); renderFb(idx); renderStats();
      }
      // collect detections, skipping first 50 ms of note to ignore previous note's tail
      const e = ex.events[idx]; const evStart = startT + (cyc * total + starts[idx]) * spb;
      if (st.mic && f > 0 && now - evStart > 0.05) { frames[idx].voiced++; const ok = e.chord ? P.matchesPcs(f, e.pcs) : P.matchesMidi(f, e.notes[0].midi); if (ok) frames[idx].hits++; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  };
  const saveBest = () => { const j = results.filter((r) => r != null); if (!st.mic || j.length < 4) return; const acc = Math.round((j.filter((r) => r).length / j.length) * 100); const b = store.get('best', {}); if (!(b[st.ex] >= acc)) { b[st.ex] = acc; store.set('best', b); } const h = store.get('playHistory', []); h.unshift({ ex: st.ex, acc, bpm: st.bpm, date: new Date().toISOString() }); store.set('playHistory', h.slice(0, 100)); };
  const finish = () => { saveBest(); stop(); renderStats(); toast('จบแบบฝึกหัด'); };
  $('#ex').onchange = (e) => { st.ex = e.target.value; st.bpm = P.EX_BY_ID[st.ex].bpm; $('#pbpm').value = st.bpm; st.box = 0; stop(); show(); build(); };
  $('#key').onchange = (e) => { st.key = +e.target.value; stop(); build(); };
  $('#box').onchange = (e) => { st.box = +e.target.value; stop(); build(); };
  $('#pos').onchange = (e) => { st.pos = +e.target.value; stop(); build(); };
  $('#prog').onchange = (e) => { st.prog = e.target.value; stop(); build(); };
  $('#pbpm').onchange = (e) => { st.bpm = Math.max(30, Math.min(240, +e.target.value)); };
  $('#loop').onchange = (e) => (st.loop = e.target.checked);
  $('#demo').onchange = (e) => (st.demo = e.target.checked);
  $('#micBtn').onclick = async () => {
    if (st.mic) { st.mic.stop(); st.mic = null; $('#micBtn').textContent = '🎤 เปิดไมค์ตรวจโน้ต'; renderStats(); return; }
    try { const m = new A.Mic(); await m.start(); st.mic = m; $('#micBtn').textContent = '🎤 ปิดไมค์'; st.demo = false; $('#demo').checked = false; toast('เปิดไมค์แล้ว — ปิดเสียงตัวอย่างให้อัตโนมัติ'); renderStats(); }
    catch (err) { toast('ใช้ไมค์ไม่ได้ (' + (err.name || 'error') + ') — ยังเล่นตามได้โดยไม่ให้คะแนน'); }
  };
  $('#go').onclick = () => (st.running ? stop() : start());
  const unbindIn = bindInputPanel(v, { getMic: () => st.mic, restart: async () => { await $('#micBtn').onclick(); await $('#micBtn').onclick(); } });
  show(); build();
  return () => { stop(); unbindIn(); if (st.mic) st.mic.stop(); };
}

// ---------------- page: quizzes ----------------
function pageQuiz(q) {
  const v = $('#view');
  const st = { type: q.q && P.QUIZZES.some((x) => x.id === q.q) ? q.q : 'fretnote', n: 10, i: 0, score: 0, t0: 0, cur: null, picked: new Set(), answered: false, r: null, timer: 0 };
  v.innerHTML = `<section class="card"><h2>บททดสอบ <small>(Quizzes)</small></h2>
    <div id="quizMenu"><p class="muted">เลือกหัวข้อเพื่อเริ่มจับเวลา · 10 ข้อต่อชุด</p>
    <div class="quiz-types">${P.QUIZZES.map((x,i) => `<button class="qt" data-q="${x.id}"><small class="lesson-number">0${i+1}</small><b>${x.name}</b><span>${x.desc}</span></button>`).join('')}</div>
    </div>
    <div id="quizRun" hidden><div class="quiz-heading"><b id="quizTitle"></b><button id="leaveQuiz" class="btn sm">เปลี่ยนหัวข้อ</button></div>
    <div id="qbox"></div></div></section>
    <section class="card"><h3>ประวัติคะแนน</h3><div id="qhist"></div></section>`;
  const hist = () => { const h = store.get('quizHistory', []); $('#qhist').innerHTML = h.length ? `<div class="tbl"><table class="grid"><tr><th>วันที่</th><th>บททดสอบ</th><th>คะแนน</th><th>เวลา</th></tr>${h.slice(0, 20).map((x) => `<tr><td>${new Date(x.date).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })}</td><td>${P.QUIZZES.find((qq) => qq.id === x.type)?.name}</td><td><b>${x.score}/${x.total}</b></td><td>${x.secs} วิ</td></tr>`).join('')}</table></div>` : '<p class="muted">ยังไม่มีประวัติ</p>'; };
  const begin = () => { st.i = 0; st.score = 0; st.t0 = Date.now(); st.r = T.rng(Date.now() & 0xffffffff); clearInterval(st.timer); st.timer = setInterval(() => { const el = $('#qtime'); if (el) el.textContent = Math.round((Date.now() - st.t0) / 1000) + ' วิ'; }, 500); next(); };
  const next = () => {
    if (st.i >= st.n) return done();
    st.cur = P.genQuestion(st.type, st.r, { flats: S.flats }); st.picked = new Set(); st.answered = false;
    const c = st.cur;
    let body = '';
    if (c.type === 'fretnote') { const marks = new Map([[`${c.s}-${c.f}`, { label: '?', cls: 'target' }]]); body = `<div class="fb-wrap">${fretboardSVG({ tuning: T.STD, marks, maxFret: 12 })}</div>`; }
    if (c.type === 'findnote') body = `<div class="fb-wrap" id="qfb"></div><button class="btn primary" id="qcheck">ตรวจคำตอบ</button>`;
    if (c.type === 'earint' || c.type === 'earchord') body = `<div class="controls"><button class="btn" id="qplay">🔊 ฟังอีกครั้ง</button>${c.type === 'earint' ? '<button class="btn" id="qplayH">🔊 เล่นพร้อมกัน</button>' : ''}</div>`;
    $('#qbox').innerHTML = `<div class="qhead"><span>ข้อ ${st.i + 1}/${st.n}</span><span>คะแนน ${st.score}</span><span id="qtime">0 วิ</span></div><progress aria-label="ข้อปัจจุบัน" value="${st.i+1}" max="${st.n}"></progress><div class="qprompt">${fmtNote(c.prompt)}</div>${body}${c.options ? `<div class="opts">${c.options.map((o) => `<button class="opt" data-o="${esc(o)}">${fmtDeg(fmtNote(o))}</button>`).join('')}</div>` : ''}<div id="qfeed"></div>`;
    if (c.type === 'findnote') drawFind();
    if (c.type === 'earint' || c.type === 'earchord') { const play = () => { if (c.type === 'earint') { const t = A.ac().currentTime + 0.05; A.playMidi(c.midis[0], { when: t, dur: 0.8 }); A.playMidi(c.midis[1], { when: t + 0.8, dur: 1 }); } else A.playChord(c.midis, { strum: 0.04 }); }; $('#qplay').onclick = play; if ($('#qplayH')) $('#qplayH').onclick = () => A.playChord(c.midis, { strum: 0 }); play(); }
    $$('.opt').forEach((b) => (b.onclick = () => answer(b.dataset.o === c.answer, b)));
    if ($('#qcheck')) $('#qcheck').onclick = () => { const want = new Set(c.answer.map((p) => `${p.s}-${p.f}`)); const ok = want.size === st.picked.size && [...want].every((k) => st.picked.has(k)); drawFind(true); answer(ok, null); };
  };
  const drawFind = (reveal = false) => {
    const c = st.cur, marks = new Map();
    const want = new Set(c.answer.map((p) => `${p.s}-${p.f}`));
    st.picked.forEach((k) => marks.set(k, { label: reveal ? (want.has(k) ? '✓' : '✗') : '●', cls: reveal ? (want.has(k) ? 'ok' : 'bad') : 'scale' }));
    if (reveal) want.forEach((k) => { if (!st.picked.has(k)) marks.set(k, { label: fmtNote(T.pcName(c.pc, S.flats)), cls: 'target' }); });
    $('#qfb').innerHTML = fretboardSVG({ tuning: T.STD, marks, maxFret: 12 });
    if (!reveal) $('#qfb').onclick = (e) => { const g = e.target.closest('g.note'); if (!g || st.answered) return; const k = `${g.dataset.s}-${g.dataset.f}`; st.picked.has(k) ? st.picked.delete(k) : st.picked.add(k); A.playMidi(T.midiAt(T.STD, +g.dataset.s, +g.dataset.f), { dur: 0.6 }); drawFind(); };
  };
  const answer = (ok, btn) => {
    if (st.answered) return; st.answered = true; if (ok) st.score++;
    const c = st.cur;
    $$('.opt').forEach((b) => { if (b.dataset.o === c.answer) b.classList.add('right'); else if (b === btn) b.classList.add('wrong'); b.disabled = true; });
    let extra = '';
    if (c.type === 'spelling') extra = `สเกลเต็ม: ${c.full.map(fmtNote).join(' ')}`;
    if (c.type === 'diatonic') extra = `โน้ต: ${c.chord.notes.map((n) => fmtNote(T.noteName(n))).join(' ')}`;
    if (c.type === 'interval') extra = `${c.semis} ครึ่งเสียง`;
    if (c.type === 'findnote') extra = `มีทั้งหมด ${c.answer.length} ตำแหน่ง`;
    if (c.type === 'fretnote') { A.playMidi(T.midiAt(T.STD, c.s, c.f)); }
    $('#qfeed').innerHTML = `<div class="feed ${ok ? 'good' : 'bad'}">${ok ? '✓ ถูกต้อง!' : '✗ ยังไม่ถูก — คำตอบ: <b>' + (Array.isArray(c.answer) ? '' : fmtDeg(fmtNote(c.answer))) + '</b>'} <span class="muted">${extra}</span></div><button class="btn primary" id="qnext">${st.i + 1 >= st.n ? 'ดูผล' : 'ข้อต่อไป →'}</button>`;
    $('#qnext').onclick = () => { st.i++; next(); };
  };
  const done = () => {
    clearInterval(st.timer); const secs = Math.round((Date.now() - st.t0) / 1000);
    const h = store.get('quizHistory', []); h.unshift({ type: st.type, score: st.score, total: st.n, secs, date: new Date().toISOString() }); store.set('quizHistory', h.slice(0, 200));
    $('#qbox').innerHTML = `<div class="result"><div class="big">${st.score}/${st.n}</div><p>ใช้เวลา ${secs} วินาที · ${st.score >= 9 ? 'ยอดเยี่ยม! 🔥' : st.score >= 7 ? 'ดีมาก ฝึกต่ออีกนิด 👍' : 'ลองทบทวนแล้วทำใหม่อีกครั้ง 💪'}</p><button class="btn primary" id="again">ทำอีกครั้ง</button></div>`;
    $('#again').onclick = begin; hist();
  };
  function selType(type) {
    st.type = type;
    $('#quizTitle').textContent = P.QUIZZES.find(x=>x.id===type).name;
    $('#quizMenu').hidden = true;
    $('#quizRun').hidden = false;
    begin();
    v.scrollIntoView({block:'start'});
  }
  $('#leaveQuiz').onclick = () => {
    clearInterval(st.timer);
    $('#quizRun').hidden = true;
    $('#qbox').replaceChildren();
    $('#quizMenu').hidden = false;
    $$('.qt').find(b=>b.dataset.q===st.type).focus();
  };
  $$('.qt').forEach(b=>b.onclick=()=>selType(b.dataset.q));
  hist();
  if(q.q===st.type) selType(st.type);
  return () => clearInterval(st.timer);
}

// ---------------- page: daily homework ----------------
function pageHomework() {
  const v = $('#view');
  const today = P.dateKey();
  const hw = store.get('hw', { level: 'beginner', minutes: 30, checks: {}, done: [] });
  const draw = () => {
    const plan = P.generateHomework(today, hw.level, hw.minutes);
    const checks = hw.checks[today] || {};
    const n = plan.items.filter((it) => checks[it.id]).length;
    const streak = P.computeStreak(hw.done, today);
    const days = [...Array(14).keys()].map((k) => { const d = new Date(); d.setDate(d.getDate() - (13 - k)); const key = P.dateKey(d); const c = hw.checks[key] ? Object.values(hw.checks[key]).filter(Boolean).length : 0; return `<div class="day ${hw.done.includes(key) ? 'full' : c ? 'part' : ''}" title="${key}"><span>${d.getDate()}</span></div>`; }).join('');
    const left = plan.items.filter(it=>!checks[it.id]);
    const minutes = left.reduce((sum,it)=>sum+it.minutes,0);
    v.innerHTML = `<section class="card"><h2>การบ้านวันนี้ <small>${new Date().toLocaleDateString('th-TH',{dateStyle:'long'})}</small></h2>
      <div class="hw-summary">
        <div><b>${n} / ${plan.items.length} แบบฝึก</b><span>${left.length?'เหลือ '+minutes+' นาที':'ครบทุกแบบฝึกแล้ว'}</span><span>ซ้อมต่อเนื่อง ${streak} วัน</span></div>
        <progress aria-label="การบ้านที่เสร็จแล้ว" value="${n}" max="${plan.items.length}"></progress>
        ${left.length?`<a class="btn primary" href="${left[0].link}">${n?'ซ้อมต่อ':'เริ่มซ้อม'} · ${fmtNote(left[0].title)} →</a>`:'<b>เยี่ยมมาก วันนี้ซ้อมครบตามแผนแล้ว</b>'}
      </div>
      <div class="plan-options">
        <div><div class="label">ระดับ</div><div class="roots">${P.LEVELS.map(l=>`<button data-level="${l.id}" class="chip ${l.id===hw.level?'on':''}" aria-pressed="${l.id===hw.level}">${l.name}</button>`).join('')}</div></div>
        <div><div class="label">เวลาซ้อม (นาที)</div><div class="roots">${[20,30,45,60].map(m=>`<button data-minutes="${m}" class="chip ${m===hw.minutes?'on':''}" aria-pressed="${m===hw.minutes}">${m}</button>`).join('')}</div></div>
      </div>
      <p class="muted">ติ๊กเมื่อซ้อมจบแต่ละข้อ ระบบจะบันทึกไว้ในเครื่องนี้</p>
      <div class="hw">${plan.items.map((it) => `<label class="hw-item ${checks[it.id] ? 'done' : ''}"><input type="checkbox" data-id="${it.id}" ${checks[it.id] ? 'checked' : ''}><div><div class="hw-cat">${it.cat} · ${it.minutes} นาที</div><b>${fmtNote(it.title)}</b><div class="muted">${fmtNote(it.detail)}</div><a href="${it.link}" class="hw-go">ไปที่แบบฝึก →</a></div></label>`).join('')}</div>
      <h3>14 วันที่ผ่านมา</h3><div class="days">${days}</div><p class="muted">สีเต็ม = ทำครบ · สีจาง = ทำบางส่วน · ข้อมูลเก็บในเครื่องนี้ (localStorage)</p></section>`;
    $$('.plan-options button').forEach(b=>b.onclick=()=>{
      if (b.dataset.level) hw.level=b.dataset.level;
      else hw.minutes=+b.dataset.minutes;
      store.set('hw',hw);
      draw();
    });
    $$('.hw input[type=checkbox]').forEach((cb) => (cb.onchange = () => {
      hw.checks[today] = hw.checks[today] || {}; hw.checks[today][cb.dataset.id] = cb.checked;
      const all = plan.items.every((it) => hw.checks[today][it.id]);
      hw.done = hw.done.filter((d) => d !== today); if (all) { hw.done.push(today); toast('ทำการบ้านครบแล้ว เก่งมาก! 🔥'); }
      store.set('hw', hw); draw();
    }));
  };
  draw();
}

// ---------------- router ----------------
const ROUTES = {
  '': ['เฟรตบอร์ด & สเกล', pageScales], live: ['โหมด Live', () => pageLive(S)], scales: ['เฟรตบอร์ด & สเกล', pageScales], keys: ['คอร์ดในคีย์', pageKeys], chords: ['คลังคอร์ด', pageChords], theory: ['ทฤษฎีพื้นฐาน', pageTheory],
  practice: ['วิธีซ้อม', pagePractice], techniques: ['เทคนิค', pageTechniques], play: ['ฝึกเล่นตาม', pagePlay], quiz: ['บททดสอบ', pageQuiz], homework: ['การบ้านวันนี้', pageHomework],
};
function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  const q = Object.fromEntries(new URLSearchParams(qs || ''));
  const r = ROUTES[path] || ROUTES[''];
  if (cleanup) { try { cleanup(); } catch {} cleanup = null; }
  if (path !== 'practice' && metro.running) metro.stop();
  const nav = $('#nav');
  $$('#nav a').forEach(a => {
    const active = a.hash === '#/' + (path === 'scales' ? '' : path);
    a.classList.toggle('on', active);
    if (active) {
      a.setAttribute('aria-current', 'page');
      nav.scrollLeft = a.getBoundingClientRect().left - nav.getBoundingClientRect().left + nav.scrollLeft + (a.offsetWidth - nav.clientWidth) / 2;
    } else a.removeAttribute('aria-current');
  });
  $('#view').dataset.page = path || 'scales';
  cleanup = r[1](q) || null;
  const toneHost = $('#scaleSound') || $('#chordSound') || $('#playSound');
  if (toneHost) mountTonePicker(toneHost);
  document.title = `${r[0]} · KITAR`;
  if (!q.t) window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
route();

// These document-level handlers also cover content rendered after navigation.
for (const event of ['contextmenu', 'copy', 'cut', 'dragstart']) {
  document.addEventListener(event, e => e.preventDefault(), true);
}
document.addEventListener('selectstart', e => {
  if (!e.target.closest?.('input, textarea')) e.preventDefault();
}, true);
