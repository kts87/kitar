import { makeRound, grade, summary } from './trainer.js';
import { rootButtons, scaleChoicesHTML, bindScalePicker, renderPositions } from './scalePicker.js';
// ===== โหมด Live: real-time fretboard visualizer =====
import * as T from './theory.js';
import * as P from './practice.js';
import { $, $$, fmtNote, fmtDeg, store, liveFretboardSVG, toast, inlayPanelHTML, bindInlayPanel } from './ui.js';
import * as A from './audio.js';
import { liveRange, resolveOrient } from './layout.js';
import { inputPanelHTML, bindInputPanel } from './inputui.js';


function bindLiveMetro() {
  const metro = new A.Metronome();
  const saved = store.get('liveMetro', {});
  const bpm = $('#lvBpm'), meter = $('#lvMeter'), start = $('#lvMetroStart');
  const mute = $('#lvMute'), pulses = $('#lvPulses');
  const save = () => store.set('liveMetro', { bpm:metro.bpm, beats:metro.beats, muted:metro.muted });
  function tempo(n) {
    metro.bpm = Math.min(300, Math.max(30, Math.round(n || metro.bpm)));
    bpm.value = metro.bpm;
    save();
  }
  function drawMeter() {
    metro.beats = +meter.value;
    pulses.innerHTML = Array.from({length:metro.beats},()=>'<i></i>').join('');
    save();
  }
  function setMute(value) {
    metro.muted = value;
    mute.setAttribute('aria-pressed', String(value));
    mute.textContent = value ? '🔇 เงียบ' : '🔊 เสียง';
    save();
  }
  let lastBeat;
  metro.onBeat = (beat,time) => {
    lastBeat=time;
    Array.from(pulses.children).forEach((el,i)=>el.classList.toggle('active',i===beat));
  };
  function stop() {
    metro.stop();
    metro.onBeat(-1);
    start.textContent = '▶ เมโทรนอม';
    start.setAttribute('aria-pressed','false');
  }
  start.onclick = () => {
    if (metro.running) return stop();
    metro.start();
    start.textContent = '■ หยุดจังหวะ';
    start.setAttribute('aria-pressed','true');
  };
  bpm.onchange = () => tempo(+bpm.value);
  bpm.onkeydown = e => { if(e.key==='Enter') bpm.blur(); };
  $('#lvSlower').onclick = () => tempo(metro.bpm-1);
  $('#lvFaster').onclick = () => tempo(metro.bpm+1);
  mute.onclick = () => setMute(!metro.muted);
  meter.onchange = () => {
    drawMeter();
    metro.count = 0;
  };
  let taps = [];
  $('#lvTap').onclick = () => {
    const now = performance.now();
    if (now - taps.at(-1) > 2100) taps = [];
    taps.push(now);
    taps = taps.slice(-5);
    if (taps.length>1) tempo(60000*(taps.length-1)/(now-taps[0]));
  };
  meter.value = String(saved.beats || 4);
  if (!meter.value) meter.value = '4';
  tempo(saved.bpm);
  drawMeter();
  setMute(!!saved.muted);
  function offset(){
    if(!metro.running || lastBeat==null)return null;
    const elapsed=A.ac().currentTime-lastBeat;
    return Math.min(elapsed,Math.abs(60/metro.bpm-elapsed));
  }
  return {stop,metro,tempo,offset};
}

export function pageLive(S) {
  const L = Object.assign({ root: S.root ?? 9, scale: S.scale ?? 'minpent', tuning: S.tuning ?? 'std', pos: -1, minF: 0, maxF: 24, labels: 'note', gate: 0.005, orient: 'auto', allFlash: true, flats: S.flats }, store.get('live', {}));
  if (!('allFlash' in store.get('live', {})) && L.gate > 0.005) L.gate = 0.005; // migrate older, stricter default gate
  const saveL = () => store.set('live', { root: L.root, scale: L.scale, tuning: L.tuning, pos: L.pos, minF: L.minF, maxF: L.maxF, labels: L.labels, gate: L.gate, orient: L.orient, allFlash: L.allFlash });
  const v = $('#view');
  v.innerHTML = `<section class="card live-page">
    <div class="live-head"><h2>โหมด Live <small>(Live Fretboard Visualizer)</small></h2>
      <div class="controls"><button class="btn primary" id="lvGo">🎤 เริ่มฟัง</button><button class="btn" id="lvFs">⛶ เต็มจอ</button><button class="btn" id="lvReset">รีเซ็ตตัวนับ</button></div></div>
    <div class="live-tools">
      <button class="btn live-scale" data-panel="lvPicker" aria-haspopup="dialog">
        <span id="shapeInfo" aria-live="polite"></span><span>เปลี่ยนคีย์ / สเกล ▾</span>
      </button>
      <button class="btn" data-panel="lvSettings" aria-haspopup="dialog">⚙ ตั้งค่า</button>
    </div>
    <div id="positions" class="pick-grid" role="group" aria-label="ตำแหน่งสเกล"></div>
    <div class="stage" id="stage">
      <div class="live-metro" role="group" aria-label="เมโทรนอม">
        <button class="btn sm" id="lvMetroStart" aria-pressed="false">▶ เมโทรนอม</button>
        <div class="live-tempo">
          <button class="btn sm" id="lvSlower" aria-label="ลด 1 BPM">−</button>
          <label><input id="lvBpm" type="number" inputmode="numeric" min="30" max="300"> BPM</label>
          <button class="btn sm" id="lvFaster" aria-label="เพิ่ม 1 BPM">+</button>
        </div>
        <div class="live-rhythm">
          <button class="btn sm" id="lvTap" title="แตะตามจังหวะเพื่อตั้งความเร็ว">Tap</button>
          <select id="lvMeter" aria-label="อัตราจังหวะ">
            ${[2,3,4,5,6,7,12].map(n=>`<option value="${n}">${n}/${n<6?4:8}</option>`).join('')}
          </select>
          <button class="btn sm" id="lvMute" aria-label="ปิดเสียงเมโทรนอม"></button>
          <span id="lvPulses" aria-hidden="true"></span>
        </div>
      </div>
      <div class="coach">
        <button class="btn sm" id="trainStart">▶ ฝึกสเกล</button>
        <select id="trainDirection" aria-label="ทิศทางการฝึก"><option value="up">ขึ้น</option><option value="down">ลง</option><option value="both">ขึ้น–ลง</option></select>
        <label><input type="checkbox" id="trainAuto"> เพิ่ม 5 BPM เมื่อผ่าน</label>
        <strong id="trainTarget" aria-live="polite"></strong>
        <span id="trainFeedback"></span>
        <progress hidden id="trainProgress" aria-label="โน้ตที่เล่นผ่าน"></progress>
      </div>
      <div class="hud">
        <div class="hud-note"><div class="big" id="hNote">—</div><div class="sub" id="hOct">เล่นโน้ตบนกีต้าร์</div></div>
        <div class="hud-tuner"><svg viewBox="0 0 120 64" class="tuner"><path d="M10 60 A50 50 0 0 1 110 60" class="tarc"/><line x1="60" y1="10" x2="60" y2="18" class="ttick"/><line id="needle" x1="60" y1="60" x2="60" y2="16" class="tneedle"/><circle cx="60" cy="60" r="4" class="thub"/></svg><div class="sub" id="hCents">±0¢</div></div>
        <div class="hud-deg"><div class="deg" id="hDeg">–</div><div class="badge" id="hBadge"></div></div>
        <div class="hud-count"><div><b id="cIn">0</b> ในสเกล</div><div><b id="cOut" class="o">0</b> นอกสเกล</div><div class="sub" id="cPct"></div></div>
        <div class="hud-trail" id="trail"></div>
      </div>
      <div class="edge edge-before" id="edgeB"></div>
      <div class="lfb-wrap" id="lfb"></div>
      <div class="edge edge-after" id="edgeA"></div>
      <div class="lv-foot">
        <span class="sub">สัญญาณเข้า</span><span class="meter big"><i id="lvInputLevel"></i><b id="lvGateMark"></b></span>
        <label>ความไว (Noise gate) <input type="range" id="lvGate" min="0" max="100" value="${gateToSlider(L.gate)}"></label>
        <span class="sub" id="lvKey"></span>
        <span class="fs-only"><button class="btn sm" data-panel="lvPicker" aria-haspopup="dialog">คีย์ / สเกล</button><button class="btn sm" id="lvGo2">🎤</button> <button class="btn sm" id="lvFs2">✕ ออกเต็มจอ</button></span>
      </div>
      <div class="rotate-hint">หมุนจอเป็นแนวนอนเพื่อดูคอกีต้าร์เต็ม ๆ ↻</div>
      <dialog class="live-sheet" id="lvPicker" aria-labelledby="lvPickerTitle">
        <header><b id="lvPickerTitle">คีย์และสเกล</b><button class="btn primary sm" autofocus>เสร็จ</button></header>
        <div class="sheet-content">
          <div class="label">คีย์</div>
          ${rootButtons(L.root, 'root')}
          ${scaleChoicesHTML}
        </div>
      </dialog>
      <dialog class="live-sheet" id="lvSettings" aria-labelledby="lvSettingsTitle">
        <header><b id="lvSettingsTitle">ตั้งค่า Live</b><button class="btn primary sm" autofocus>เสร็จ</button></header>
        <div class="sheet-content">
    <div class="controls live-ctl">
      <label>จูนสาย <select id="lvTun">${T.TUNINGS.map((t) => `<option value="${t.id}" ${t.id === L.tuning ? 'selected' : ''}>${t.name}</option>`).join('')}</select></label>
      <label>เฟร็ต <select id="lvMin">${[...Array(25).keys()].map((f) => `<option ${f === L.minF ? 'selected' : ''}>${f}</option>`).join('')}</select> – <select id="lvMax">${[...Array(25).keys()].map((f) => `<option ${f === L.maxF ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
      <label>การวางจอ <select id="lvOri"><option value="auto">อัตโนมัติ</option><option value="landscape">แนวนอน</option><option value="portrait">แนวตั้ง</option></select></label>
      <label class="chk"><input type="checkbox" id="lvAll"> กระพริบทุกตำแหน่งทั้งคอ</label>
      <label>ป้ายบนจุด <select id="lvLab"><option value="note">ชื่อโน้ต</option><option value="degree">ขั้น (Degree)</option><option value="none">ไม่แสดง</option></select></label>
    </div>
    ${inputPanelHTML()}
    ${inlayPanelHTML()}
        </div>
      </dialog>
    </div>
    <details class="live-help"><summary>วิธีใช้ Live</summary>
      <p>เลือกตำแหน่งแล้วกดฝึกสเกล ถ้าเลือกทั้งคอไว้จะเริ่มที่ตำแหน่งแรก เล่นตามจุดสีเขียวทีละโน้ต ระบบรอจนเสียงและอ็อกเทฟตรงกัน ไมค์แยกสายที่ให้ระดับเสียงเดียวกันไม่ได้</p>
      <p>เปิดเมโทรนอมก่อนเริ่มเพื่อวัดจังหวะ ใช้หูฟังหรือโหมดเงียบเพื่อลดเสียงรบกวน หากเปิดเพิ่ม BPM ให้เล่นถูกอย่างน้อย 90% และตรงจังหวะอย่างน้อย 80% ตลอดรอบ ระบบนับว่าตรงเมื่อจับเสียงได้ภายใน 90 มิลลิวินาทีจากคลิก ความหน่วงของไมค์อาจมีผลต่อคะแนน</p>
      <p>กด ▶ เมโทรนอม เพื่อเริ่มนับจังหวะ ตั้งความเร็ว 30–300 BPM หรือแตะ Tap ตามจังหวะอย่างน้อยสองครั้ง ไฟสีส้มคือจังหวะแรกของห้อง ใน 6/8, 7/8 และ 12/8 หนึ่งคลิกเท่ากับโน้ตเขบ็ตหนึ่งชั้น ถ้าไมค์รับเสียงคลิก ให้ใช้หูฟังหรือปิดเสียงเมโทรนอมแล้วดูไฟแทน</p>
    <p class="muted">วางแท็บเล็ต/มือถือใกล้แอมป์หรือต่อออดิโออินเทอร์เฟซ กด "เริ่มฟัง" แล้วเล่นทีละโน้ต จุดที่เป็นระดับเสียงเดียวกันเป๊ะ (ออกเทฟเดียวกัน) จะสว่างขึ้นทุกตำแหน่ง — เพราะเสียงเดียวกันเล่นได้หลายสาย แอปจึงบอกไม่ได้ว่าคุณเล่นสายไหน ถ้าเลือกบ็อกซ์ จุดในบ็อกซ์จะสว่างเด่นกว่า · สีฟ้า = ในสเกล, สีส้ม = ราก, สีแดง = นอกสเกล · ตรวจจับได้ทีละโน้ต (โมโนโฟนิก) ถ้าดีดคอร์ดจะได้แค่โน้ตเดียวที่เด่นสุด · ปรับ "ความไว" ให้แถบสัญญาณตอนเงียบอยู่ต่ำกว่าขีดขาว</p>
    </details>
  </section>`;

  let dots = new Map(), boxSet = null, pcsDeg = null, curOrient = null, drawn = { minF: 0, maxF: 24 }, plan = [];
  const orientNow = () => resolveOrient(L.orient, window.innerWidth, window.innerHeight);
  const tuning = () => T.TUNING_BY_ID[L.tuning].midi;
  const draw = () => {
    if (L.minF > L.maxF) [L.minF, L.maxF] = [L.maxF, L.minF];
    const tu = tuning();
    const root = T.bestRoot(L.root, L.scale, L.flats);
    const notes = T.spellScale(root, L.scale, L.flats);
    const sc = T.SCALE_BY_ID[L.scale];
    const pcs = notes.map(T.notePc);
    const positions = T.scalePositions(tu, L.root, L.scale);
    renderPositions(L, root, sc, positions);
    const key=[L.root,L.scale,L.pos,L.tuning,L.minF,L.maxF].join('/');
    if(key!==shapeKey)finishTraining();
    shapeKey=key;
    shape=positions[L.pos]?.notes || [];
    boxSet = L.pos >= 0 ? new Set(positions[L.pos].notes.map((n) => `${n.s}-${n.f}`)) : null;
    pcsDeg = { root, notes, pcs };
    const label = (s, f) => {
      const p = T.pcAt(tu, s, f), i = pcs.indexOf(p);
      if (L.labels === 'none') return '';
      if (i >= 0) return L.labels === 'degree' ? sc.formula[i] : T.noteName(notes[i]);
      return L.labels === 'degree' ? P.classifyNote(tu[6 - s] + f, L.root, L.scale).degree : T.pcName(p, L.flats);
    };
    curOrient = orientNow();
    let rng = liveRange({ minF: L.minF, maxF: L.maxF, orient: curOrient, boxNotes: L.pos >= 0 ? positions[L.pos].notes : null });
    // all-flash: draw the whole neck unless portrait is zoomed to a box (then edge indicators show hidden flashes)
    if (L.allFlash && !(curOrient === 'portrait' && L.pos >= 0)) rng = { minF: 0, maxF: T.MAX_FRET };
    drawn = rng;
    $('#stage').classList.toggle('portrait', curOrient === 'portrait');
    $('#stage').classList.toggle('landscape', curOrient !== 'portrait');
    $('#lfb').innerHTML = liveFretboardSVG({ tuning: tu, minF: rng.minF, maxF: rng.maxF, labels: label, orient: curOrient, rangeMin: L.minF, rangeMax: L.maxF });
    fit();
    dots = new Map();
    $$('#lfb g.ld').forEach((g) => {
      const s = +g.dataset.s, f = +g.dataset.f, i = pcs.indexOf(T.pcAt(tu, s, f));
      dots.set(`${s}-${f}`, g);
      if (i >= 0) g.classList.add(i === 0 ? 'rt' : 'sc');
      if (boxSet) g.classList.add(boxSet.has(`${s}-${f}`) ? 'inbox' : 'outbox');
      if (f < L.minF || f > L.maxF) g.classList.add('oor');
    });
    $('#lvPickerTitle').textContent = T.noteName(root) + ' ' + sc.en;
    $('#lvKey').innerHTML = `${fmtNote(T.noteName(root))} ${sc.name} · ${notes.map((n) => fmtNote(T.noteName(n))).join(' ')}`;
    $('#lvLab').value = L.labels; $('#lvOri').value = L.orient; $('#lvAll').checked = L.allFlash;
    if(round)showTarget();
    saveL();
  };
  const bind = (id, fn) => ($(id).onchange = (e) => { fn(e.target.value); draw(); });
  $$('.live-sheet').forEach(sheet => {
    sheet.querySelector('header button').onclick = () => sheet.close();
    sheet.onclick = e => {
      if (e.target !== sheet) return;
      const r = sheet.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) sheet.close();
    };
  });
  $$('[data-panel]').forEach(button => {
    button.onclick = () => {
      const sheet = document.getElementById(button.dataset.panel);
      if (sheet.id === 'lvPicker') {
        const group = T.SCALE_BY_ID[L.scale].group;
        $$('#families button').find(b => b.title === group)?.click();
      }
      sheet.showModal();
      sheet.querySelector('.sheet-content').scrollTop = 0;
    };
  });
  bindScalePicker(L, draw);
  const keys = $$('[data-root]');
  keys.forEach(button => {
    button.setAttribute('aria-pressed', String(+button.dataset.root === L.root));
    button.onclick = () => {
      L.root = +button.dataset.root;
      keys.forEach(key => {
        key.classList.toggle('on', key === button);
        key.setAttribute('aria-pressed', String(key === button));
      });
      draw();
    };
  });
  bind('#lvTun', (x) => (L.tuning = x));
  bind('#lvMin', (x) => (L.minF = +x)); bind('#lvMax', (x) => (L.maxF = +x)); bind('#lvLab', (x) => (L.labels = x)); bind('#lvOri', (x) => (L.orient = x));
  $('#lvAll').onchange = (e) => { L.allFlash = e.target.checked; draw(); };
  // portrait: fit the neck to the available height when possible, otherwise scroll vertically
  function fit() {
    const svg = $('#lfb svg'), wrap = $('#lfb'); if (!svg) return;
    svg.style.width = ''; wrap.style.maxHeight = '';
    if (curOrient !== 'portrait') return;
    const W = +svg.getAttribute('width'), H = +svg.getAttribute('height');
    const foot = ($('.lv-foot')?.offsetHeight || 0) + 24;
    const avail = Math.max(260, window.innerHeight - wrap.getBoundingClientRect().top - foot);
    const full = !!(document.fullscreenElement || document.webkitFullscreenElement);
    const availH = full ? Math.max(260, window.innerHeight - wrap.getBoundingClientRect().top - foot) : Math.max(avail, Math.min(window.innerHeight * 0.8, 900));
    const span = +svg.getAttribute('data-span') || 25;
    let w = Math.min(wrap.clientWidth || W, span > 8 ? 520 : 640);
    if (w * H / W > availH && availH * W / H >= 300) w = availH * W / H;
    svg.style.width = Math.round(w) + 'px';
    wrap.style.maxHeight = Math.round(availH) + 'px';
  }
  const onResize = () => { if (orientNow() !== curOrient) draw(); else fit(); };
  window.addEventListener('resize', onResize);
  document.addEventListener('fullscreenchange', onResize);
  $('#lvGate').oninput = (e) => { L.gate = sliderToGate(+e.target.value); gateMark(); saveL(); };
  const gateMark = () => ($('#lvGateMark').style.left = Math.min(100, levelPct(L.gate)) + '%');

  // ---- detection loop ----
  let mic = null, raf = 0, lit = [], wake = null;
  const tracker = new P.NoteTracker({ need: 2, release: 5 });
  const cnt = { in: 0, out: 0 }; const trail = [];
  const clearLit = () => { lit.forEach((g) => g.classList.remove('hit', 'hit2', 'out', 'out2')); lit = []; plan = []; updateEdges(); };
  const light = (midi) => {
    clearLit();
    const tu = tuning(), c = P.classifyNote(midi, L.root, L.scale);
    plan = P.flashPlan(tu, midi, { all: L.allFlash, minF: L.minF, maxF: L.maxF, box: boxSet, drawMin: drawn.minF, drawMax: drawn.maxF });
    plan.cls = c.inScale ? (c.isRoot ? 'rt' : 'in') : 'out';
    for (const p of plan) {
      const g = dots.get(`${p.s}-${p.f}`); if (!g) continue;
      const cls = c.inScale ? (p.primary ? 'hit' : 'hit2') : p.primary ? 'out' : 'out2';
      g.classList.add(cls); lit.push(g);
      g.querySelector('.halo').animate([{ transform: 'scale(.6)', opacity: 1 }, { transform: 'scale(1.6)', opacity: 0 }], { duration: 650, easing: 'ease-out' });
    }
    const pos = plan;
    if (curOrient === 'portrait' && lit.length) {
      // keep the view if any lit dot is already visible; otherwise scroll to the lit dot nearest the current view
      const wrap = $('#lfb'), wr = wrap.getBoundingClientRect();
      if (wrap.scrollHeight > wrap.clientHeight) {
        const prim = lit.filter((x) => x.classList.contains('hit') || x.classList.contains('out'));
        const cand = prim.length ? prim : lit;
        const vis = cand.some((g) => { const r = g.getBoundingClientRect(); return r.top >= wr.top && r.bottom <= wr.bottom; });
        if (!vis) { const mid = wr.top + wr.height / 2; const g = cand.reduce((a, b) => (Math.abs(b.getBoundingClientRect().top - mid) < Math.abs(a.getBoundingClientRect().top - mid) ? b : a)); wrap.scrollTo({ top: wrap.scrollTop + g.getBoundingClientRect().top - wr.top - wr.height / 3, behavior: 'smooth' }); }
      }
    }
    updateEdges(); setTimeout(updateEdges, 450);
    return { c, pos };
  };
  // edge indicators for flashing positions that are not drawn (box zoom) or scrolled out of view
  function updateEdges() {
    const eb = $('#edgeB'), ea = $('#edgeA'); if (!eb) return;
    const before = [], after = [];
    const wrap = $('#lfb'), wr = wrap.getBoundingClientRect(), port = curOrient === 'portrait';
    for (const p of plan) {
      if (!p.drawn) { (p.side === 'before' ? before : after).push(p); continue; }
      const g = dots.get(`${p.s}-${p.f}`); if (!g || !port) continue;
      const r = g.getBoundingClientRect();
      if (r.bottom < wr.top + 4) before.push(p); else if (r.top > wr.bottom - 4) after.push(p);
    }
    const txt = (arr, dir) => arr.length ? `<span class="edge-pill ${plan.cls}">${dir} ${arr.map((p) => `สาย ${p.s} เฟร็ต ${p.f}`).join(' · ')}</span>` : '';
    eb.innerHTML = txt(before, port ? '▲' : '◀'); ea.innerHTML = txt(after, port ? '▼' : '▶');
  }
  $('#lfb').addEventListener('scroll', () => requestAnimationFrame(updateEdges), { passive: true });
  const onNote = (midi) => {
    const { c, pos } = light(midi);
    scoreNote(midi);
    c.inScale ? cnt.in++ : cnt.out++;
    trail.unshift({ midi, inScale: c.inScale, deg: c.degree }); trail.length = Math.min(trail.length, 10);
    $('#hNote').textContent = fmtNote(noteLabel(midi));
    $('#hOct').textContent = `${fmtNote(noteLabel(midi))}${Math.floor(midi / 12) - 1} · ${T.midiToFreq(midi).toFixed(1)} Hz · ${pos.length ? pos.length + ' ตำแหน่ง' : P.positionsOfMidi(tuning(), midi).length ? 'นอกช่วงเฟร็ตที่เลือก' : 'นอกช่วงคอกีตาร์'}`;
    $('#stage').classList.toggle('offneck', !P.positionsOfMidi(tuning(), midi).length);
    $('#hDeg').textContent = fmtDeg(c.degree);
    $('#hBadge').textContent = c.inScale ? (c.isRoot ? 'ราก (Root)' : 'ในสเกล') : 'นอกสเกล';
    $('#hBadge').className = 'badge ' + (c.inScale ? (c.isRoot ? 'rt' : 'in') : 'out');
    $('#stage').classList.toggle('flash-out', !c.inScale);
    $('#cIn').textContent = cnt.in; $('#cOut').textContent = cnt.out;
    $('#cPct').textContent = cnt.in + cnt.out ? `แม่นสเกล ${Math.round((cnt.in / (cnt.in + cnt.out)) * 100)}%` : '';
    $('#trail').innerHTML = trail.map((t, i) => `<span class="tr ${t.inScale ? '' : 'o'}" style="opacity:${1 - i * 0.08}">${fmtNote(noteLabel(t.midi))}<i>${fmtDeg(t.deg)}</i></span>`).join('');
  };
  const noteLabel = (midi) => {
    const i = pcsDeg.pcs.indexOf(T.mod(midi, 12));
    if (i >= 0) return T.noteName(pcsDeg.notes[i]);
    // out-of-scale: spell by its degree relative to the root (e.g. b5 over A = Eb)
    return T.noteName(T.transpose(pcsDeg.root, P.classifyNote(midi, L.root, L.scale).degree));
  };
  const loop = () => {
    const f = mic.read(L.gate);
    const lvl = levelPct(mic.level);
    $('#lvInputLevel').style.width = Math.min(100, lvl) + '%';
    $('#lvInputLevel').classList.toggle('open', mic.level >= L.gate);
    const { onset, current } = tracker.push(f, mic.level);
    if (onset != null) onNote(onset);
    if (current == null && lit.length) { clearLit(); $('#stage').classList.remove('flash-out'); }
    if (current != null && f > 0) {
      const cents = Math.max(-50, Math.min(50, Math.round((T.freqToMidiFloat(f) - current) * 100)));
      $('#needle').setAttribute('transform', `rotate(${cents * 1.6} 60 60)`);
      $('#needle').classList.toggle('good', Math.abs(cents) <= 10);
      $('#hCents').textContent = `${cents > 0 ? '+' : cents < 0 ? '−' : '±'}${Math.abs(cents)}¢`;
    }
    raf = requestAnimationFrame(loop);
  };
  const keepAwake = async () => { try { if ('wakeLock' in navigator && document.visibilityState === 'visible') wake = await navigator.wakeLock.request('screen'); } catch {} };
  const clock = bindLiveMetro();
  const train = $('#trainStart'), direction = $('#trainDirection');
  let round=null, shape=[], shapeKey='', targetDot;
  function finishTraining(message=''){
    targetDot?.classList.remove('goal');
    targetDot=null;
    round=null;
    train.textContent='▶ ฝึกสเกล';
    direction.disabled=false;
    $('#trainTarget').textContent=message;
    $('#trainProgress').hidden=true;
    $('#trainFeedback').textContent='';
  }
  function showTarget(){
    targetDot?.classList.remove('goal');
    const n=round.targets[round.index];
    const progress=$('#trainProgress');
    progress.hidden=false;
    progress.max=round.targets.length;
    progress.value=round.index;
    $('#trainTarget').textContent=`${round.index+1}/${round.targets.length} · ${T.pcName(n.midi%12,L.flats)}${Math.floor(n.midi/12)-1} · สาย ${n.s} เฟรต ${n.f}`;
    targetDot=dots.get(`${n.s}-${n.f}`);
    targetDot.classList.add('goal');
    const wrap=$('#lfb'), r=targetDot.getBoundingClientRect(), w=wrap.getBoundingClientRect();
    if(r.top<w.top||r.bottom>w.bottom) wrap.scrollTop+=(r.top+r.bottom-w.top-w.bottom)/2;
  }
  function scoreNote(midi){
    if(!round)return;
    const result=grade(round,midi,clock.offset());
    const status=$('#trainFeedback');
    status.dataset.result=result;
    status.textContent=result==='miss'?'ลองอีกครั้ง':result==='offbeat'?'โน้ตถูก · จังหวะคลาด':'✓ ถูกต้อง';
    if(round.index<round.targets.length){showTarget();return;}
    const {accuracy,rhythm,advance}=summary(round);
    const increase=advance && $('#trainAuto').checked && clock.metro.bpm<300;
    if(increase)clock.tempo(clock.metro.bpm+5);
    const msg=`จบรอบ · แม่น ${accuracy}% · ผิด ${round.misses} ครั้ง`+
      (rhythm==null?'':` · ตรงจังหวะ ${rhythm}%`)+(increase?` · เพิ่มเป็น ${clock.metro.bpm} BPM`:'');
    finishTraining(msg);
  }
  train.onclick=async()=>{
    if(round){finishTraining();return;}
    if(L.pos<0){L.pos=0;draw();}
    if(!shape.length || shape.some(n=>!dots.has(`${n.s}-${n.f}`) || n.f<L.minF || n.f>L.maxF)){
      $('#trainTarget').textContent='เลือกช่วงเฟรตให้ครอบคลุมตำแหน่งนี้ในตั้งค่า';
      return;
    }
    const requestedShape = shapeKey;
    if(!mic){
      train.disabled=true;
      await $('#lvGo').onclick();
      train.disabled=false;
    }
    if(!mic || !train.isConnected || shapeKey!==requestedShape)return;
    round=makeRound(shape,direction.value);
    train.textContent='■ จบการฝึก';
    direction.disabled=true;
    showTarget();
  };

  const onVis = () => { if (mic && document.visibilityState === 'visible') keepAwake(); };
  document.addEventListener('visibilitychange', onVis);
  const stop = () => { finishTraining(); cancelAnimationFrame(raf); if (mic) mic.stop(); mic = null; clearLit(); if (wake) { wake.release().catch(() => {}); wake = null; } $('#lvGo').textContent = '🎤 เริ่มฟัง'; $('#lvGo').classList.add('primary'); $('#lvGo2').textContent = '🎤 เริ่มฟัง'; };
  $('#lvGo').onclick = async () => {
    if (mic) return stop();
    const startButton=$('#lvGo');
    if(startButton.disabled)return;
    startButton.disabled=true;
    const input=new A.Mic();
    try { await input.start(); } catch (err) { startButton.disabled=false; input.stop(); toast('ใช้ไมค์ไม่ได้ (' + (err.name || 'error') + ') — กรุณาอนุญาตไมโครโฟนในเบราว์เซอร์'); return; }
    startButton.disabled=false;
    if(!startButton.isConnected){input.stop();return;}
    mic=input;
    if (mic.fellBack) toast('ไม่พบอุปกรณ์อินพุตที่เลือกไว้ — ใช้อุปกรณ์เริ่มต้นแทน');
    $('#lvGo').textContent = '■ หยุดฟัง'; $('#lvGo').classList.remove('primary'); $('#lvGo2').textContent = '■ หยุด'; keepAwake(); loop();
    if (curOrient === 'portrait' && window.innerWidth < 700 && !document.fullscreenElement) $('#stage').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  $('#lvFs').onclick = async () => {
    const st = $('#stage');
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) { await (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
      const req = st.requestFullscreen || st.webkitRequestFullscreen;
      if (!req) throw new Error('no fullscreen');
      await req.call(st);
      if (L.orient === 'landscape') { try { await screen.orientation.lock('landscape'); } catch {} }
      setTimeout(onResize, 150);
    } catch { toast('เบราว์เซอร์นี้ไม่รองรับโหมดเต็มจอ (บน iPhone ให้ใช้ "เพิ่มไปยังหน้าจอโฮม")'); }
  };
  $('#lvGo2').onclick = () => $('#lvGo').click();
  $('#lvFs2').onclick = () => $('#lvFs').click();
  $('#lvReset').onclick = () => { cnt.in = cnt.out = 0; trail.length = 0; $('#cIn').textContent = 0; $('#cOut').textContent = 0; $('#cPct').textContent = ''; $('#trail').innerHTML = ''; };
  bindInlayPanel(v, () => draw());
  const unbindIn = bindInputPanel(v, { getMic: () => mic, restart: async () => { stop(); await $('#lvGo').onclick(); } });
  draw(); gateMark();
  window.__liveTest = { onNote, light, L, draw }; // used by automated headless checks
  return () => { clock.stop(); stop(); unbindIn(); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('resize', onResize); document.removeEventListener('fullscreenchange', onResize); delete window.__liveTest; };
}
// gate slider is logarithmic: 0 → 0.001 RMS, 100 → 0.1 RMS
function sliderToGate(x) { return 0.001 * Math.pow(100, x / 100); }
function gateToSlider(g) { return Math.round((Math.log(g / 0.001) / Math.log(100)) * 100); }
function levelPct(rms) { return rms <= 0.001 ? 0 : Math.max(0, (Math.log(rms / 0.001) / Math.log(300)) * 100); }
