// ===== Guitar theory engine: everything is derived from interval formulas =====
export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
export const NATURAL_PC = [0, 2, 4, 5, 7, 9, 11]; // also = semitones of major-scale degrees 1..7
export const mod = (n, m) => ((n % m) + m) % m;

export const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
export const pcName = (p, flats = false) => (flats ? FLAT_NAMES : SHARP_NAMES)[mod(p, 12)];

// ---------- spelled notes ----------
export const mkNote = (letter, acc = 0) => ({ letter: mod(letter, 7), acc });
export const notePc = (n) => mod(NATURAL_PC[n.letter] + n.acc, 12);
export function accStr(a) {
  if (a === 0) return '';
  if (a > 0) return a === 2 ? 'x' : '#'.repeat(a);
  return 'b'.repeat(-a);
}
export const noteName = (n) => LETTERS[n.letter] + accStr(n.acc);
export function parseNote(s) {
  const m = /^([A-Ga-g])(x|##|#|bb|b|)$/.exec(s.trim());
  if (!m) throw new Error('bad note ' + s);
  const acc = { '': 0, '#': 1, '##': 2, x: 2, b: -1, bb: -2 }[m[2]];
  return mkNote(LETTERS.indexOf(m[1].toUpperCase()), acc);
}
export const sameNote = (a, b) => a.letter === b.letter && a.acc === b.acc;

// ---------- intervals ----------
// "b3", "#11", "bb7", "5" ...
export function parseInterval(s) {
  const m = /^(bb|b|##|#|)(\d+)$/.exec(s);
  if (!m) throw new Error('bad interval ' + s);
  const acc = { '': 0, '#': 1, '##': 2, b: -1, bb: -2 }[m[1]];
  const num = parseInt(m[2], 10);
  const deg = (num - 1) % 7;
  const oct = Math.floor((num - 1) / 7);
  return { deg, num, acc, semis: NATURAL_PC[deg] + 12 * oct + acc };
}
export const intervalSemis = (s) => parseInterval(s).semis;

export function transpose(root, interval) {
  const iv = parseInterval(interval);
  const letter = mod(root.letter + iv.deg, 7);
  const target = notePc(root) + iv.semis;
  const acc = mod(target - NATURAL_PC[letter] + 6, 12) - 6;
  return mkNote(letter, acc);
}

// interval table (semitone -> names)
export const INTERVALS = [
  { semis: 0, short: 'P1', en: 'Perfect Unison', th: 'ยูนิซัน (เสียงเดียวกัน)', deg: '1' },
  { semis: 1, short: 'm2', en: 'Minor 2nd', th: 'ขั้นคู่ 2 ไมเนอร์', deg: 'b2' },
  { semis: 2, short: 'M2', en: 'Major 2nd', th: 'ขั้นคู่ 2 เมเจอร์', deg: '2' },
  { semis: 3, short: 'm3', en: 'Minor 3rd', th: 'ขั้นคู่ 3 ไมเนอร์', deg: 'b3' },
  { semis: 4, short: 'M3', en: 'Major 3rd', th: 'ขั้นคู่ 3 เมเจอร์', deg: '3' },
  { semis: 5, short: 'P4', en: 'Perfect 4th', th: 'ขั้นคู่ 4 เพอร์เฟกต์', deg: '4' },
  { semis: 6, short: 'A4/d5', en: 'Tritone (Augmented 4th / Diminished 5th)', th: 'ไทรโทน (คู่ 4 ออกเมนเต็ด / คู่ 5 ดิมินิชท์)', deg: '#4/b5' },
  { semis: 7, short: 'P5', en: 'Perfect 5th', th: 'ขั้นคู่ 5 เพอร์เฟกต์', deg: '5' },
  { semis: 8, short: 'm6', en: 'Minor 6th', th: 'ขั้นคู่ 6 ไมเนอร์', deg: 'b6' },
  { semis: 9, short: 'M6', en: 'Major 6th', th: 'ขั้นคู่ 6 เมเจอร์', deg: '6' },
  { semis: 10, short: 'm7', en: 'Minor 7th', th: 'ขั้นคู่ 7 ไมเนอร์', deg: 'b7' },
  { semis: 11, short: 'M7', en: 'Major 7th', th: 'ขั้นคู่ 7 เมเจอร์', deg: '7' },
  { semis: 12, short: 'P8', en: 'Perfect Octave', th: 'ขั้นคู่ 8 (ออกเทฟ)', deg: '8' },
];

// Interval between two spelled notes (ascending, within an octave)
const PERFECT_DEG = new Set([0, 3, 4]);
export function intervalBetween(a, b) {
  const deg = mod(b.letter - a.letter, 7);
  let semis = mod(notePc(b) - notePc(a), 12);
  const base = NATURAL_PC[deg];
  let diff = semis - base;
  if (diff > 6) diff -= 12;
  if (diff < -6) diff += 12;
  let q;
  if (PERFECT_DEG.has(deg)) q = { 0: 'P', 1: 'A', [-1]: 'd', 2: 'AA', [-2]: 'dd' }[diff];
  else q = { 0: 'M', [-1]: 'm', 1: 'A', [-2]: 'd', 2: 'AA' }[diff];
  return { number: deg + 1, quality: q, short: q + (deg + 1), semis: mod(base + diff, 12) };
}

// ---------- scales ----------
// family: used for grouping; parent/mode metadata used in tests
export const SCALES = [
  { id: 'ionian', name: 'เมเจอร์ / ไอโอเนียน', en: 'Major (Ionian)', f: '1 2 3 4 5 6 7', group: 'โหมดของเมเจอร์ (Church Modes)', parent: ['ionian', 0] },
  { id: 'dorian', name: 'โดเรียน', en: 'Dorian', f: '1 2 b3 4 5 6 b7', group: 'โหมดของเมเจอร์ (Church Modes)', parent: ['ionian', 1] },
  { id: 'phrygian', name: 'ฟรีเจียน', en: 'Phrygian', f: '1 b2 b3 4 5 b6 b7', group: 'โหมดของเมเจอร์ (Church Modes)', parent: ['ionian', 2] },
  { id: 'lydian', name: 'ลิเดียน', en: 'Lydian', f: '1 2 3 #4 5 6 7', group: 'โหมดของเมเจอร์ (Church Modes)', parent: ['ionian', 3] },
  { id: 'mixolydian', name: 'มิกโซลิเดียน', en: 'Mixolydian', f: '1 2 3 4 5 6 b7', group: 'โหมดของเมเจอร์ (Church Modes)', parent: ['ionian', 4] },
  { id: 'aeolian', name: 'เนเชอรัลไมเนอร์ / เอโอเลียน', en: 'Natural Minor (Aeolian)', f: '1 2 b3 4 5 b6 b7', group: 'โหมดของเมเจอร์ (Church Modes)', parent: ['ionian', 5] },
  { id: 'locrian', name: 'โลเครียน', en: 'Locrian', f: '1 b2 b3 4 b5 b6 b7', group: 'โหมดของเมเจอร์ (Church Modes)', parent: ['ionian', 6] },
  { id: 'majpent', name: 'เพนทาโทนิกเมเจอร์', en: 'Major Pentatonic', f: '1 2 3 5 6', group: 'เพนทาโทนิก & บลูส์ (Pentatonic & Blues)' },
  { id: 'minpent', name: 'เพนทาโทนิกไมเนอร์', en: 'Minor Pentatonic', f: '1 b3 4 5 b7', group: 'เพนทาโทนิก & บลูส์ (Pentatonic & Blues)' },
  { id: 'blues', name: 'บลูส์สเกล (ไมเนอร์เฮกซะโทนิก)', en: 'Blues Scale (Minor Hexatonic)', f: '1 b3 4 b5 5 b7', group: 'เพนทาโทนิก & บลูส์ (Pentatonic & Blues)', boxParent: 'minpent' },
  { id: 'majblues', name: 'เมเจอร์บลูส์', en: 'Major Blues', f: '1 2 b3 3 5 6', group: 'เพนทาโทนิก & บลูส์ (Pentatonic & Blues)', boxParent: 'majpent' },
  { id: 'harmmin', name: 'ฮาร์มอนิกไมเนอร์', en: 'Harmonic Minor', f: '1 2 b3 4 5 b6 7', group: 'ฮาร์มอนิกไมเนอร์และโหมด (Harmonic Minor Modes)', parent: ['harmmin', 0] },
  { id: 'locrian6', name: 'โลเครียน ♮6', en: 'Locrian ♮6', f: '1 b2 b3 4 b5 6 b7', group: 'ฮาร์มอนิกไมเนอร์และโหมด (Harmonic Minor Modes)', parent: ['harmmin', 1] },
  { id: 'ionian5', name: 'ไอโอเนียน #5', en: 'Ionian #5 (Ionian Augmented)', f: '1 2 3 4 #5 6 7', group: 'ฮาร์มอนิกไมเนอร์และโหมด (Harmonic Minor Modes)', parent: ['harmmin', 2] },
  { id: 'dorian4', name: 'โดเรียน #4 (ยูเครเนียนโดเรียน)', en: 'Dorian #4 (Ukrainian Dorian)', f: '1 2 b3 #4 5 6 b7', group: 'ฮาร์มอนิกไมเนอร์และโหมด (Harmonic Minor Modes)', parent: ['harmmin', 3] },
  { id: 'phrygdom', name: 'ฟรีเจียนโดมิแนนต์', en: 'Phrygian Dominant', f: '1 b2 3 4 5 b6 b7', group: 'ฮาร์มอนิกไมเนอร์และโหมด (Harmonic Minor Modes)', parent: ['harmmin', 4] },
  { id: 'lydian2', name: 'ลิเดียน #2', en: 'Lydian #2', f: '1 #2 3 #4 5 6 7', group: 'ฮาร์มอนิกไมเนอร์และโหมด (Harmonic Minor Modes)', parent: ['harmmin', 5] },
  { id: 'ultraloc', name: 'อัลตราโลเครียน', en: 'Ultralocrian (Super Locrian bb7)', f: '1 b2 b3 b4 b5 b6 bb7', group: 'ฮาร์มอนิกไมเนอร์และโหมด (Harmonic Minor Modes)', parent: ['harmmin', 6] },
  { id: 'melmin', name: 'เมโลดิกไมเนอร์ (แจ๊ส)', en: 'Melodic Minor (Jazz Minor)', f: '1 2 b3 4 5 6 7', group: 'เมโลดิกไมเนอร์และโหมด (Melodic Minor Modes)', parent: ['melmin', 0] },
  { id: 'dorianb2', name: 'โดเรียน b2', en: 'Dorian b2 (Phrygian ♮6)', f: '1 b2 b3 4 5 6 b7', group: 'เมโลดิกไมเนอร์และโหมด (Melodic Minor Modes)', parent: ['melmin', 1] },
  { id: 'lydaug', name: 'ลิเดียนออกเมนเต็ด', en: 'Lydian Augmented', f: '1 2 3 #4 #5 6 7', group: 'เมโลดิกไมเนอร์และโหมด (Melodic Minor Modes)', parent: ['melmin', 2] },
  { id: 'lyddom', name: 'ลิเดียนโดมิแนนต์', en: 'Lydian Dominant', f: '1 2 3 #4 5 6 b7', group: 'เมโลดิกไมเนอร์และโหมด (Melodic Minor Modes)', parent: ['melmin', 3] },
  { id: 'mixb6', name: 'มิกโซลิเดียน b6', en: 'Mixolydian b6 (Aeolian Dominant)', f: '1 2 3 4 5 b6 b7', group: 'เมโลดิกไมเนอร์และโหมด (Melodic Minor Modes)', parent: ['melmin', 4] },
  { id: 'locrian2', name: 'โลเครียน ♮2', en: 'Locrian ♮2 (Half-Diminished)', f: '1 2 b3 4 b5 b6 b7', group: 'เมโลดิกไมเนอร์และโหมด (Melodic Minor Modes)', parent: ['melmin', 5] },
  { id: 'altered', name: 'อัลเทอร์ด / ซูเปอร์โลเครียน', en: 'Altered (Super Locrian)', f: '1 b2 b3 b4 b5 b6 b7', alt: '1 b9 #9 3 #11 b13 b7', group: 'เมโลดิกไมเนอร์และโหมด (Melodic Minor Modes)', parent: ['melmin', 6] },
  { id: 'wholetone', name: 'โฮลโทน', en: 'Whole Tone', f: '1 2 3 #4 #5 b7', group: 'สเกลสมมาตร (Symmetric)' },
  { id: 'dimhw', name: 'ดิมินิชท์ ครึ่ง-เต็ม', en: 'Diminished Half-Whole (Dominant Diminished)', f: '1 b2 #2 3 #4 5 6 b7', group: 'สเกลสมมาตร (Symmetric)' },
  { id: 'dimwh', name: 'ดิมินิชท์ เต็ม-ครึ่ง', en: 'Diminished Whole-Half', f: '1 2 b3 4 b5 #5 6 7', group: 'สเกลสมมาตร (Symmetric)' },
  { id: 'chromatic', name: 'โครมาติก', en: 'Chromatic', f: '1 b2 2 b3 3 4 #4 5 b6 6 b7 7', group: 'สเกลสมมาตร (Symmetric)', chromatic: true },
];
for (const s of SCALES) s.formula = s.f.split(' ');
export const SCALE_BY_ID = Object.fromEntries(SCALES.map((s) => [s.id, s]));
export const scaleSemis = (id) => SCALE_BY_ID[id].formula.map(intervalSemis);
export const scalePcs = (rootPc, id) => scaleSemis(id).map((x) => mod(rootPc + x, 12));

export function spellScale(root, id, preferFlats = false) {
  const sc = SCALE_BY_ID[id];
  if (sc.chromatic) {
    // chromatic: spell each pc simply using root's accidental preference
    const rp = notePc(root);
    const flats = root.acc < 0 || (root.acc === 0 && preferFlats);
    return sc.formula.map((iv, i) => (i === 0 ? root : parseNote(pcName(rp + intervalSemis(iv), flats))));
  }
  return sc.formula.map((iv) => transpose(root, iv));
}

// candidate spellings of a pitch class (natural, sharp, flat; no doubles)
export function spellingsOfPc(p) {
  const out = [];
  for (let l = 0; l < 7; l++) {
    const acc = mod(p - NATURAL_PC[l] + 6, 12) - 6;
    if (Math.abs(acc) <= 1) out.push(mkNote(l, acc));
  }
  return out;
}
const accCost = (notes) => notes.reduce((t, n) => t + Math.abs(n.acc) + (Math.abs(n.acc) > 1 ? 10 : 0), 0);
// Best root spelling for a key/scale: fewest accidentals, no double accidentals; tie -> user preference
export function bestRoot(p, id, preferFlats = false) {
  const cands = spellingsOfPc(p).map((r) => ({ r, cost: accCost(spellScale(r, id, preferFlats)) + Math.abs(r.acc) * 0.1 }));
  cands.sort((a, b) => a.cost - b.cost || (preferFlats ? a.r.acc - b.r.acc : b.r.acc - a.r.acc));
  return cands[0].r;
}
export function enharmonicTie(p, id) {
  const c = spellingsOfPc(p).filter((r) => r.acc !== 0).map((r) => ({ r, cost: accCost(spellScale(r, id)) }));
  return c.length === 2 && c[0].cost === c[1].cost ? c.map((x) => x.r) : null;
}

// key signature for major / natural minor
export function keySignature(root, id) {
  const notes = spellScale(root, id);
  const sh = notes.filter((n) => n.acc > 0).length, fl = notes.filter((n) => n.acc < 0).length;
  return { sharps: sh, flats: fl };
}

// ---------- chords ----------
export const CHORD_TYPES = [
  { id: 'maj', sym: '', name: 'เมเจอร์', en: 'Major', f: '1 3 5' },
  { id: 'min', sym: 'm', name: 'ไมเนอร์', en: 'Minor', f: '1 b3 5' },
  { id: '7', sym: '7', name: 'โดมิแนนต์เซเวนท์', en: 'Dominant 7th', f: '1 3 5 b7' },
  { id: 'maj7', sym: 'maj7', name: 'เมเจอร์เซเวนท์', en: 'Major 7th', f: '1 3 5 7' },
  { id: 'm7', sym: 'm7', name: 'ไมเนอร์เซเวนท์', en: 'Minor 7th', f: '1 b3 5 b7' },
  { id: 'sus2', sym: 'sus2', name: 'ซัสทู', en: 'Suspended 2nd', f: '1 2 5' },
  { id: 'sus4', sym: 'sus4', name: 'ซัสโฟร์', en: 'Suspended 4th', f: '1 4 5' },
  { id: 'add9', sym: 'add9', name: 'แอดไนน์', en: 'Add 9', f: '1 3 5 9' },
  { id: 'dim', sym: 'dim', name: 'ดิมินิชท์', en: 'Diminished triad', f: '1 b3 b5' },
  { id: 'dim7', sym: 'dim7', name: 'ดิมินิชท์เซเวนท์', en: 'Diminished 7th', f: '1 b3 b5 bb7' },
  { id: 'aug', sym: 'aug', name: 'ออกเมนเต็ด', en: 'Augmented', f: '1 3 #5' },
  { id: 'm7b5', sym: 'm7b5', name: 'ฮาล์ฟดิมินิชท์', en: 'Half-diminished (m7b5)', f: '1 b3 b5 b7' },
  { id: '9', sym: '9', name: 'โดมิแนนต์ไนน์', en: 'Dominant 9th', f: '1 3 5 b7 9' },
  { id: '5', sym: '5', name: 'พาวเวอร์คอร์ด', en: 'Power chord', f: '1 5' },
  { id: 'mMaj7', sym: 'm(maj7)', name: 'ไมเนอร์เมเจอร์เซเวนท์', en: 'Minor-major 7th', f: '1 b3 5 7', hidden: true },
  { id: 'maj7#5', sym: 'maj7#5', name: 'ออกเมนเต็ดเมเจอร์เซเวนท์', en: 'Augmented major 7th', f: '1 3 #5 7', hidden: true },
];
for (const c of CHORD_TYPES) c.formula = c.f.split(' ');
export const CHORD_BY_ID = Object.fromEntries(CHORD_TYPES.map((c) => [c.id, c]));
export const spellChord = (root, typeId) => CHORD_BY_ID[typeId].formula.map((iv) => transpose(root, iv));
export const chordPcs = (rootPc, typeId) => [...new Set(CHORD_BY_ID[typeId].formula.map((iv) => mod(rootPc + intervalSemis(iv), 12)))];
export const chordSymbol = (root, typeId) => noteName(root) + CHORD_BY_ID[typeId].sym;

// identify a stacked chord quality from semitones above root
const QUALITY_BY_SEMIS = { '4,7': 'maj', '3,7': 'min', '3,6': 'dim', '4,8': 'aug', '4,7,11': 'maj7', '4,7,10': '7', '3,7,10': 'm7', '3,6,10': 'm7b5', '3,6,9': 'dim7', '3,7,11': 'mMaj7', '4,8,11': 'maj7#5' };
export function qualityFromNotes(notes) {
  const r = notePc(notes[0]);
  const key = notes.slice(1).map((n) => mod(notePc(n) - r, 12)).join(',');
  return QUALITY_BY_SEMIS[key] || null;
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
export function romanFor(intervalStr, quality) {
  const iv = parseInterval(intervalStr);
  const pre = iv.acc < 0 ? 'b'.repeat(-iv.acc) : '#'.repeat(iv.acc);
  const minorish = ['min', 'dim', 'm7', 'm7b5', 'dim7', 'mMaj7'].includes(quality);
  const base = minorish ? ROMAN[iv.deg].toLowerCase() : ROMAN[iv.deg];
  const suf = { maj: '', min: '', dim: '°', aug: '+', maj7: 'maj7', '7': '7', m7: '7', m7b5: 'ø7', dim7: '°7', mMaj7: '(maj7)', 'maj7#5': '+maj7' }[quality];
  return pre + base + suf;
}

// harmonic function labels (for major & minor keys)
export function harmonicFunction(scaleId, degIndex) {
  const maj = ['T', 'SD', 'T', 'SD', 'D', 'T', 'D'];
  const min = ['T', 'SD', 'T', 'SD', 'D', 'SD', 'D'];
  return (scaleId === 'ionian' ? maj : min)[degIndex];
}
export const FUNCTION_TH = { T: 'โทนิก (Tonic)', SD: 'ซับโดมิแนนต์ (Subdominant)', D: 'โดมิแนนต์ (Dominant)' };

export function diatonicChords(root, scaleId, sevenths = false) {
  const notes = spellScale(root, scaleId);
  const formula = SCALE_BY_ID[scaleId].formula;
  if (notes.length !== 7) return [];
  return notes.map((n, i) => {
    const tones = [0, 2, 4, ...(sevenths ? [6] : [])].map((k) => notes[(i + k) % 7]);
    const q = qualityFromNotes(tones);
    return { degree: i + 1, root: n, notes: tones, quality: q, symbol: noteName(n) + CHORD_BY_ID[q].sym, roman: romanFor(formula[i], q), fn: harmonicFunction(scaleId, i) };
  });
}

// ---------- progressions (degree interval + quality), transposed from key root ----------
export const PROGRESSIONS = [
  { id: 'I-IV-V', name: 'I–IV–V', mode: 'major', desc: 'พื้นฐานที่สุดของร็อก/บลูส์/คันทรี/ลูกทุ่ง', chords: [['1', 'maj'], ['4', 'maj'], ['5', 'maj']] },
  { id: 'I-V-vi-IV', name: 'I–V–vi–IV', mode: 'major', desc: '"ทางคอร์ดยอดฮิต" ของเพลงป๊อปหลายพันเพลง', chords: [['1', 'maj'], ['5', 'maj'], ['6', 'min'], ['4', 'maj']] },
  { id: 'vi-IV-I-V', name: 'vi–IV–I–V', mode: 'major', desc: 'เวอร์ชันเริ่มที่ vi ให้อารมณ์เศร้าขึ้น (ป๊อป/ร็อก)', chords: [['6', 'min'], ['4', 'maj'], ['1', 'maj'], ['5', 'maj']] },
  { id: 'I-vi-IV-V', name: 'I–vi–IV–V', mode: 'major', desc: 'ทางคอร์ดยุค 50s (Doo-wop)', chords: [['1', 'maj'], ['6', 'min'], ['4', 'maj'], ['5', 'maj']] },
  { id: 'ii-V-I', name: 'ii7–V7–Imaj7', mode: 'major', desc: 'หัวใจของแจ๊ส (ii–V–I)', chords: [['2', 'm7'], ['5', '7'], ['1', 'maj7']] },
  { id: '12bar', name: '12-Bar Blues', mode: 'major', desc: 'บลูส์ 12 ห้อง (I7 ×4, IV7 ×2, I7 ×2, V7, IV7, I7, V7 เทิร์นอะราวด์)', chords: [['1', '7'], ['1', '7'], ['1', '7'], ['1', '7'], ['4', '7'], ['4', '7'], ['1', '7'], ['1', '7'], ['5', '7'], ['4', '7'], ['1', '7'], ['5', '7']] },
  { id: 'i-bVII-bVI-bVII', name: 'i–bVII–bVI–bVII', mode: 'minor', desc: 'ทางคอร์ดไมเนอร์แบบร็อก/เมทัล (Aeolian)', chords: [['1', 'min'], ['b7', 'maj'], ['b6', 'maj'], ['b7', 'maj']] },
  { id: 'i-iv-v', name: 'i–iv–v', mode: 'minor', desc: 'ไมเนอร์พื้นฐาน (เนเชอรัลไมเนอร์)', chords: [['1', 'min'], ['4', 'min'], ['5', 'min']] },
  { id: 'i-bVI-bIII-bVII', name: 'i–bVI–bIII–bVII', mode: 'minor', desc: 'ป๊อป/ร็อกโทนไมเนอร์ยอดนิยม', chords: [['1', 'min'], ['b6', 'maj'], ['b3', 'maj'], ['b7', 'maj']] },
  { id: 'andalusian', name: 'i–bVII–bVI–V (Andalusian)', mode: 'minor', desc: 'อันดาลูเซียน คาเดนซ์ — ฟลาเมงโก/ร็อก (V มาจากฮาร์มอนิกไมเนอร์)', chords: [['1', 'min'], ['b7', 'maj'], ['b6', 'maj'], ['5', 'maj']] },
  { id: 'minor-ii-V-i', name: 'iiø7–V7–i (ไมเนอร์ ii–V–i)', mode: 'minor', desc: 'ii–V–i ในคีย์ไมเนอร์ (แจ๊ส)', chords: [['2', 'm7b5'], ['5', '7'], ['1', 'min']] },
];
export function realizeProgression(prog, keyRoot) {
  return prog.chords.map(([iv, q]) => {
    const r = transpose(keyRoot, iv);
    return { root: r, quality: q, symbol: noteName(r) + CHORD_BY_ID[q].sym, roman: romanFor(iv, q), notes: spellChord(r, q) };
  });
}

// ---------- circle of fifths ----------
export function circleOfFifths() {
  const out = [];
  for (let i = 0; i < 12; i++) {
    const p = mod(i * 7, 12);
    const major = i === 6 ? [parseNote('F#'), parseNote('Gb')] : [bestRoot(p, 'ionian', i > 6)];
    const minor = bestRoot(mod(p + 9, 12), 'aeolian', i > 6);
    out.push({ index: i, pc: p, major, minor, sig: keySignature(major[0], 'ionian') });
  }
  return out;
}
export const relativeMinor = (majorRoot) => transpose(majorRoot, '6');
export const relativeMajor = (minorRoot) => transpose(minorRoot, 'b3');

// ---------- fretboard ----------
// tunings: MIDI numbers low string (6th) -> high string (1st)
export const TUNINGS = [
  { id: 'std', name: 'Standard (E A D G B E)', midi: [40, 45, 50, 55, 59, 64] },
  { id: 'dropd', name: 'Drop D (D A D G B E)', midi: [38, 45, 50, 55, 59, 64] },
  { id: 'eb', name: 'Eb Standard (Eb Ab Db Gb Bb Eb)', midi: [39, 44, 49, 54, 58, 63] },
  { id: 'dstd', name: 'D Standard (D G C F A D)', midi: [38, 43, 48, 53, 57, 62] },
  { id: 'dropc', name: 'Drop C (C G C F A D)', midi: [36, 43, 48, 53, 57, 62] },
  { id: 'openg', name: 'Open G (D G D G B D)', midi: [38, 43, 50, 55, 59, 62] },
  { id: 'dadgad', name: 'DADGAD (D A D G A D)', midi: [38, 45, 50, 55, 57, 62] },
];
export const TUNING_BY_ID = Object.fromEntries(TUNINGS.map((t) => [t.id, t]));
export const STD = TUNINGS[0].midi;
export const MAX_FRET = 24;
export const FRET_MARKERS = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24];
export const DOUBLE_MARKERS = [12, 24];
// stringNo: 1 = high E ... 6 = low E
export const midiAt = (tuning, stringNo, fret) => tuning[6 - stringNo] + fret;
export const pcAt = (tuning, stringNo, fret) => mod(midiAt(tuning, stringNo, fret), 12);
export const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const freqToMidiFloat = (f) => 69 + 12 * Math.log2(f / 440);
export function freqToNote(f, flats = false) {
  const mf = freqToMidiFloat(f);
  const m = Math.round(mf);
  return { midi: m, cents: Math.round((mf - m) * 100), name: pcName(m, flats), octave: Math.floor(m / 12) - 1, label: pcName(m, flats) + (Math.floor(m / 12) - 1) };
}
export const midiName = (m, flats = false) => pcName(m, flats) + (Math.floor(m / 12) - 1);

// all positions of a pc on the fretboard within a fret range
export function positionsOfPc(tuning, p, minF = 0, maxF = MAX_FRET) {
  const out = [];
  for (let s = 6; s >= 1; s--) for (let f = minF; f <= maxF; f++) if (pcAt(tuning, s, f) === mod(p, 12)) out.push({ s, f });
  return out;
}

// ---------- scale position patterns ----------
// N-notes-per-string pattern starting from scale degree k on the 6th string.
export function nnpsPattern(tuning, rootPc, id, k, nps) {
  const semis = scaleSemis(id);
  const L = semis.length;
  const startPc = mod(rootPc + semis[k], 12);
  let f0 = mod(startPc - tuning[0], 12);
  const base = tuning[0] + f0;
  // ascending sequence of midi from base following the scale
  const seq = [];
  for (let i = 0; i < 6 * nps; i++) {
    const idx = k + i;
    seq.push(base - semis[k] + semis[idx % L] + 12 * Math.floor(idx / L));
  }
  let notes = [];
  for (let si = 0; si < 6; si++) for (let j = 0; j < nps; j++) {
    const m = seq[si * nps + j];
    notes.push({ s: 6 - si, f: m - tuning[si], midi: m, deg: SCALE_BY_ID[id].formula[(k + si * nps + j) % L] });
  }
  if (notes.some((n) => n.f < 0)) notes = notes.map((n) => ({ ...n, f: n.f + 12, midi: n.midi + 12 }));
  return notes;
}
export function scalePositions(tuning, rootPc, id) {
  const sc = SCALE_BY_ID[id];
  const L = sc.formula.length;
  if (L === 5 || L === 7) {
    const nps = L === 5 ? 2 : 3;
    return sc.formula.map((d, k) => ({ label: (L === 5 ? 'Box ' : '3NPS #') + (k + 1) + ` (เริ่มที่ขั้น ${d})`, notes: nnpsPattern(tuning, rootPc, id, k, nps) }));
  }
  if (sc.boxParent) {
    const pcs = scalePcs(rootPc, id), fm = sc.formula;
    return scalePositions(tuning, rootPc, sc.boxParent).map((pos, k) => {
      const notes = [];
      for (let s = 6; s >= 1; s--) {
        const fr = pos.notes.filter((n) => n.s === s).map((n) => n.f);
        const lo = Math.min(...fr), hi = Math.max(...fr);
        for (let f = lo; f <= hi; f++) {
          const p = pcAt(tuning, s, f), i = pcs.indexOf(p);
          if (i >= 0) notes.push({ s, f, midi: midiAt(tuning, s, f), deg: fm[i] });
        }
      }
      return { label: `Box ${k + 1}`, notes };
    });
  }
  // symmetric scales: 5-fret windows starting at each root on 6th string (0-12)
  const pcs = scalePcs(rootPc, id), fm = sc.formula;
  const starts = positionsOfPc(tuning, rootPc, 0, 11).filter((x) => x.s === 6).map((x) => x.f);
  const out = [];
  for (const st of [0, 3, 6, 9].map((o) => starts[0] + o)) {
    const notes = [];
    for (let s = 6; s >= 1; s--) for (let f = Math.max(0, st - 1); f <= st + 3; f++) {
      const i = pcs.indexOf(pcAt(tuning, s, f));
      if (i >= 0) notes.push({ s, f, midi: midiAt(tuning, s, f), deg: fm[i] });
    }
    out.push({ label: `ช่วงเฟร็ต ${Math.max(0, st - 1)}–${st + 3}`, notes });
  }
  return out;
}

// ---------- chord voicings ----------
// Templates relative to root fret r on rootString (6 or 5 or 4). null = muted. Order: string 6 -> 1
export const VOICING_TEMPLATES = {
  maj: [['E-shape', 6, [0, 2, 2, 1, 0, 0]], ['A-shape', 5, [null, 0, 2, 2, 2, 0]]],
  min: [['Em-shape', 6, [0, 2, 2, 0, 0, 0]], ['Am-shape', 5, [null, 0, 2, 2, 1, 0]]],
  '7': [['E7-shape', 6, [0, 2, 0, 1, 0, 0]], ['A7-shape', 5, [null, 0, 2, 0, 2, 0]]],
  maj7: [['Emaj7-shape', 6, [0, null, 1, 1, 0, null]], ['Amaj7-shape', 5, [null, 0, 2, 1, 2, 0]]],
  m7: [['Em7-shape', 6, [0, 2, 0, 0, 0, 0]], ['Am7-shape', 5, [null, 0, 2, 0, 1, 0]]],
  sus2: [['Asus2-shape', 5, [null, 0, 2, 2, 0, 0]], ['Esus2-shape', 6, [0, 2, 4, 4, 0, 0]]],
  sus4: [['Esus4-shape', 6, [0, 2, 2, 2, 0, 0]], ['Asus4-shape', 5, [null, 0, 2, 2, 3, 0]]],
  add9: [['Aadd9-shape', 5, [null, 0, 2, 4, 2, 0]], ['Cadd9-shape', 5, [null, 0, -1, -3, 0, null]]],
  dim: [['dim (ราก สาย 6)', 6, [0, 1, 2, 0, null, null]], ['dim (ราก สาย 5)', 5, [null, 0, 1, 2, 1, null]]],
  dim7: [['dim7 (ราก สาย 6)', 6, [0, null, -1, 0, -1, null]], ['dim7 (ราก สาย 5)', 5, [null, 0, 1, -1, 1, null]]],
  aug: [['aug (ราก สาย 6)', 6, [0, 3, 2, 1, 1, null]], ['aug (ราก สาย 5)', 5, [null, 0, 3, 2, 2, null]]],
  m7b5: [['m7b5 (ราก สาย 6)', 6, [0, null, 0, 0, -1, null]], ['m7b5 (ราก สาย 5)', 5, [null, 0, 1, 0, 1, null]]],
  '9': [['9 (ราก สาย 5)', 5, [null, 0, -1, 0, 0, 0]], ['E9-shape', 6, [0, 2, 0, 1, 0, 2]]],
  '5': [['Power (ราก สาย 6)', 6, [0, 2, 2, null, null, null]], ['Power (ราก สาย 5)', 5, [null, 0, 2, 2, null, null]]],
};
// Classic open chords (absolute frets, standard tuning)
export const OPEN_CHORDS = [
  ['C', 'maj', [null, 3, 2, 0, 1, 0]], ['A', 'maj', [null, 0, 2, 2, 2, 0]], ['G', 'maj', [3, 2, 0, 0, 0, 3]], ['E', 'maj', [0, 2, 2, 1, 0, 0]], ['D', 'maj', [null, null, 0, 2, 3, 2]],
  ['A', 'min', [null, 0, 2, 2, 1, 0]], ['E', 'min', [0, 2, 2, 0, 0, 0]], ['D', 'min', [null, null, 0, 2, 3, 1]],
  ['A', '7', [null, 0, 2, 0, 2, 0]], ['B', '7', [null, 2, 1, 2, 0, 2]], ['C', '7', [null, 3, 2, 3, 1, 3]], ['D', '7', [null, null, 0, 2, 1, 2]], ['E', '7', [0, 2, 0, 1, 0, 0]], ['G', '7', [3, 2, 0, 0, 0, 1]],
  ['A', 'maj7', [null, 0, 2, 1, 2, 0]], ['C', 'maj7', [null, 3, 2, 0, 0, 0]], ['D', 'maj7', [null, null, 0, 2, 2, 2]], ['F', 'maj7', [null, null, 3, 2, 1, 0]], ['G', 'maj7', [3, 2, 0, 0, 0, 2]], ['E', 'maj7', [0, 2, 1, 1, 0, 0]],
  ['A', 'm7', [null, 0, 2, 0, 1, 0]], ['E', 'm7', [0, 2, 0, 0, 0, 0]], ['D', 'm7', [null, null, 0, 2, 1, 1]],
  ['A', 'sus2', [null, 0, 2, 2, 0, 0]], ['D', 'sus2', [null, null, 0, 2, 3, 0]], ['E', 'sus4', [0, 2, 2, 2, 0, 0]], ['A', 'sus4', [null, 0, 2, 2, 3, 0]], ['D', 'sus4', [null, null, 0, 2, 3, 3]],
  ['C', 'add9', [null, 3, 2, 0, 3, 0]], ['G', 'add9', [3, 2, 0, 2, 0, 3]],
  ['D', 'dim', [null, null, 0, 1, 3, 1]], ['C', 'aug', [null, 3, 2, 1, 1, null]], ['E', 'aug', [0, 3, 2, 1, 1, 0]],
  ['B', 'm7b5', [null, 2, 3, 2, 3, null]], ['E', '9', [0, 2, 0, 1, 0, 2]],
  ['E', '5', [0, 2, 2, null, null, null]], ['A', '5', [null, 0, 2, 2, null, null]], ['D', '5', [null, null, 0, 2, 3, null]],
];
export function voicingPcs(frets, tuning = STD) {
  return [...new Set(frets.map((f, i) => (f == null ? null : mod(tuning[i] + f, 12))).filter((x) => x != null))].sort((a, b) => a - b);
}
export function bassPc(frets, tuning = STD) {
  const i = frets.findIndex((f) => f != null);
  return mod(tuning[i] + frets[i], 12);
}
export function verifyVoicing(frets, rootPc, typeId, tuning = STD) {
  const want = chordPcs(rootPc, typeId).sort((a, b) => a - b);
  const got = voicingPcs(frets, tuning);
  return want.length === got.length && want.every((x, i) => x === got[i]) && bassPc(frets, tuning) === mod(rootPc, 12);
}
export function voicingsFor(rootPc, typeId) {
  const out = [];
  for (const [name, t, frets] of OPEN_CHORDS) if (parseNote(name).letter >= 0 && notePc(parseNote(name)) === mod(rootPc, 12) && t === typeId) out.push({ name: 'คอร์ดเปิด (Open)', frets, open: true });
  for (const [name, rs, off] of VOICING_TEMPLATES[typeId] || []) {
    const minOff = Math.min(...off.filter((x) => x != null));
    let r = mod(rootPc - STD[6 - rs], 12);
    while (r + minOff < 0) r += 12;
    const frets = off.map((x) => (x == null ? null : r + x));
    if (out.some((v) => v.frets.join() === frets.join())) {
      // already listed as open chord; also offer octave-up barre version
      const up = off.map((x) => (x == null ? null : r + 12 + x));
      out.push({ name: name + ' (ออกเทฟบน)', frets: up, shape: name, rootString: rs });
    } else out.push({ name, frets, shape: name, rootString: rs, barre: minOff === 0 && r > 0 && off.filter((x) => x === 0).length >= 2 ? r : null });
  }
  return out.filter((v) => Math.max(...v.frets.filter((f) => f != null)) <= 22 && verifyVoicing(v.frets, rootPc, typeId));
}

// ---------- seeded RNG ----------
export function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
export function shuffle(r, arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
