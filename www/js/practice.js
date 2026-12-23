// ===== Exercises, quiz generators, homework, pitch detection (pure; testable in node) =====
import * as T from './theory.js';
import { TECHNIQUES } from './content.js';
const { mod } = T;

// ---------------- pitch detection (YIN) ----------------
export function rms(buf) { let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i]; return Math.sqrt(s / buf.length); }
export function detectPitch(buf, sr, { minF = 60, maxF = 1500, threshold = 0.12, minRms = 0.01 } = {}) {
  if (rms(buf) < minRms) return -1;
  const maxTau = Math.min(Math.floor(sr / minF), Math.floor(buf.length / 2));
  const minTau = Math.max(2, Math.floor(sr / maxF));
  const W = buf.length - maxTau;
  const d = new Float32Array(maxTau + 1);
  for (let tau = 1; tau <= maxTau; tau++) {
    let s = 0;
    for (let i = 0; i < W; i++) { const x = buf[i] - buf[i + tau]; s += x * x; }
    d[tau] = s;
  }
  const c = new Float32Array(maxTau + 1); c[0] = 1; let run = 0;
  for (let tau = 1; tau <= maxTau; tau++) { run += d[tau]; c[tau] = run ? (d[tau] * tau) / run : 1; }
  let tau = -1;
  for (let t = minTau; t <= maxTau; t++) {
    if (c[t] < threshold) { while (t + 1 <= maxTau && c[t + 1] < c[t]) t++; tau = t; break; }
  }
  if (tau < 0) return -1;
  // parabolic interpolation
  let better = tau;
  if (tau > 1 && tau < maxTau) { const a = c[tau - 1], b = c[tau], g = c[tau + 1]; const den = a + g - 2 * b; if (den) better = tau + (a - g) / (2 * den); }
  return sr / better;
}
// Karplus-Strong plucked string. Loop delay = n - 0.5 samples -> raw pitch sr/(n-0.5);
// `rate` is the playbackRate that makes the output exactly f (equal temperament, A4 = 440 Hz).
export function ksRender(f, sr, len, seed = 1) {
  const n = Math.max(3, Math.round(sr / f + 0.5));
  const rand = T.rng(seed);
  const ring = new Float32Array(n);
  for (let i = 0; i < n; i++) ring[i] = rand() * 2 - 1;
  for (let i = 1; i < n; i++) ring[i] = 0.6 * ring[i] + 0.4 * ring[i - 1];
  const rho = Math.pow(0.001, 1 / (f * 3));
  const data = new Float32Array(len);
  let idx = 0, m = 0;
  for (let i = 0; i < len; i++) {
    const out = ring[idx];
    ring[idx] = rho * 0.5 * (out + ring[(idx + 1) % n]);
    data[i] = out; if (Math.abs(out) > m) m = Math.abs(out);
    idx = (idx + 1) % n;
  }
  for (let i = 0; i < len; i++) data[i] /= m || 1;
  return { data, rate: (f * (n - 0.5)) / sr, rawFreq: sr / (n - 0.5) };
}
// does a detected frequency match the expected midi note? (pitch-class match within tolerance, octave errors tolerated)
export function matchesMidi(freq, midi, cents = 45) {
  if (!(freq > 0)) return false;
  const mf = T.freqToMidiFloat(freq);
  const diff = mf - midi;
  const d = diff - 12 * Math.round(diff / 12);
  return Math.abs(d) * 100 <= cents;
}
export function matchesPcs(freq, pcs, cents = 45) {
  if (!(freq > 0)) return false;
  const mf = T.freqToMidiFloat(freq);
  return pcs.some((p) => { const d = mf - p; const e = d - 12 * Math.round(d / 12); return Math.abs(e) * 100 <= cents; });
}

// ---------------- play-along exercises ----------------
const evNote = (tuning, s, f, beats, extra = {}) => ({ notes: [{ s, f, midi: T.midiAt(tuning, s, f) + (extra.bend || 0) }], beats, ...extra });
const upDown = (arr) => arr.concat(arr.slice(0, -1).reverse());

export const EXERCISES = [
  { id: 'pent', name: 'เพนทาโทนิกไมเนอร์ (เลือกบ็อกซ์)', cat: 'สเกล', opts: ['key', 'box5'], bpm: 70 },
  { id: 'major3', name: 'สเกลเมเจอร์ 3 โน้ตต่อสาย (3NPS)', cat: 'สเกล', opts: ['key', 'box7'], bpm: 60 },
  { id: 'chromatic', name: 'โครมาติก 1-2-3-4', cat: 'วอร์มอัพ', opts: ['pos'], bpm: 70 },
  { id: 'spider', name: 'สไปเดอร์ข้ามสาย (1-3 / 2-4)', cat: 'วอร์มอัพ', opts: ['pos'], bpm: 60 },
  { id: 'chords', name: 'เปลี่ยนคอร์ดตามทางคอร์ด', cat: 'คอร์ด', opts: ['key', 'prog'], bpm: 70 },
  { id: 'hammer', name: 'แฮมเมอร์ออน/พูลออฟ บนเพนทาโทนิก', cat: 'เทคนิค', opts: ['key'], bpm: 60 },
  { id: 'bend', name: 'เบนด์ให้ตรงเสียง (Full/Half bend)', cat: 'เทคนิค', opts: ['key'], bpm: 60 },
  { id: 'altpick', name: 'ดีดสลับบนสายเดียว + เปลี่ยนสาย', cat: 'เทคนิค', opts: ['key'], bpm: 70 },
];
export const EX_BY_ID = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));

export function buildExercise(id, { keyPc = 9, box = 0, pos = 1, prog = 'I-V-vi-IV', tuning = T.STD } = {}) {
  const tag = (n) => ({ s: n.s, f: n.f });
  if (id === 'pent' || id === 'major3' || id === 'hammer' || id === 'altpick') {
    const scale = id === 'major3' ? 'ionian' : 'minpent';
    const pats = T.scalePositions(tuning, keyPc, scale);
    const pat = pats[id === 'pent' || id === 'major3' ? box % pats.length : 0].notes;
    if (id === 'hammer') {
      const ev = [];
      for (let s = 6; s >= 1; s--) { const [a, b] = pat.filter((n) => n.s === s); ev.push(evNote(tuning, s, a.f, 0.5), evNote(tuning, s, b.f, 0.5, { tech: 'h' })); }
      for (let s = 1; s <= 6; s++) { const [a, b] = pat.filter((n) => n.s === s); ev.push(evNote(tuning, s, b.f, 0.5), evNote(tuning, s, a.f, 0.5, { tech: 'p' })); }
      return { events: ev, beatsPerBar: 4 };
    }
    if (id === 'altpick') {
      const ev = [];
      for (const s of [6, 5, 4]) { const ns = pat.filter((n) => n.s === s); const seq = [ns[0], ns[1], ns[0], ns[1]]; for (const n of seq) ev.push(evNote(tuning, s, n.f, 0.5)); }
      return { events: upDown(ev), beatsPerBar: 4 };
    }
    return { events: upDown(pat.map((n) => evNote(tuning, n.s, n.f, 0.5, { deg: n.deg }))), beatsPerBar: 4 };
  }
  if (id === 'chromatic') {
    const ev = [];
    for (let s = 6; s >= 1; s--) for (let k = 0; k < 4; k++) ev.push(evNote(tuning, s, pos + k, 0.5, { finger: k + 1 }));
    for (let s = 1; s <= 6; s++) for (let k = 3; k >= 0; k--) ev.push(evNote(tuning, s, pos + k, 0.5, { finger: k + 1 }));
    return { events: ev, beatsPerBar: 4 };
  }
  if (id === 'spider') {
    const ev = [];
    for (let s = 6; s >= 2; s--) { ev.push(evNote(tuning, s, pos, 0.5), evNote(tuning, s - 1, pos + 2, 0.5), evNote(tuning, s, pos + 1, 0.5), evNote(tuning, s - 1, pos + 3, 0.5)); }
    for (let s = 1; s <= 5; s++) { ev.push(evNote(tuning, s, pos + 3, 0.5), evNote(tuning, s + 1, pos + 1, 0.5), evNote(tuning, s, pos + 2, 0.5), evNote(tuning, s + 1, pos, 0.5)); }
    return { events: ev, beatsPerBar: 4 };
  }
  if (id === 'chords') {
    const pr = T.PROGRESSIONS.find((p) => p.id === prog) || T.PROGRESSIONS[1];
    const keyRoot = T.bestRoot(keyPc, pr.mode === 'minor' ? 'aeolian' : 'ionian');
    const chords = T.realizeProgression(pr, keyRoot);
    const ev = chords.map((c) => {
      const rp = T.notePc(c.root);
      const v = T.voicingsFor(rp, c.quality)[0];
      return { notes: v.frets.map((f, i) => (f == null ? null : { s: 6 - i, f, midi: T.STD[i] + f })).filter(Boolean), beats: 4, chord: c.symbol, pcs: T.chordPcs(rp, c.quality), frets: v.frets };
    });
    return { events: ev.concat(ev), beatsPerBar: 4 };
  }
  if (id === 'bend') {
    const pat = T.scalePositions(tuning, keyPc, 'minpent')[0].notes;
    // 4th degree on G string -> full bend to 5; b7 on B string -> full bend to root; b3 on B? use b3 half... (b3 -> 3 = half bend, blues curl)
    const g = pat.filter((n) => n.s === 3), b = pat.filter((n) => n.s === 2);
    const g4 = g.find((n) => n.deg === '4') || g[1];
    const bb7 = b.find((n) => n.deg === 'b7') || b[1];
    const bb3 = pat.find((n) => n.s === 1 && n.deg === 'b3') || b[0];
    const ev = [];
    const ref = (n, semis, beats) => ({ notes: [{ s: n.s, f: n.f + semis, midi: T.midiAt(tuning, n.s, n.f + semis) }], beats, label: 'โน้ตเป้าหมาย (กดปกติ)' });
    const bend = (n, semis, beats) => ({ notes: [{ s: n.s, f: n.f, midi: T.midiAt(tuning, n.s, n.f) + semis }], beats, tech: semis === 2 ? 'full' : 'half', bend: semis, label: semis === 2 ? 'Full bend (+1 เสียง)' : 'Half bend (+½ เสียง)' });
    for (const [n, st] of [[g4, 2], [bb7, 2], [bb3, 1]]) ev.push(ref(n, st, 2), bend(n, st, 2), ref(n, st, 2), bend(n, st, 2));
    return { events: ev, beatsPerBar: 4 };
  }
  throw new Error('unknown exercise ' + id);
}

// ---------------- quizzes ----------------
export const QUIZZES = [
  { id: 'fretnote', name: 'ทายชื่อโน้ตบนเฟร็ต', desc: 'ดูตำแหน่งบนคอกีต้าร์ แล้วเลือกชื่อโน้ต' },
  { id: 'findnote', name: 'หาโน้ตให้ครบทุกตำแหน่ง', desc: 'แตะทุกตำแหน่งของโน้ตที่กำหนด (เฟร็ต 0–12)' },
  { id: 'interval', name: 'ขั้นคู่ (Intervals)', desc: 'บอกชื่อขั้นคู่จากโน้ตสองตัว' },
  { id: 'spelling', name: 'สะกดสเกล (Scale Spelling)', desc: 'เลือกชื่อโน้ตที่สะกดถูกต้องในสเกล' },
  { id: 'diatonic', name: 'คอร์ดประจำคีย์ (Diatonic Chords)', desc: 'บอกคอร์ดจากเลขโรมันในคีย์' },
  { id: 'earint', name: 'ฝึกหู: ขั้นคู่', desc: 'ฟังเสียงสองโน้ตแล้วบอกขั้นคู่' },
  { id: 'earchord', name: 'ฝึกหู: ชนิดคอร์ด', desc: 'ฟังคอร์ดแล้วบอกชนิด' },
];
const COMMON_ROOTS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'].map(T.parseNote);
const QUIZ_INTERVALS = [['b2', 1], ['2', 2], ['b3', 3], ['3', 4], ['4', 5], ['#4', 6], ['b5', 6], ['5', 7], ['b6', 8], ['6', 9], ['b7', 10], ['7', 11], ['8', 12]];
export const INTERVAL_LABEL = (semis) => { const i = T.INTERVALS[semis]; return `${i.short} — ${i.th}`; };

function optionsFrom(r, correct, pool, n = 4) {
  const others = T.shuffle(r, pool.filter((x) => x !== correct)).slice(0, n - 1);
  return T.shuffle(r, [correct, ...others]);
}

export function genQuestion(type, r, { tuning = T.STD, flats = false, maxFret = 12 } = {}) {
  if (type === 'fretnote') {
    const s = 1 + Math.floor(r() * 6), f = Math.floor(r() * (maxFret + 1));
    const p = T.pcAt(tuning, s, f);
    const label = (x) => (x === 1 || x === 3 || x === 6 || x === 8 || x === 10 ? `${T.pcName(x)}/${T.pcName(x, true)}` : T.pcName(x));
    const pool = [...Array(12).keys()].map(label);
    return { type, s, f, prompt: `สาย ${s} เฟร็ต ${f} คือโน้ตอะไร?`, answer: label(p), answerPc: p, options: optionsFrom(r, label(p), pool, 6) };
  }
  if (type === 'findnote') {
    const p = Math.floor(r() * 12);
    const pos = T.positionsOfPc(tuning, p, 0, maxFret);
    return { type, pc: p, prompt: `แตะทุกตำแหน่งของโน้ต ${T.pcName(p, flats)} (เฟร็ต 0–${maxFret})`, answer: pos };
  }
  if (type === 'interval') {
    const root = T.pick(r, COMMON_ROOTS);
    const [iv, semis] = T.pick(r, QUIZ_INTERVALS);
    const top = T.transpose(root, iv);
    const ans = INTERVAL_LABEL(semis);
    const pool = T.INTERVALS.slice(1).map((x) => INTERVAL_LABEL(x.semis));
    return { type, prompt: `จาก ${T.noteName(root)} ขึ้นไปถึง ${T.noteName(top)} ห่างกันกี่ครึ่งเสียง / ขั้นคู่อะไร?`, root, top, semis, answer: ans, options: optionsFrom(r, ans, pool, 4) };
  }
  if (type === 'spelling') {
    const sc = T.pick(r, ['ionian', 'aeolian', 'harmmin', 'melmin', 'dorian', 'mixolydian', 'lydian', 'phrygian']);
    const p = Math.floor(r() * 12);
    const root = T.bestRoot(p, sc, r() < 0.5);
    const notes = T.spellScale(root, sc);
    const k = 1 + Math.floor(r() * 6);
    const ans = notes[k];
    const enh = T.spellingsOfPc(T.notePc(ans)).filter((n) => !T.sameNote(n, ans)).map(T.noteName);
    const near = [T.mkNote(ans.letter, ans.acc + 1), T.mkNote(ans.letter, ans.acc - 1)].filter((n) => Math.abs(n.acc) <= 2).map(T.noteName);
    const pool = [...new Set([...enh, ...near])].filter((x) => x !== T.noteName(ans));
    const options = T.shuffle(r, [T.noteName(ans), ...T.shuffle(r, pool).slice(0, 3)]);
    return { type, scale: sc, root, degree: k + 1, prompt: `ขั้นที่ ${k + 1} (${T.SCALE_BY_ID[sc].formula[k]}) ของสเกล ${T.noteName(root)} ${T.SCALE_BY_ID[sc].en} สะกดว่าอะไร?`, answer: T.noteName(ans), options, full: notes.map(T.noteName) };
  }
  if (type === 'diatonic') {
    const mode = r() < 0.6 ? 'ionian' : 'aeolian';
    const sev = r() < 0.4;
    const p = Math.floor(r() * 12);
    const root = T.bestRoot(p, mode, r() < 0.5);
    const chords = T.diatonicChords(root, mode, sev);
    const i = Math.floor(r() * 7);
    const c = chords[i];
    const quals = sev ? ['maj7', '7', 'm7', 'm7b5'] : ['maj', 'min', 'dim', 'aug'];
    const pool = [...new Set([...quals.map((q) => T.noteName(c.root) + T.CHORD_BY_ID[q].sym), ...chords.map((x) => x.symbol)])];
    return { type, prompt: `คอร์ด ${c.roman} ในคีย์ ${T.noteName(root)} ${mode === 'ionian' ? 'เมเจอร์' : 'ไมเนอร์'} คือคอร์ดอะไร?`, answer: c.symbol, chord: c, options: optionsFrom(r, c.symbol, pool, 4) };
  }
  if (type === 'earint') {
    const semis = 1 + Math.floor(r() * 12);
    const base = 48 + Math.floor(r() * 12);
    const ans = INTERVAL_LABEL(semis);
    const pool = T.INTERVALS.slice(1).map((x) => INTERVAL_LABEL(x.semis));
    return { type, prompt: 'ฟังแล้วตอบ: ขั้นคู่อะไร?', midis: [base, base + semis], semis, answer: ans, options: optionsFrom(r, ans, pool, 4) };
  }
  if (type === 'earchord') {
    const q = T.pick(r, ['maj', 'min', 'dim', 'aug', '7', 'maj7', 'm7']);
    const base = 45 + Math.floor(r() * 10);
    const midis = T.CHORD_BY_ID[q].formula.map((iv) => base + T.intervalSemis(iv));
    const label = (id) => `${T.CHORD_BY_ID[id].en} (${T.CHORD_BY_ID[id].name})`;
    const pool = ['maj', 'min', 'dim', 'aug', '7', 'maj7', 'm7'].map(label);
    return { type, prompt: 'ฟังแล้วตอบ: คอร์ดชนิดไหน?', midis, quality: q, answer: label(q), options: optionsFrom(r, label(q), pool, 4) };
  }
  throw new Error('unknown quiz ' + type);
}

// ---------------- daily homework ----------------
export const LEVELS = [{ id: 'beginner', name: 'มือใหม่' }, { id: 'intermediate', name: 'ระดับกลาง' }, { id: 'advanced', name: 'ขั้นสูง' }];
const BPM = { beginner: [60, 80], intermediate: [80, 110], advanced: [100, 140] };
const TECH_BY_LEVEL = {
  beginner: ['alt', 'hammer', 'pull', 'slide', 'palm', 'mute'],
  intermediate: ['alt', 'legato', 'bend', 'vibrato', 'palm', 'econ', 'hybrid', 'natural'],
  advanced: ['sweep', 'tap', 'econ', 'legato', 'tremolo', 'pinch', 'whammy', 'hybrid', 'bend'],
};
export function dateKey(d = new Date()) { const z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; }

export function generateHomework(date, level = 'beginner', minutes = 30) {
  const r = T.rng(T.hashStr(`${date}|${level}|${minutes}`));
  const [lo, hi] = BPM[level];
  const bpm = () => lo + 5 * Math.floor(r() * ((hi - lo) / 5 + 1));
  const keyPc = Math.floor(r() * 12);
  const keyName = T.noteName(T.bestRoot(keyPc, 'minpent'));
  const majName = T.noteName(T.bestRoot(keyPc, 'ionian'));
  const relName = T.noteName(T.bestRoot(mod(keyPc + 3, 12), 'ionian'));
  // proportions: warm-up 15%, technique 25%, scale 25%, play-along 20%, quiz 15%
  const share = [0.15, 0.25, 0.25, 0.2, 0.15];
  let mins = share.map((x) => Math.max(3, Math.round(x * minutes)));
  const diff = minutes - mins.reduce((a, b) => a + b, 0);
  mins[2] += diff; // keep exact total
  const wpos = 1 + Math.floor(r() * 5);
  const warm = T.pick(r, [
    { title: 'วอร์มอัพโครมาติก 1-2-3-4', detail: `ไล่ทุกสาย ขึ้น-ลง เฟร็ต ${wpos}–${wpos + 3} ที่ ${bpm()} BPM โน้ต 1/8`, link: `#/play?ex=chromatic&pos=${wpos}` },
    { title: 'วอร์มอัพสไปเดอร์ 1-3 / 2-4', detail: `ข้ามสาย ช้าและสะอาด ที่ ${bpm()} BPM`, link: '#/play?ex=spider' },
  ]);
  const techId = T.pick(r, TECH_BY_LEVEL[level]);
  const box = Math.floor(r() * 5), nps = Math.floor(r() * 7);
  const scaleItem = level === 'beginner'
    ? { title: `เพนทาโทนิกไมเนอร์ ${keyName} Box ${box + 1}`, detail: `ขึ้น-ลง 4 รอบ ที่ ${bpm()} BPM แล้วพูดชื่อรากทุกครั้งที่ผ่าน`, link: `#/scales?root=${keyPc}&scale=minpent&pos=${box}` }
    : level === 'intermediate'
      ? { title: `เชื่อมเพนทาโทนิก ${keyName} Box ${box + 1} → ${((box + 1) % 5) + 1}`, detail: `เล่นต่อเนื่องสองบ็อกซ์ ที่ ${bpm()} BPM แล้วมองเป็นเพนทาโทนิกเมเจอร์ของคีย์ญาติ ${relName} (รูปเดียวกัน)`, link: `#/scales?root=${keyPc}&scale=minpent&pos=${box}` }
      : { title: `${majName} เมเจอร์ 3NPS รูปแบบ ${nps + 1} + โหมด`, detail: `โน้ต 1/16 ที่ ${bpm()} BPM แล้วเล่นรูปเดียวกันในโหมด ${T.pick(r, ['Dorian', 'Mixolydian', 'Lydian', 'Phrygian'])}`, link: `#/scales?root=${keyPc}&scale=ionian&pos=${nps}` };
  const ex = T.pick(r, level === 'beginner' ? ['pent', 'chords', 'hammer'] : level === 'intermediate' ? ['pent', 'chords', 'bend', 'hammer', 'altpick'] : ['major3', 'pent', 'bend', 'altpick', 'chords']);
  const quiz = T.pick(r, level === 'beginner' ? ['fretnote', 'findnote', 'earchord'] : ['fretnote', 'interval', 'spelling', 'diatonic', 'earint', 'earchord']);
  const items = [
    { cat: 'วอร์มอัพ', ...warm },
    { cat: 'เทคนิค', title: `เทคนิค: ${TECHNIQUES.find((t) => t.id === techId).name} (${TECHNIQUES.find((t) => t.id === techId).en})`, techId, detail: 'อ่านวิธีทำ แล้วเล่นแบบฝึกหัดในหน้าเทคนิค ตามความเร็วเป้าหมาย', link: `#/techniques?t=${techId}` },
    { cat: 'สเกล', ...scaleItem },
    { cat: 'ฝึกเล่นตาม', title: `ฝึกเล่นตาม · ${EX_BY_ID[ex].name}`, detail: `คีย์ ${keyName} ที่ ${bpm()} BPM เป้าหมายความแม่น ≥ ${level === 'beginner' ? 70 : level === 'intermediate' ? 80 : 90}%`, link: `#/play?ex=${ex}&key=${keyPc}` },
    { cat: 'บททดสอบ', title: `ควิซ: ${QUIZZES.find((q) => q.id === quiz).name}`, detail: 'ทำ 10 ข้อ ให้ได้ ≥ 8 คะแนน', link: `#/quiz?q=${quiz}` },
  ].map((it, i) => ({ ...it, minutes: mins[i], id: `${date}-${i}` }));
  return { date, level, minutes, keyPc, items };
}

// streak: count consecutive days (ending today, or yesterday if today not finished) where homework was completed
export function computeStreak(doneDates, today) {
  const set = new Set(doneDates);
  const d = new Date(today + 'T12:00:00');
  if (!set.has(today)) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(dateKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// ---------------- Live mode helpers ----------------
const CHROM_DEG = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7'];
// every (string, fret) that produces this exact MIDI pitch (same octave) within a fret range
export function positionsOfMidi(tuning, midi, minF = 0, maxF = T.MAX_FRET) {
  const out = [];
  for (let s = 6; s >= 1; s--) { const f = midi - tuning[6 - s]; if (f >= minF && f <= maxF) out.push({ s, f }); }
  return out;
}
// in/out-of-scale classification + degree label relative to root
export function classifyNote(midi, rootPc, scaleId) {
  const semis = T.scaleSemis(scaleId);
  const rel = mod(midi - rootPc, 12);
  const i = semis.indexOf(rel);
  return i >= 0 ? { inScale: true, degree: T.SCALE_BY_ID[scaleId].formula[i], isRoot: i === 0 } : { inScale: false, degree: CHROM_DEG[rel], isRoot: false };
}
// Debounces frame-by-frame pitch estimates into note events.
// A note "starts" after `need` consecutive frames agree on the same MIDI note; it ends after `release` unvoiced/different frames.
export class NoteTracker {
  constructor({ need = 2, release = 5, attack = 1.8 } = {}) { this.need = need; this.release = release; this.attack = attack; this.cand = null; this.count = 0; this.current = null; this.miss = 0; this.prevLevel = 0; this.peak = 0; }
  // freq: Hz or -1 (unvoiced). level (optional RMS) lets a re-picked identical note count as a new onset.
  push(freq, level = null) {
    const m = freq > 0 ? Math.round(T.freqToMidiFloat(freq)) : null;
    let onset = null;
    if (m != null && m === this.cand) this.count++; else { this.cand = m; this.count = m == null ? 0 : 1; }
    if (m != null && m === this.current) {
      this.miss = 0;
      // re-attack of the same note: sudden level jump after the note had decayed
      if (level != null && this.prevLevel > 0 && level > this.prevLevel * this.attack && level > this.peak * 0.6) { onset = m; this.peak = level; }
    } else if (this.current != null && ++this.miss >= this.release) this.current = null;
    if (this.cand != null && this.count >= this.need && this.cand !== this.current) { this.current = this.cand; this.miss = 0; onset = this.current; this.peak = level ?? 0; }
    if (level != null) { this.prevLevel = level; if (m != null && m === this.current) this.peak = Math.max(this.peak * 0.995, level); }
    return { onset, current: this.current };
  }
}
// Which dots flash for a detected pitch.
// all=true: every exact-pitch position on the whole neck (0–24) flashes, never skipped.
// primary = inside chosen box (if any) and chosen fret range; drawn = inside the drawn fret window;
// side = where an undrawn position lies relative to the drawn window ('before' = lower frets, 'after' = higher).
export function flashPlan(tuning, midi, { all = true, minF = 0, maxF = T.MAX_FRET, box = null, drawMin = 0, drawMax = T.MAX_FRET } = {}) {
  const pos = all ? positionsOfMidi(tuning, midi, 0, T.MAX_FRET) : positionsOfMidi(tuning, midi, minF, maxF);
  return pos.map((p) => {
    const inRange = p.f >= minF && p.f <= maxF;
    const inBox = !box || box.has(`${p.s}-${p.f}`);
    const drawn = p.f >= drawMin && p.f <= drawMax;
    return { ...p, inRange, inBox, primary: inRange && inBox, drawn, side: drawn ? null : p.f < drawMin ? 'before' : 'after' };
  });
}
export const guitarRange = (tuning) => ({ lo: Math.min(...tuning), hi: Math.max(...tuning) + T.MAX_FRET });

// ---------------- audio-interface input helpers (pure) ----------------
// Which ChannelSplitter outputs feed the detector, with weights.
export function channelRouting(sel, channelCount = 1) {
  const n = Math.max(1, Math.min(2, channelCount | 0 || 1));
  if (n === 1) return { routes: [[0, 1]], effective: '1', fallback: sel === '2' };
  if (sel === '2') return { routes: [[1, 1]], effective: '2', fallback: false };
  if (sel === 'mix') return { routes: [[0, 0.5], [1, 0.5]], effective: 'mix', fallback: false };
  return { routes: [[0, 1]], effective: '1', fallback: sel !== '1' };
}
// apply routing to raw channel buffers (used by tests and as a reference for the Web Audio graph)
export function mixChannels(chs, sel, gain = 1) {
  const { routes } = channelRouting(sel, chs.length);
  const n = chs[0].length, out = new Float32Array(n);
  for (const [ch, w] of routes) { const d = chs[ch]; for (let i = 0; i < n; i++) out[i] += d[i] * w * gain; }
  return out;
}
export function levelStats(buf, clipAt = 0.98) {
  let s = 0, pk = 0; for (let i = 0; i < buf.length; i++) { const a = Math.abs(buf[i]); s += a * a; if (a > pk) pk = a; }
  const r = Math.sqrt(s / (buf.length || 1));
  return { rms: r, peak: pk, clip: pk >= clipAt, db: r > 0 ? 20 * Math.log10(r) : -Infinity };
}
// choose the saved input if it still exists, else the system default
export function pickInputDevice(devices, savedId) {
  const ins = devices.filter((d) => d.kind === 'audioinput');
  if (savedId && ins.some((d) => d.deviceId === savedId)) return { deviceId: savedId, fellBack: false };
  return { deviceId: ins.some((d) => d.deviceId === 'default') ? 'default' : ins[0]?.deviceId || '', fellBack: !!savedId && savedId !== 'default' };
}
export const gainToDb = (g) => (g > 0 ? 20 * Math.log10(g) : -Infinity);
