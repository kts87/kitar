// Automated accuracy tests for the guitar theory engine. Run: node test/test.mjs
import * as T from '../www/js/theory.js';
import * as P from '../www/js/practice.js';
import { SCALE_INFO, TECHNIQUES } from '../www/js/content.js';
import * as LY from '../www/js/layout.js';
import * as IN from '../www/js/inlays.js';

let pass = 0, fail = 0; const fails = [];
const ok = (cond, msg) => { if (cond) pass++; else { fail++; fails.push(msg); } };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const sect = (n) => console.log('▸ ' + n);
const N = T.noteName, pn = T.parseNote;
import { makeRound, grade, summary } from '../www/js/trainer.js';
import { readFileSync } from 'node:fs';

sect('Guided scale training');
const exercise = T.scalePositions(T.STD,9,'minpent')[0].notes;
const run = makeRound(exercise,'both');
eq(run.targets.length,23,'ascending and descending share highest note');
eq(run.targets[0],run.targets.at(-1),'return to start');
eq(makeRound(exercise,'down').targets[0],exercise.at(-1),'descending start');
eq(grade(run,45+12),'miss','same pitch class in wrong octave');
eq(run.index,0,'wait on miss');
eq(grade(run,45,.091),'offbeat','correct note outside timing window');
for (const target of run.targets.slice(1)) grade(run,target.midi,.04);
eq(summary(run),{accuracy:96,rhythm:96,advance:true},'advance after a passing round');
eq(grade(run,45),undefined,'ignore events after completion');
const untimed = makeRound(exercise,'up');
for (const target of untimed.targets) grade(untimed,target.midi);
eq(summary(untimed),{accuracy:100,rhythm:null,advance:false},'untimed practice does not increase BPM');
for(const id of ['ionian','majpent','minpent','blues','harmmin']){
  for(let root=0;root<12;root++){
    for(const shape of T.scalePositions(T.STD,root,id)){
      const {targets}=makeRound(shape.notes,'up');
      ok(targets.every(n=>n.midi===T.midiAt(T.STD,n.s,n.f)),id+' matches target pitches');
    }
  }
}
sect('Guitar sound banks');
for(const tone of ['acoustic','clean','crunch','distortion']){
  const clips=JSON.parse(readFileSync(new URL('../www/tones/'+tone+'.json',import.meta.url),'utf8'));
  for(let midi=33;midi<=93;midi+=3){
    const clip=Buffer.from(clips[midi],'base64');
    ok(clip.length>4000 && clip[0]===255 && (clip[1]&224)===224,tone+' MP3 '+midi);
  }
}
import { findGrip, grips, strokes } from '../www/js/grip.js';
sect('Chord hand and playback');
const libraryShapes = new Set(T.CHORD_TYPES.filter(t=>!t.hidden).flatMap(t=>
  Array.from({length:12},(_,root)=>T.voicingsFor(root,t.id).map(v=>JSON.stringify(v.frets))).flat()));
eq(grips.length,21,'supported hand shapes');
for (const g of grips) {
  ok(libraryShapes.has(JSON.stringify(g.frets)),g.name+' appears in chord library');
  eq(findGrip(g.frets).name,g.name,'unique hand pose');
  eq(g.fingers.length,6,'six finger assignments');
  const pressed = new Map();
  g.frets.forEach((f,i)=>{
    const k=g.fingers[i];
    if (!f) return eq(k,f,'open or muted string');
    ok(Number.isInteger(k) && k>=1 && k<=4,'valid finger');
    if (pressed.has(k)) eq(f,pressed.get(k),'barre stays on one fret');
    pressed.set(k,f);
  });
}
for (const [root,midis,fingers] of [[0,[48,52,55,60,64],[null,3,2,0,1,0]],[5,[41,48,53,57,60,65],[1,3,4,2,1,1]]]) {
  const { frets } = T.voicingsFor(root,'maj')[0];
  eq(findGrip(frets).fingers,fingers,'finger map');
  eq(strokes(frets).map(n=>n.midi),midis,'downstroke pitches');
  eq(strokes(frets,'up').map(n=>n.midi),[...midis].reverse(),'upstroke pitches');
  eq(strokes(frets,'slow').map(n=>n.string),midis.map((_,i)=>midis.length-i),'physical strings');
}
ok(!findGrip(T.voicingsFor(0,'maj')[1].frets),'higher C uses diagram only');

sect('Fretboard (standard tuning)');
const std = T.STD;
eq(std.map((m) => T.midiName(m)), ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'], 'open strings');
eq(T.pcName(T.pcAt(std, 6, 5)), 'A', 'string 6 fret 5');
eq(T.pcName(T.pcAt(std, 3, 2)), 'A', 'string 3 fret 2');
eq(T.pcName(T.pcAt(std, 2, 1)), 'C', 'string 2 fret 1');
eq(T.pcName(T.pcAt(std, 5, 3)), 'C', 'string 5 fret 3');
eq(T.pcName(T.pcAt(std, 4, 7)), 'A', 'string 4 fret 7');
eq(T.pcName(T.pcAt(std, 1, 3)), 'G', 'string 1 fret 3');
eq(T.pcName(T.pcAt(std, 6, 8)), 'C', 'string 6 fret 8');
eq(T.pcName(T.pcAt(std, 2, 3), true), 'D', 'string 2 fret 3');
eq(T.pcName(T.pcAt(std, 3, 3), true), 'Bb', 'string 3 fret 3 (flat)');
for (let s = 1; s <= 6; s++) { eq(T.pcAt(std, s, 12), T.pcAt(std, s, 0), `string ${s} fret 12 = open`); eq(T.pcAt(std, s, 24), T.pcAt(std, s, 0), `string ${s} fret 24 = open`); eq(T.midiAt(std, s, 12) - T.midiAt(std, s, 0), 12, `string ${s} fret 12 one octave`); }
// unison relationships of standard tuning (5th fret = next string, except G string 4th fret = B)
for (const s of [6, 5, 4, 2]) eq(T.midiAt(std, s, 5), T.midiAt(std, s - 1, 0), `string ${s} fret 5 = string ${s - 1} open`);
eq(T.midiAt(std, 3, 4), T.midiAt(std, 2, 0), 'string 3 fret 4 = B open');
ok(Math.abs(T.midiToFreq(69) - 440) < 1e-9, 'A4 = 440');
ok(Math.abs(T.midiToFreq(40) - 82.4069) < 1e-3, 'E2 = 82.41 Hz');
ok(Math.abs(T.midiToFreq(T.midiAt(std, 1, 5)) - 440) < 1e-9, 'string 1 fret 5 = A4 440Hz');
eq(T.FRET_MARKERS, [3, 5, 7, 9, 12, 15, 17, 19, 21, 24], 'fret markers');
// alternate tunings recompute
const tun = (id) => T.TUNING_BY_ID[id].midi;
eq(tun('dropd').map((m) => T.midiName(m)), ['D2', 'A2', 'D3', 'G3', 'B3', 'E4'], 'Drop D');
eq(tun('eb').map((m) => T.midiName(m, true)), ['Eb2', 'Ab2', 'Db3', 'Gb3', 'Bb3', 'Eb4'], 'Eb standard');
eq(tun('dstd').map((m) => T.midiName(m)), ['D2', 'G2', 'C3', 'F3', 'A3', 'D4'], 'D standard');
eq(tun('dropc').map((m) => T.midiName(m)), ['C2', 'G2', 'C3', 'F3', 'A3', 'D4'], 'Drop C');
eq(tun('openg').map((m) => T.midiName(m)), ['D2', 'G2', 'D3', 'G3', 'B3', 'D4'], 'Open G');
eq(tun('dadgad').map((m) => T.midiName(m)), ['D2', 'A2', 'D3', 'G3', 'A3', 'D4'], 'DADGAD');
eq(T.pcName(T.pcAt(tun('dropd'), 6, 7)), 'A', 'Drop D string 6 fret 7 = A');
eq(T.pcName(T.pcAt(tun('dadgad'), 2, 2)), 'B', 'DADGAD string 2 fret 2 = B');

sect('Scale spellings – 12 keys × major / natural minor / harmonic minor / melodic minor');
const KNOWN = {
  'C ionian': 'C D E F G A B', 'G ionian': 'G A B C D E F#', 'D ionian': 'D E F# G A B C#', 'A ionian': 'A B C# D E F# G#', 'E ionian': 'E F# G# A B C# D#', 'B ionian': 'B C# D# E F# G# A#',
  'F# ionian': 'F# G# A# B C# D# E#', 'Gb ionian': 'Gb Ab Bb Cb Db Eb F', 'Db ionian': 'Db Eb F Gb Ab Bb C', 'Ab ionian': 'Ab Bb C Db Eb F G', 'Eb ionian': 'Eb F G Ab Bb C D', 'Bb ionian': 'Bb C D Eb F G A', 'F ionian': 'F G A Bb C D E',
  'A aeolian': 'A B C D E F G', 'E aeolian': 'E F# G A B C D', 'B aeolian': 'B C# D E F# G A', 'F# aeolian': 'F# G# A B C# D E', 'C# aeolian': 'C# D# E F# G# A B', 'G# aeolian': 'G# A# B C# D# E F#', 'D# aeolian': 'D# E# F# G# A# B C#',
  'Eb aeolian': 'Eb F Gb Ab Bb Cb Db', 'Bb aeolian': 'Bb C Db Eb F Gb Ab', 'F aeolian': 'F G Ab Bb C Db Eb', 'C aeolian': 'C D Eb F G Ab Bb', 'G aeolian': 'G A Bb C D Eb F', 'D aeolian': 'D E F G A Bb C',
  'A harmmin': 'A B C D E F G#', 'E harmmin': 'E F# G A B C D#', 'C harmmin': 'C D Eb F G Ab B', 'G# harmmin': 'G# A# B C# D# E Fx', 'D harmmin': 'D E F G A Bb C#', 'F harmmin': 'F G Ab Bb C Db E',
  'A melmin': 'A B C D E F# G#', 'C melmin': 'C D Eb F G A B', 'Eb melmin': 'Eb F Gb Ab Bb C D', 'F# melmin': 'F# G# A B C# D# E#',
};
for (const [k, v] of Object.entries(KNOWN)) { const [r, id] = k.split(' '); eq(T.spellScale(pn(r), id).map(N).join(' '), v, `spell ${k}`); }
const MAJOR_EXPECTED_ROOT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const MINOR_EXPECTED_ROOT = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
for (let p = 0; p < 12; p++) {
  eq(N(T.bestRoot(p, 'ionian')), MAJOR_EXPECTED_ROOT[p], `best major key spelling pc ${p}`);
  eq(N(T.bestRoot(p, 'aeolian')), MINOR_EXPECTED_ROOT[p], `best minor key spelling pc ${p}`);
  for (const id of ['ionian', 'aeolian', 'harmmin', 'melmin', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'locrian', 'phrygdom', 'lyddom', 'altered', 'locrian2']) {
    for (const flats of [false, true]) {
      const root = T.bestRoot(p, id, flats);
      const notes = T.spellScale(root, id);
      const letters = notes.map((n) => n.letter);
      ok(new Set(letters).size === 7, `${N(root)} ${id}: each letter once (${notes.map(N).join(' ')})`);
      eq(notes.map(T.notePc), T.scalePcs(p, id), `${N(root)} ${id}: pitch classes`);
      if (['ionian', 'aeolian', 'harmmin', 'melmin'].includes(id)) {
        const accs = notes.map((n) => n.acc);
        ok(accs.every((a) => Math.abs(a) <= 1) || (id === 'harmmin' && accs.filter((a) => a === 2).length <= 1), `${N(root)} ${id}: sane accidentals (${notes.map(N).join(' ')})`);
        if (id === 'ionian' || id === 'aeolian') ok(!(accs.some((a) => a > 0) && accs.some((a) => a < 0)), `${N(root)} ${id}: no mixed sharps & flats`);
      }
    }
  }
}
// step pattern of major = W W H W W W H, minor = W H W W H W W
eq(T.scaleSemis('ionian').map((x, i, a) => (a[i + 1] ?? 12) - x), [2, 2, 1, 2, 2, 2, 1], 'major steps');
eq(T.scaleSemis('aeolian').map((x, i, a) => (a[i + 1] ?? 12) - x), [2, 1, 2, 2, 1, 2, 2], 'minor steps');
// modes are rotations of their parent
for (const s of T.SCALES.filter((x) => x.parent)) {
  const [par, k] = s.parent; const ps = T.scaleSemis(par);
  const rot = ps.map((_, i) => T.mod(ps[(i + k) % 7] - ps[k], 12));
  eq(T.scaleSemis(s.id), rot, `${s.id} is mode ${k + 1} of ${par}`);
}
eq(T.spellScale(pn('C'), 'minpent').map(N).join(' '), 'C Eb F G Bb', 'C minor pentatonic');
eq(T.spellScale(pn('A'), 'minpent').map(N).join(' '), 'A C D E G', 'A minor pentatonic');
eq(T.spellScale(pn('G'), 'majpent').map(N).join(' '), 'G A B D E', 'G major pentatonic');
eq(T.spellScale(pn('A'), 'blues').map(N).join(' '), 'A C D Eb E G', 'A blues');
eq(T.spellScale(pn('C'), 'majblues').map(N).join(' '), 'C D Eb E G A', 'C major blues');
eq(T.spellScale(pn('E'), 'phrygdom').map(N).join(' '), 'E F G# A B C D', 'E phrygian dominant');
eq(T.spellScale(pn('G'), 'altered').map(N).join(' '), 'G Ab Bb Cb Db Eb F', 'G altered');
eq(T.scalePcs(7, 'altered'), T.scalePcs(8, 'melmin').slice(6).concat(T.scalePcs(8, 'melmin').slice(0, 6)), 'G altered = Ab melodic minor');
eq(T.spellScale(pn('F'), 'lyddom').map(N).join(' '), 'F G A B C D Eb', 'F lydian dominant');
eq(T.spellScale(pn('C'), 'wholetone').map(N).join(' '), 'C D E F# G# Bb', 'C whole tone');
eq(T.spellScale(pn('C'), 'dimhw').map(T.notePc), [0, 1, 3, 4, 6, 7, 9, 10], 'C dim half-whole pcs');
eq(T.spellScale(pn('C'), 'dimwh').map(T.notePc), [0, 2, 3, 5, 6, 8, 9, 11], 'C dim whole-half pcs');
eq(T.scaleSemis('chromatic'), [...Array(12).keys()], 'chromatic');
for (const s of T.SCALES) { ok(SCALE_INFO[s.id] && SCALE_INFO[s.id].mood && SCALE_INFO[s.id].usage, `info text for ${s.id}`); ok(new Set(T.scaleSemis(s.id)).size === s.formula.length && T.scaleSemis(s.id).every((x, i, a) => i === 0 || x > a[i - 1]), `${s.id} formula strictly ascending`); }
for (const s of T.SCALES) for (const q of SCALE_INFO[s.id].fits) { const pcs = T.chordPcs(0, q); const sp = T.scalePcs(0, s.id); ok(pcs.every((p) => sp.includes(p)) || (['minpent', 'blues', 'majpent'].includes(s.id) && ['7', 'add9'].includes(q)), `chord ${q} fits inside ${s.id}`); }

sect('Diatonic chord qualities');
const qual = (r, id, sev) => T.diatonicChords(pn(r), id, sev).map((c) => c.quality);
for (let p = 0; p < 12; p++) {
  const r = T.bestRoot(p, 'ionian'), rm = T.bestRoot(p, 'aeolian');
  eq(T.diatonicChords(r, 'ionian').map((c) => c.quality), ['maj', 'min', 'min', 'maj', 'maj', 'min', 'dim'], `major triads ${N(r)}`);
  eq(T.diatonicChords(r, 'ionian', true).map((c) => c.quality), ['maj7', 'm7', 'm7', 'maj7', '7', 'm7', 'm7b5'], `major 7ths ${N(r)}`);
  eq(T.diatonicChords(rm, 'aeolian').map((c) => c.quality), ['min', 'dim', 'maj', 'min', 'min', 'maj', 'maj'], `minor triads ${N(rm)}`);
  eq(T.diatonicChords(rm, 'aeolian', true).map((c) => c.quality), ['m7', 'm7b5', 'maj7', 'm7', 'm7', 'maj7', '7'], `minor 7ths ${N(rm)}`);
  eq(T.diatonicChords(rm, 'harmmin').map((c) => c.quality), ['min', 'dim', 'aug', 'min', 'maj', 'maj', 'dim'], `harm minor triads ${N(rm)}`);
  eq(T.diatonicChords(rm, 'harmmin', true).map((c) => c.quality), ['mMaj7', 'm7b5', 'maj7#5', 'm7', '7', 'maj7', 'dim7'], `harm minor 7ths ${N(rm)}`);
  eq(T.diatonicChords(rm, 'melmin', true).map((c) => c.quality), ['mMaj7', 'm7', 'maj7#5', '7', '7', 'm7b5', 'm7b5'], `mel minor 7ths ${N(rm)}`);
}
eq(T.diatonicChords(pn('C'), 'ionian').map((c) => c.symbol), ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim'], 'C major chords');
eq(T.diatonicChords(pn('C'), 'ionian').map((c) => c.roman), ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'], 'roman numerals major');
eq(T.diatonicChords(pn('A'), 'aeolian').map((c) => c.roman), ['i', 'ii°', 'bIII', 'iv', 'v', 'bVI', 'bVII'], 'roman numerals minor');
eq(T.diatonicChords(pn('G'), 'ionian', true).map((c) => c.symbol), ['Gmaj7', 'Am7', 'Bm7', 'Cmaj7', 'D7', 'Em7', 'F#m7b5'], 'G major 7ths');
eq(T.diatonicChords(pn('F'), 'ionian').map((c) => c.symbol), ['F', 'Gm', 'Am', 'Bb', 'C', 'Dm', 'Edim'], 'F major chords (Bb not A#)');
eq(T.diatonicChords(pn('E'), 'harmmin').map((c) => c.symbol), ['Em', 'F#dim', 'Gaug', 'Am', 'B', 'C', 'D#dim'], 'E harmonic minor chords');
eq(T.diatonicChords(pn('C'), 'ionian').map((c) => c.fn), ['T', 'SD', 'T', 'SD', 'D', 'T', 'D'], 'functions');
const prog = (id, r) => T.realizeProgression(T.PROGRESSIONS.find((p) => p.id === id), pn(r)).map((c) => c.symbol).join(' ');
eq(prog('I-V-vi-IV', 'G'), 'G D Em C', 'I-V-vi-IV in G');
eq(prog('I-IV-V', 'E'), 'E A B', 'I-IV-V in E');
eq(prog('ii-V-I', 'C'), 'Dm7 G7 Cmaj7', 'ii-V-I in C');
eq(prog('ii-V-I', 'Bb'), 'Cm7 F7 Bbmaj7', 'ii-V-I in Bb');
eq(prog('12bar', 'A'), 'A7 A7 A7 A7 D7 D7 A7 A7 E7 D7 A7 E7', '12-bar in A');
eq(prog('vi-IV-I-V', 'C'), 'Am F C G', 'vi-IV-I-V in C');
eq(prog('i-bVII-bVI-bVII', 'A'), 'Am G F G', 'i-bVII-bVI-bVII in A');
eq(prog('i-bVII-bVI-bVII', 'E'), 'Em D C D', 'i-bVII-bVI-bVII in E');
eq(prog('andalusian', 'A'), 'Am G F E', 'Andalusian in A');
eq(prog('minor-ii-V-i', 'C'), 'Dm7b5 G7 Cm', 'minor ii-V-i in C');
// progression chords are diatonic (except V in Andalusian / minor ii-V-i which come from harmonic minor; 12-bar uses dominant 7ths)
for (const p of T.PROGRESSIONS.filter((x) => !['12bar', 'andalusian', 'minor-ii-V-i'].includes(x.id))) {
  const key = p.mode === 'minor' ? 'aeolian' : 'ionian';
  for (let k = 0; k < 12; k++) { const r = T.bestRoot(k, key); const sp = T.scalePcs(k, key); for (const c of T.realizeProgression(p, r)) ok(T.chordPcs(T.notePc(c.root), c.quality).every((x) => sp.includes(x)), `${p.id} in ${N(r)}: ${c.symbol} diatonic`); }
}
// circle of fifths
const cof = T.circleOfFifths();
eq(cof.map((k) => N(k.major[0])), ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'], 'circle of fifths majors');
eq(cof.map((k) => N(k.minor)), ['A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'Bb', 'F', 'C', 'G', 'D'], 'circle relative minors');
eq(cof.map((k) => k.sig.sharps - k.sig.flats), [0, 1, 2, 3, 4, 5, 6, -5, -4, -3, -2, -1], 'key signatures');
eq(N(T.relativeMinor(pn('Eb'))), 'C', 'relative minor of Eb');
eq(N(T.relativeMajor(pn('F#'))), 'A', 'relative major of F#m');

sect('Intervals');
eq(T.intervalBetween(pn('C'), pn('E')).short, 'M3', 'C-E M3'); eq(T.intervalBetween(pn('C'), pn('Eb')).short, 'm3', 'C-Eb m3');
eq(T.intervalBetween(pn('C'), pn('F#')).short, 'A4', 'C-F# A4'); eq(T.intervalBetween(pn('C'), pn('Gb')).short, 'd5', 'C-Gb d5');
eq(T.intervalBetween(pn('E'), pn('C')).short, 'm6', 'E-C m6'); eq(T.intervalBetween(pn('B'), pn('F')).short, 'd5', 'B-F d5');
eq(T.intervalBetween(pn('F'), pn('B')).short, 'A4', 'F-B A4'); eq(T.intervalBetween(pn('D'), pn('C#')).short, 'M7', 'D-C# M7');
eq(T.INTERVALS.map((i) => i.semis), [...Array(13).keys()], 'interval table semitones');
for (const iv of T.INTERVALS) if (!iv.deg.includes('/')) eq(T.intervalSemis(iv.deg === '8' ? '8' : iv.deg), iv.semis, `interval ${iv.short} semitones`);

sect('Chord spelling & voicings');
eq(T.spellChord(pn('C'), 'maj').map(N), ['C', 'E', 'G'], 'C'); eq(T.spellChord(pn('F#'), 'm7b5').map(N), ['F#', 'A', 'C', 'E'], 'F#m7b5');
eq(T.spellChord(pn('Bb'), '7').map(N), ['Bb', 'D', 'F', 'Ab'], 'Bb7'); eq(T.spellChord(pn('B'), 'dim7').map(N), ['B', 'D', 'F', 'Ab'], 'Bdim7');
eq(T.spellChord(pn('G'), '9').map(N), ['G', 'B', 'D', 'F', 'A'], 'G9'); eq(T.spellChord(pn('A'), 'aug').map(N), ['A', 'C#', 'E#'], 'Aaug');
eq(T.spellChord(pn('D'), 'sus4').map(N), ['D', 'G', 'A'], 'Dsus4'); eq(T.spellChord(pn('C'), 'add9').map(N), ['C', 'E', 'G', 'D'], 'Cadd9');
eq(T.spellChord(pn('E'), '5').map(N), ['E', 'B'], 'E5');
for (const [r, q, frets] of T.OPEN_CHORDS) ok(T.verifyVoicing(frets, T.notePc(pn(r)), q), `open ${r}${q} [${frets.map((f) => f ?? 'x')}] notes = chord`);
let nv = 0;
for (const ct of T.CHORD_TYPES.filter((c) => !c.hidden)) {
  ok((T.VOICING_TEMPLATES[ct.id] || []).length >= 2, `${ct.id} has movable shapes`);
  for (let p = 0; p < 12; p++) {
    // every template (not only the filtered output) must produce exactly the chord tones with root in bass
    for (const [name, rs, off] of T.VOICING_TEMPLATES[ct.id]) {
      let r = T.mod(p - T.STD[6 - rs], 12); const mn = Math.min(...off.filter((x) => x != null)); while (r + mn < 0) r += 12;
      const frets = off.map((x) => (x == null ? null : r + x));
      ok(T.verifyVoicing(frets, p, ct.id), `${T.pcName(p)}${ct.sym} ${name} [${frets.map((f) => f ?? 'x')}]`);
    }
    const vs = T.voicingsFor(p, ct.id);
    ok(vs.length >= 2, `${T.pcName(p)}${ct.sym}: at least 2 voicings`);
    for (const v of vs) { nv++; ok(T.verifyVoicing(v.frets, p, ct.id), `voicing ${T.pcName(p)}${ct.sym} ${v.name}`); ok(v.frets.filter((f) => f != null).every((f) => f >= 0 && f <= 22), 'fret range'); const used = v.frets.filter((f) => f != null && f > 0); ok(!used.length || Math.max(...used) - Math.min(...used) <= 4, `${T.pcName(p)}${ct.sym} ${v.name} playable span`); }
  }
}
console.log(`  (${nv} transposed voicings verified)`);
// voicing pitch set computed independently from fretboard
eq(T.voicingPcs([null, 3, 2, 0, 1, 0]).map((p) => T.pcName(p)), ['C', 'E', 'G'], 'x32010 = C E G');
eq(T.voicingPcs([3, 2, 0, 0, 0, 3]).map((p) => T.pcName(p)), ['D', 'G', 'B'], '320003 = G B D');

sect('Scale positions');
const box1 = T.scalePositions(std, 9, 'minpent')[0].notes.map((n) => `${n.s}:${n.f}`).join(' ');
eq(box1, '6:5 6:8 5:5 5:7 4:5 4:7 3:5 3:7 2:5 2:8 1:5 1:8', 'A minor pentatonic box 1');
eq(T.scalePositions(std, 9, 'minpent')[1].notes.map((n) => `${n.s}:${n.f}`).join(' '), '6:8 6:10 5:7 5:10 4:7 4:10 3:7 3:9 2:8 2:10 1:8 1:10', 'A minor pentatonic box 2');
eq(T.scalePositions(std, 7, 'ionian')[0].notes.map((n) => `${n.s}:${n.f}`).join(' '), '6:3 6:5 6:7 5:3 5:5 5:7 4:4 4:5 4:7 3:4 3:5 3:7 2:5 2:7 2:8 1:5 1:7 1:8', 'G major 3NPS #1');
for (const tid of T.TUNINGS.map((t) => t.id)) for (const id of T.SCALES.map((s) => s.id)) for (let p = 0; p < 12; p++) {
  const tu = tun(tid), pcs = T.scalePcs(p, id), pos = T.scalePositions(tu, p, id);
  ok(pos.length >= 4, `${tid} ${id} has positions`);
  for (const ps of pos) { ok(ps.notes.every((n) => pcs.includes(T.pcAt(tu, n.s, n.f)) && n.f >= 0 && n.f <= 24), `${tid} ${T.pcName(p)} ${id} ${ps.label}: notes in scale & range`); ok(ps.notes.every((n) => T.mod(T.midiAt(tu, n.s, n.f) - p, 12) === T.intervalSemis(n.deg) % 12), `${tid} ${id} degree labels`); }
  const L = T.SCALE_BY_ID[id].formula.length;
  if (L === 5 || L === 7) { for (const ps of pos) { const m = ps.notes.map((n) => n.midi); ok(m.every((x, i) => i === 0 || x > m[i - 1]), `${tid} ${id} ascending pattern`); ok(new Set(m.map((x) => T.mod(x, 12))).size === L, `${tid} ${id} pattern covers all degrees`); } }
}

sect('Pitch detection & pitch-to-note mapping');
eq(T.freqToNote(440).label, 'A4', '440 Hz → A4'); eq(T.freqToNote(82.41).label, 'E2', '82.41 → E2'); eq(T.freqToNote(329.63).label, 'E4', '329.63 → E4');
eq(T.freqToNote(261.63).label, 'C4', '261.63 → C4'); eq(T.freqToNote(466.16, true).label, 'Bb4', '466.16 → Bb4'); eq(T.freqToNote(450).cents, 39, '450 Hz = A4 +39¢');
eq(T.freqToNote(65.41).label, 'C2', 'Drop C low string 65.41 → C2');
const sr = 48000;
const synth = (f, kind, len = 2048) => { const b = new Float32Array(len); for (let i = 0; i < len; i++) { const t = i / sr; b[i] = kind === 'saw' ? [1, 2, 3, 4, 5, 6].reduce((a, h) => a + Math.sin(2 * Math.PI * f * h * t) / h, 0) * 0.3 : 0.5 * Math.sin(2 * Math.PI * f * t); } return b; };
for (const s of [6, 5, 4, 3, 2, 1]) for (const fr of [0, 5, 12]) {
  const m = T.midiAt(std, s, fr), f = T.midiToFreq(m);
  for (const kind of ['sine', 'saw']) { const d = P.detectPitch(synth(f, kind), sr); ok(Math.abs(1200 * Math.log2(d / f)) < 10, `YIN ${kind} s${s}f${fr} ${f.toFixed(1)}Hz → ${d.toFixed(1)}`); ok(T.freqToNote(d).midi === m, `detected ${T.midiName(m)}`); ok(P.matchesMidi(d, m), 'matchesMidi'); }
}
// Karplus-Strong synth used in the app produces the right pitch after playbackRate correction
for (const m of [40, 45, 50, 55, 59, 64, 76, 88]) { const f = T.midiToFreq(m); const r = P.ksRender(f, sr, 8192); const d = P.detectPitch(r.data.slice(2048, 4096), sr); ok(Math.abs(1200 * Math.log2((d * r.rate) / f)) < 5, `KS synth ${T.midiName(m)} accurate (${(d * r.rate).toFixed(2)} vs ${f.toFixed(2)})`); }
ok(P.detectPitch(new Float32Array(2048), sr) === -1, 'silence → no pitch');
ok(!P.matchesMidi(T.midiToFreq(61), 60), 'C# ≠ C'); ok(P.matchesMidi(T.midiToFreq(72), 60), 'octave tolerated'); ok(!P.matchesMidi(T.midiToFreq(60) * Math.pow(2, 50 / 1200), 60), '+50¢ rejected'); ok(P.matchesMidi(T.midiToFreq(60) * Math.pow(2, 30 / 1200), 60), '+30¢ accepted');
ok(P.matchesPcs(T.midiToFreq(64), [0, 4, 7]), 'E in C chord'); ok(!P.matchesPcs(T.midiToFreq(65), [0, 4, 7]), 'F not in C chord');

sect('Play-along exercises');
for (const e of P.EXERCISES) for (let k = 0; k < 12; k++) {
  const x = P.buildExercise(e.id, { keyPc: k, box: k % 5, pos: 1 + (k % 8) });
  ok(x.events.length > 0, `${e.id} events`);
  for (const ev of x.events) {
    ok(ev.beats > 0, 'beats');
    for (const n of ev.notes) { ok(n.f >= 0 && n.f <= 24, `${e.id} fret range`); ok(n.midi === T.midiAt(std, n.s, n.f) + (ev.bend || 0), `${e.id} midi matches fret (+bend)`); }
    if (ev.chord) ok(T.voicingPcs(ev.frets).every((p) => ev.pcs.includes(p)), `${e.id} chord voicing ${ev.chord}`);
  }
  if (e.id === 'pent') { const pcs = T.scalePcs(k, 'minpent'); ok(x.events.every((ev) => pcs.includes(T.mod(ev.notes[0].midi, 12))), 'pent notes in scale'); }
  if (e.id === 'major3') { const pcs = T.scalePcs(k, 'ionian'); ok(x.events.every((ev) => pcs.includes(T.mod(ev.notes[0].midi, 12))), 'major3 notes in scale'); }
  if (e.id === 'bend') { const pcs = T.scalePcs(k, 'minpent'); ok(x.events.filter((ev) => ev.bend === 2).every((ev) => pcs.includes(T.mod(ev.notes[0].midi, 12))), 'full-bend targets land on scale tones'); }
}

sect('Quiz answer generators');
const r = T.rng(12345);
for (let i = 0; i < 400; i++) {
  const q1 = P.genQuestion('fretnote', r); ok(q1.answer.split('/').includes(T.pcName(T.pcAt(std, q1.s, q1.f))) || q1.answer.split('/').includes(T.pcName(T.pcAt(std, q1.s, q1.f), true)), 'fretnote answer'); ok(q1.options.includes(q1.answer) && new Set(q1.options).size === q1.options.length, 'fretnote options');
  const q2 = P.genQuestion('findnote', r); ok(q2.answer.every((p) => T.pcAt(std, p.s, p.f) === q2.pc) && q2.answer.length === [...Array(6)].reduce((a, _, si) => a + [...Array(13).keys()].filter((f) => T.pcAt(std, si + 1, f) === q2.pc).length, 0), 'findnote positions complete');
  const q3 = P.genQuestion('interval', r); ok(T.mod(T.notePc(q3.top) - T.notePc(q3.root), 12) === q3.semis % 12 && q3.answer.startsWith(T.INTERVALS[q3.semis].short), 'interval answer'); ok(q3.options.includes(q3.answer), 'interval options');
  const ib = T.intervalBetween(q3.root, q3.top); ok(q3.semis === 12 || ib.semis === q3.semis, 'interval via letter math agrees');
  const q4 = P.genQuestion('spelling', r); const sp = T.spellScale(q4.root, q4.scale).map(N); ok(sp[q4.degree - 1] === q4.answer && q4.options.includes(q4.answer) && new Set(q4.options).size === q4.options.length, 'spelling answer'); ok(new Set(sp.map((x) => x[0])).size === 7, 'spelling letters unique');
  const q5 = P.genQuestion('diatonic', r); ok(q5.options.includes(q5.answer) && q5.chord.symbol === q5.answer, 'diatonic answer'); ok(T.qualityFromNotes(q5.chord.notes) === q5.chord.quality, 'diatonic quality recomputed');
  const q6 = P.genQuestion('earint', r); ok(q6.midis[1] - q6.midis[0] === q6.semis && q6.answer.startsWith(T.INTERVALS[q6.semis].short), 'ear interval');
  const q7 = P.genQuestion('earchord', r); ok(JSON.stringify(q7.midis.map((m) => m - q7.midis[0])) === JSON.stringify(T.CHORD_BY_ID[q7.quality].formula.map(T.intervalSemis)), 'ear chord');
}
eq(P.genQuestion('fretnote', T.rng(1)), P.genQuestion('fretnote', T.rng(1)), 'quiz deterministic with seed');

sect('Daily homework');
for (const lv of ['beginner', 'intermediate', 'advanced']) for (const m of [20, 30, 45, 60]) {
  const a = P.generateHomework('2026-10-23', lv, m), b = P.generateHomework('2026-10-23', lv, m);
  eq(a, b, `homework deterministic ${lv} ${m}`);
  eq(a.items.reduce((s, x) => s + x.minutes, 0), m, `homework total minutes ${lv} ${m}`);
  ok(a.items.every((x) => x.minutes >= 3), 'each item ≥ 3 min');
  eq(a.items.map((x) => x.cat), ['วอร์มอัพ', 'เทคนิค', 'สเกล', 'ฝึกเล่นตาม', 'บททดสอบ'], 'homework mix');
  ok(a.items.every((x) => x.title && x.link.startsWith('#/')), 'items have links');
}
ok(JSON.stringify(P.generateHomework('2026-10-23', 'beginner', 30)) !== JSON.stringify(P.generateHomework('2026-10-24', 'beginner', 30)), 'different day → different homework');
eq(P.computeStreak(['2026-10-21', '2026-10-22', '2026-10-23'], '2026-10-23'), 3, 'streak 3');
eq(P.computeStreak(['2026-10-21', '2026-10-22'], '2026-10-23'), 2, 'streak continues until today ends');
eq(P.computeStreak(['2026-10-20', '2026-10-22'], '2026-10-23'), 1, 'streak broken');
eq(P.computeStreak([], '2026-10-23'), 0, 'no streak');

sect('Live mode: pitch → fret positions & scale classification');
eq(P.positionsOfMidi(std, 57), [{ s: 6, f: 17 }, { s: 5, f: 12 }, { s: 4, f: 7 }, { s: 3, f: 2 }], 'A3 positions (standard)');
eq(P.positionsOfMidi(std, 69), [{ s: 5, f: 24 }, { s: 4, f: 19 }, { s: 3, f: 14 }, { s: 2, f: 10 }, { s: 1, f: 5 }], 'A4 positions (standard)');
eq(P.positionsOfMidi(std, 40), [{ s: 6, f: 0 }], 'E2 only on open low E');
eq(P.positionsOfMidi(std, 64), [{ s: 6, f: 24 }, { s: 5, f: 19 }, { s: 4, f: 14 }, { s: 3, f: 9 }, { s: 2, f: 5 }, { s: 1, f: 0 }], 'E4 on all six strings');
eq(P.positionsOfMidi(std, 39), [], 'Eb2 below standard range');
eq(P.positionsOfMidi(tun('dropd'), 38), [{ s: 6, f: 0 }], 'D2 in Drop D');
eq(P.positionsOfMidi(std, 57, 0, 12), [{ s: 5, f: 12 }, { s: 4, f: 7 }, { s: 3, f: 2 }], 'A3 within frets 0–12');
eq(P.positionsOfMidi(std, 57, 5, 9), [{ s: 4, f: 7 }], 'A3 within frets 5–9');
for (const t of T.TUNINGS) for (let m = 30; m <= 95; m++) {
  const pos = P.positionsOfMidi(t.midi, m);
  ok(pos.every((p) => T.midiAt(t.midi, p.s, p.f) === m && p.f >= 0 && p.f <= 24), `${t.id} midi ${m}: exact pitch`);
  let brute = 0; for (let s = 1; s <= 6; s++) for (let f = 0; f <= 24; f++) if (T.midiAt(t.midi, s, f) === m) brute++;
  ok(pos.length === brute, `${t.id} midi ${m}: complete (${pos.length}/${brute})`);
  ok(pos.every((p) => !P.positionsOfMidi(t.midi, m + 12).some((q) => q.s === p.s && q.f === p.f)), 'octave not confused');
}
// frequency → positions end-to-end (with detector on generated audio)
for (const [s, f] of [[6, 5], [5, 7], [3, 2], [2, 1], [1, 12]]) {
  const m = T.midiAt(std, s, f); const d = P.detectPitch(synth(T.midiToFreq(m), 'saw'), sr); const mm = Math.round(T.freqToMidiFloat(d));
  ok(P.positionsOfMidi(std, mm).some((p) => p.s === s && p.f === f), `detected s${s}f${f} maps back to its own fret`);
}
eq(P.classifyNote(57, 9, 'minpent'), { inScale: true, degree: '1', isRoot: true }, 'A in A minor pent = root');
eq(P.classifyNote(60, 9, 'minpent'), { inScale: true, degree: 'b3', isRoot: false }, 'C in A minor pent = b3');
eq(P.classifyNote(63, 9, 'minpent'), { inScale: false, degree: 'b5', isRoot: false }, 'Eb outside A minor pent');
eq(P.classifyNote(63, 9, 'blues').inScale, true, 'Eb inside A blues');
eq(P.classifyNote(66, 0, 'lydian'), { inScale: true, degree: '#4', isRoot: false }, 'F# in C lydian = #4');
eq(P.classifyNote(61, 0, 'ionian'), { inScale: false, degree: 'b2', isRoot: false }, 'C# outside C major');
for (const sc of T.SCALES) for (let r = 0; r < 12; r++) for (let m = 40; m < 52; m++) {
  const c = P.classifyNote(m, r, sc.id); ok(c.inScale === T.scalePcs(r, sc.id).includes(T.mod(m, 12)), `classify ${sc.id}`);
  if (c.inScale) ok(T.mod(r + T.intervalSemis(c.degree), 12) === T.mod(m, 12), 'degree label correct');
}
{ const tr = new P.NoteTracker({ need: 2, release: 4 }); const A = 440, B = T.midiToFreq(71); const seq = [A, A, A, -1, A, B, B, B, -1, -1, -1, -1, -1, B, B];
  const onsets = seq.map((f) => tr.push(f).onset).map((o, i) => (o != null ? `${i}:${o}` : null)).filter(Boolean);
  eq(onsets, ['1:69', '6:71', '14:71'], 'note tracker onsets (debounce + re-attack after release)'); }

sect('Live layout geometry (landscape & portrait)');
for (const orient of ['landscape', 'portrait']) for (const [mn, mx] of [[0, 24], [0, 12], [5, 9], [12, 17]]) {
  const Lo = LY.liveLayout({ orient, minF: mn, maxF: mx });
  const pts = []; for (let s = 1; s <= 6; s++) for (let f = mn; f <= mx; f++) pts.push({ s, f, ...Lo.pos(s, f) });
  ok(pts.every((p) => p.x > 0 && p.y > 0 && p.x < Lo.W && p.y < Lo.H), `${orient} ${mn}-${mx}: all dots inside viewBox`);
  ok(new Set(pts.map((p) => p.x + ',' + p.y)).size === pts.length, `${orient} ${mn}-${mx}: unique coordinates`);
  const P0 = (s, f) => Lo.pos(s, f);
  if (orient === 'portrait') {
    ok(P0(6, mn).x < P0(5, mn).x && P0(2, mn).x < P0(1, mn).x, 'portrait: low E left, high E right');
    ok([1, 2, 3, 4, 5, 6].every((s) => P0(s, mn).y === P0(1, mn).y), 'portrait: a fret is a horizontal row');
    ok(P0(1, mx).y > P0(1, mn).y, 'portrait: higher frets further down (nut at top)');
    for (let f = mn; f < mx; f++) { const l = Lo.fretLine(f); ok(l.y1 === l.y2 && l.y1 > P0(1, f).y && l.y1 < P0(1, f + 1).y, 'portrait fret wire between frets'); }
    ok(Lo.H > Lo.W || mx - mn < 6, 'portrait neck is tall');
  } else {
    ok(P0(1, mn).y < P0(6, mn).y, 'landscape: high E on top'); ok(P0(1, mx).x > P0(1, mn).x, 'landscape: frets left→right');
    ok([1, 2, 3, 4, 5, 6].every((s) => P0(s, mn).x === P0(1, mn).x), 'landscape: a fret is a vertical column');
  }
  // the dot for every exact-pitch position exists in the drawn range
  for (let m = 40; m <= 88; m++) for (const p of P.positionsOfMidi(std, m, mn, mx)) { const c = Lo.pos(p.s, p.f); ok(c.x > 0 && c.y < Lo.H, 'pitch position drawable'); }
}
eq(LY.resolveOrient('auto', 390, 844), 'portrait', 'auto phone portrait'); eq(LY.resolveOrient('auto', 1180, 820), 'landscape', 'auto tablet landscape');
eq(LY.resolveOrient('landscape', 390, 844), 'landscape', 'forced landscape'); eq(LY.resolveOrient('portrait', 1440, 900), 'portrait', 'forced portrait');
{ const box = T.scalePositions(std, 9, 'minpent')[0].notes;
  eq(LY.liveRange({ minF: 0, maxF: 24, orient: 'portrait', boxNotes: box }), { minF: 4, maxF: 9 }, 'portrait zooms to A minor box 1 (frets 5–8 ±1)');
  eq(LY.liveRange({ minF: 0, maxF: 24, orient: 'landscape', boxNotes: box }), { minF: 0, maxF: 24 }, 'landscape keeps full range');
  eq(LY.liveRange({ minF: 0, maxF: 24, orient: 'portrait', boxNotes: null }), { minF: 0, maxF: 24 }, 'portrait whole neck');
  for (let r = 0; r < 12; r++) for (const id of ['minpent', 'ionian', 'blues']) for (const ps of T.scalePositions(std, r, id)) { const z = LY.liveRange({ minF: 0, maxF: 24, orient: 'portrait', boxNotes: ps.notes }); ok(ps.notes.every((n) => n.f >= z.minF && n.f <= z.maxF), `zoomed range contains whole box ${id} ${r}`); } }

sect('Live: flash every detected note');
{ const box = new Set(T.scalePositions(std, 9, 'minpent')[0].notes.map((n) => `${n.s}-${n.f}`));
  for (const t of T.TUNINGS) for (let m = 30; m <= 95; m++) {
    const all = P.flashPlan(t.midi, m, { all: true, minF: 5, maxF: 8, box, drawMin: 4, drawMax: 9 });
    eq(all.map((p) => `${p.s}:${p.f}`), P.positionsOfMidi(t.midi, m).map((p) => `${p.s}:${p.f}`), `${t.id} ${m}: all-flash covers whole neck`);
    ok(all.every((p) => T.midiAt(t.midi, p.s, p.f) === m), 'exact pitch');
    ok(all.every((p) => p.primary === (p.f >= 5 && p.f <= 8 && box.has(`${p.s}-${p.f}`))), 'primary = in range & box');
    ok(all.every((p) => p.drawn === (p.f >= 4 && p.f <= 9) && (p.drawn ? p.side === null : p.side === (p.f < 4 ? 'before' : 'after'))), 'drawn/side flags');
    const off = P.flashPlan(t.midi, m, { all: false, minF: 5, maxF: 8 });
    ok(off.every((p) => p.f >= 5 && p.f <= 8) && off.length === P.positionsOfMidi(t.midi, m, 5, 8).length, 'all-flash off keeps range behaviour');
    const gr = P.guitarRange(t.midi); ok((all.length > 0) === (m >= gr.lo && m <= gr.hi), `${t.id} ${m}: off-neck ⇔ no positions`);
  }
  // A3 (in scale root), Eb4 (out of scale), E2 (outside box 1)
  eq(P.flashPlan(std, 57, { box, minF: 0, maxF: 24 }).map((p) => `${p.s}:${p.f}${p.primary ? '*' : ''}`).join(' '), '6:17 5:12 4:7* 3:2', 'A3 flashes 4 places, box position primary');
  eq(P.flashPlan(std, 63, { box }).map((p) => `${p.s}:${p.f}`).join(' '), '6:23 5:18 4:13 3:8 2:4', 'Eb4 out-of-scale still flashes everywhere');
  eq(P.flashPlan(std, 40, { box, drawMin: 4, drawMax: 9 }), [{ s: 6, f: 0, inRange: true, inBox: false, primary: false, drawn: false, side: 'before' }], 'E2 outside zoomed box → edge indicator');
  eq(P.flashPlan(std, 39), [], 'Eb2 is off the neck in standard'); eq(P.guitarRange(std), { lo: 40, hi: 88 }, 'standard range E2–E6'); eq(P.guitarRange(tun('dropc')), { lo: 36, hi: 86 }, 'drop C range C2–D6'); }
{ // short notes: 2 frames (~33 ms at 60 fps) are enough; re-picking the same note re-triggers via level jump
  const tr = new P.NoteTracker(); const A = 440;
  eq([tr.push(A, 0.2).onset, tr.push(A, 0.2).onset], [null, 69], 'note confirmed after 2 readings');
  const lv = [0.15, 0.1, 0.06, 0.04, 0.03, 0.2, 0.18]; const on = lv.map((l) => tr.push(A, l).onset);
  eq(on, [null, null, null, null, null, 69, null], 're-attack of same note detected');
  const tr2 = new P.NoteTracker(); const seq = [-1, 440, 440, -1, -1, T.midiToFreq(72), T.midiToFreq(72), -1];
  eq(seq.map((f) => tr2.push(f, f > 0 ? 0.1 : 0.001).onset).filter((x) => x != null), [69, 72], 'two short notes ~33 ms each both caught'); }
{ const q = synth(T.midiToFreq(45), 'saw'); const k = 0.007 / P.rms(q); const qq = q.map((x) => x * k); ok(Math.round(T.freqToMidiFloat(P.detectPitch(qq, sr, { minRms: 0.005 }))) === 45, `quiet A2 (rms ${P.rms(qq).toFixed(4)}) detected with default gate 0.005`); }

sect('Inlays: placement & SVG sanitizer');
for (const orient of ['landscape', 'portrait']) for (const twelve of ['double', 'single', 'special']) for (const [mn, mx] of [[0, 24], [4, 9], [10, 13]]) {
  const Lo = LY.liveLayout({ orient, minF: mn, maxF: mx });
  const boxes = IN.liveInlayBoxes(Lo, { size: 1, twelve, minF: 5, maxF: 12 });
  const frets = T.FRET_MARKERS.filter((f) => f >= mn && f <= mx);
  eq([...new Set(boxes.map((b) => b.f))], frets, `${orient} ${twelve} ${mn}-${mx}: inlays exactly at marker frets in view`);
  for (const f of frets) {
    const bs = boxes.filter((b) => b.f === f), dbl = T.DOUBLE_MARKERS.includes(f) && twelve === 'double';
    eq(bs.length, dbl ? 2 : 1, `${orient} fret ${f} count (${twelve})`);
    const r = Lo.markerRect(f), cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    const cs = bs.map((b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 }));
    // centred in the fret cell along the neck; across the neck centred (single) or symmetric ±1 string gap (double)
    if (orient === 'portrait') { ok(cs.every((c) => Math.abs(c.y - cy) < 1e-9), 'portrait: centred in fret row'); ok(dbl ? Math.abs(cs[0].x + cs[1].x - 2 * cx) < 1e-9 && cs[1].x - cs[0].x === 116 : Math.abs(cs[0].x - cx) < 1e-9, 'portrait: across-neck position'); }
    else { ok(cs.every((c) => Math.abs(c.x - cx) < 1e-9), 'landscape: centred in fret column'); ok(dbl ? Math.abs(cs[0].y + cs[1].y - 2 * cy) < 1e-9 && cs[1].y - cs[0].y === 92 : Math.abs(cs[0].y - cy) < 1e-9, 'landscape: across-neck position'); }
    ok(bs.every((b) => b.x >= 0 && b.y >= 0 && b.x + b.w <= Lo.W && b.y + b.h <= Lo.H), `${orient} fret ${f}: inside board`);
    ok(bs.every((b) => b.oor === (f < 5 || f > 12)), 'out-of-range flag');
    // never covers a dot centre of another fret: inlay stays within its own fret cell along the neck
    ok(bs.every((b) => (orient === 'portrait' ? b.y >= r.y - 1e-9 && b.y + b.h <= r.y + r.h + 1e-9 : b.x >= r.x - 1e-9 && b.x + b.w <= r.x + r.w + 1e-9)), `${orient} fret ${f}: inside its fret cell`);
  }
  ok(boxes.filter((b) => b.special).length === (twelve === 'special' ? frets.filter((f) => T.DOUBLE_MARKERS.includes(f)).length : 0), 'special 12/24 flag');
}
{ const xs = [0, 46]; let w = 74; for (let f = 1; f <= 24; f++) { xs.push(xs[xs.length - 1] + w); w *= 0.962; }
  const bx = IN.fretboardInlayBoxes(xs, 100, 30, 24, { twelve: 'double' });
  eq([...new Set(bx.map((b) => b.f))], T.FRET_MARKERS, 'main fretboard inlays at markers'); eq(bx.filter((b) => b.f === 12).length, 2, 'main fretboard 12 double');
  ok(bx.every((b) => b.x >= xs[b.f] && b.x + b.w <= xs[b.f + 1]), 'main fretboard inlays inside their fret'); }
const evil = `<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/passwd">]><svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)" viewBox="0 0 10 10"><script>alert(2)</script><script href="http://e/x.js"/><foreignObject><iframe src="http://e"></iframe></foreignObject><a href="javascript:alert(3)"><circle r="4" onclick="x()" ONMOUSEOVER='y()'/></a><image href="https://evil.example/t.png"/><image xlink:href="data:image/png;base64,iVBORw0KGgo="/><use href="#ok"/><rect style="fill:url(http://e/f)"/><style>@import url(http://e/c.css); .a{fill:red}</style><set attributeName="href" to="javascript:alert(4)"/><animate attributeName="href" values="javascript:alert(5)"/></svg>`;
const clean = IN.sanitizeSvg(evil);
ok(clean && clean.startsWith('<svg'), 'sanitized output is svg');
for (const bad of ['<script', 'onload', 'onclick', 'ONMOUSEOVER', 'foreignObject', 'iframe', 'javascript:', 'http://e', 'https://evil', '@import', '<set', '<animate', 'ENTITY', 'passwd']) ok(!clean.toLowerCase().includes(bad.toLowerCase()), `sanitizer strips ${bad}`);
ok(clean.includes('href="#ok"') && clean.includes('data:image/png;base64') && clean.includes('<circle') && clean.includes('.a{fill:red}'), 'sanitizer keeps safe content');
ok(clean.includes('xmlns:xlink'), 'adds xlink namespace when needed');
eq(IN.sanitizeSvg('<html><body>hi</body></html>'), null, 'non-svg rejected'); eq(IN.sanitizeSvg('x'.repeat(500000)), null, 'oversized rejected');
for (const st of IN.INLAY_STYLES.filter((x) => x.svg)) { for (const v of [st.svg, st.special]) { ok(IN.sanitizeSvg(v) === v || IN.sanitizeSvg(v).replace(/\s/g, '') === v.replace(/\s/g, ''), `built-in ${st.id} passes sanitizer unchanged`); ok(/^data:image\/svg\+xml;base64,/.test(IN.svgDataUrl(v)), 'data url'); } }

sect('Audio interface: channel routing, levels, device fallback');
eq(P.channelRouting('1', 2), { routes: [[0, 1]], effective: '1', fallback: false }, 'ch1 of stereo');
eq(P.channelRouting('2', 2), { routes: [[1, 1]], effective: '2', fallback: false }, 'ch2 of stereo');
eq(P.channelRouting('mix', 2), { routes: [[0, 0.5], [1, 0.5]], effective: 'mix', fallback: false }, 'mix of stereo');
eq(P.channelRouting('2', 1), { routes: [[0, 1]], effective: '1', fallback: true }, 'ch2 on mono device falls back to ch1');
eq(P.channelRouting('mix', 1), { routes: [[0, 1]], effective: '1', fallback: false }, 'mix on mono = ch1');
eq(P.channelRouting('bogus', 2).effective, '1', 'unknown selection → ch1');
{ // guitar only on input 2 (input 1 silent / noise): selecting ch2 recovers the pitch, ch1 does not
  const g = synth(T.midiToFreq(45), 'saw'), quiet = new Float32Array(g.length).map((_, i) => 0.0005 * Math.sin(i));
  eq(Math.round(T.freqToMidiFloat(P.detectPitch(P.mixChannels([quiet, g], '2'), sr))), 45, 'ch2 selection detects guitar on input 2');
  eq(P.detectPitch(P.mixChannels([quiet, g], '1'), sr), -1, 'ch1 selection ignores guitar on input 2');
  eq(Math.round(T.freqToMidiFloat(P.detectPitch(P.mixChannels([quiet, g], 'mix'), sr))), 45, 'mix detects it too');
  const voc = synth(T.midiToFreq(64), 'sine'); // vocal mic on ch1, guitar on ch2
  eq(Math.round(T.freqToMidiFloat(P.detectPitch(P.mixChannels([voc, g], '2'), sr))), 45, 'ch2 isolates guitar from vocal on ch1');
  const m = P.mixChannels([g, g], 'mix'); ok(m.every((x, i) => Math.abs(x - g[i]) < 1e-6), 'mix of identical channels = unity (0.5+0.5)');
  const g4 = P.mixChannels([g], '1', 4); ok(Math.abs(P.levelStats(g4).rms - 4 * P.levelStats(g).rms) < 1e-6, 'gain scales level');
  ok(Math.abs(P.gainToDb(2) - 6.0206) < 1e-3 && P.gainToDb(1) === 0, 'gain dB'); }
{ const s1 = P.levelStats(new Float32Array([0.5, -0.5, 0.5, -0.5])); ok(Math.abs(s1.rms - 0.5) < 1e-9 && s1.peak === 0.5 && !s1.clip && Math.abs(s1.db + 6.0206) < 1e-3, 'level stats');
  ok(P.levelStats(new Float32Array([0, 0.99, -0.2])).clip, 'clip at ≥0.98'); ok(!P.levelStats(new Float32Array(16)).clip && P.levelStats(new Float32Array(16)).db === -Infinity, 'silence'); }
{ const devs = [{ kind: 'audioinput', deviceId: 'default' }, { kind: 'audioinput', deviceId: 'abc' }, { kind: 'audiooutput', deviceId: 'zzz' }];
  eq(P.pickInputDevice(devs, 'abc'), { deviceId: 'abc', fellBack: false }, 'saved device found');
  eq(P.pickInputDevice(devs, 'gone'), { deviceId: 'default', fellBack: true }, 'missing device → default');
  eq(P.pickInputDevice(devs, 'zzz'), { deviceId: 'default', fellBack: true }, 'output device id not used as input');
  eq(P.pickInputDevice(devs, ''), { deviceId: 'default', fellBack: false }, 'no saved device');
  eq(P.pickInputDevice([{ kind: 'audioinput', deviceId: 'x1' }], 'gone'), { deviceId: 'x1', fellBack: true }, 'no "default" entry → first input'); }

sect('Content');
eq(TECHNIQUES.length, 17, '17 techniques');
for (const t of TECHNIQUES) ok(t.name && t.desc && t.steps.length >= 3 && t.mistakes.length >= 2 && t.tab && t.tempo, `technique ${t.id} complete`);

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) { console.log(fails.slice(0, 60).join('\n')); process.exit(1); }
