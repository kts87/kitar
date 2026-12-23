import { STD } from './theory.js';

// Physical order, low E to high E. Match the exact voicing, not just its name.
// Fingerings from guitar.html that match KITAR diagrams.
export const grips = [
  { name: 'C', frets: [null,3,2,0,1,0], fingers: [null,3,2,0,1,0] },
  { name: 'D', frets: [null,null,0,2,3,2], fingers: [null,null,0,1,3,2] },
  { name: 'E', frets: [0,2,2,1,0,0], fingers: [0,2,3,1,0,0] },
  { name: 'G', frets: [3,2,0,0,0,3], fingers: [2,1,0,0,0,3] },
  { name: 'A', frets: [null,0,2,2,2,0], fingers: [null,0,1,2,3,0] },
  { name: 'F', frets: [1,3,3,2,1,1], fingers: [1,3,4,2,1,1] },
  { name: 'Am', frets: [null,0,2,2,1,0], fingers: [null,0,2,3,1,0] },
  { name: 'Dm', frets: [null,null,0,2,3,1], fingers: [null,null,0,2,3,1] },
  { name: 'Em', frets: [0,2,2,0,0,0], fingers: [0,2,3,0,0,0] },
  { name: 'Bm', frets: [null,2,4,4,3,2], fingers: [null,1,3,4,2,1] },
  { name: 'G7', frets: [3,2,0,0,0,1], fingers: [3,2,0,0,0,1] },
  { name: 'D7', frets: [null,null,0,2,1,2], fingers: [null,null,0,2,1,3] },
  { name: 'E7', frets: [0,2,0,1,0,0], fingers: [0,2,0,1,0,0] },
  { name: 'A7', frets: [null,0,2,0,2,0], fingers: [null,0,2,0,3,0] },
  { name: 'Cmaj7', frets: [null,3,2,0,0,0], fingers: [null,3,2,0,0,0] },
  { name: 'Fmaj7', frets: [null,null,3,2,1,0], fingers: [null,null,3,2,1,0] },
  { name: 'Am7', frets: [null,0,2,0,1,0], fingers: [null,0,2,0,1,0] },
  { name: 'Em7', frets: [0,2,0,0,0,0], fingers: [0,2,0,0,0,0] },
  { name: 'Dsus4', frets: [null,null,0,2,3,3], fingers: [null,null,0,1,3,4] },
  { name: 'Bm7♭5', frets: [null,2,3,2,3,null], fingers: [null,1,3,2,4,null] },
  { name: 'D9', frets: [null,5,4,5,5,5], fingers: [null,2,1,3,3,3] },
];
export const findGrip = frets => grips.find(g => g.frets.every((f,i) => f === frets[i]));

export function stringNotes(frets) {
  return frets.map((fret,i) => ({
    string: 6-i, fret, midi: fret == null ? null : STD[i]+fret,
  }));
}
export function strokes(frets, mode = 'down') {
  const notes = stringNotes(frets).filter(n => n.midi != null);
  if (mode === 'up') notes.reverse();
  return notes.map((note,i) => ({ ...note, delay: i * (mode === 'slow' ? 0.48 : 0.034) }));
}
