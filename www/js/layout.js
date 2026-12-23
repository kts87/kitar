// ===== Pure geometry for the Live fretboard (horizontal & vertical). No DOM. =====
// horizontal: frets left→right, string 1 (high E) on top, string 6 at bottom.
// vertical:   nut at top, frets top→bottom, string 6 (low E) on the LEFT, string 1 (high E) on the RIGHT
//             (the player's view looking down at the neck).
export function liveLayout({ orient = 'landscape', minF = 0, maxF = 24 } = {}) {
  const n = maxF - minF + 1;
  if (orient === 'portrait') {
    const sx = 58, ch = 60, left = 34, top = 30, bottom = 10, right = 10;
    const W = left + 6 * sx + right, H = top + n * ch + bottom;
    const x = (s) => left + (6 - s + 0.5) * sx;
    const y = (f) => top + (f - minF + 0.5) * ch;
    return {
      orient, W, H, cell: ch, minF, maxF,
      pos: (s, f) => ({ x: x(s), y: y(f) }),
      // line after fret f (the fret wire on the body side of fret f)
      fretLine: (f) => ({ x1: left, x2: left + 6 * sx, y1: y(f) + ch / 2, y2: y(f) + ch / 2 }),
      markerRect: (f) => ({ x: left, y: y(f) - ch / 2, w: 6 * sx, h: ch }),
      stringLine: (s) => ({ x1: x(s), x2: x(s), y1: y(minF) - ch / 2, y2: y(maxF) + ch / 2 }),
      fretLabel: (f) => ({ x: left / 2, y: y(f) + 4 }),
      stringLabel: (s) => ({ x: x(s), y: top - 10 }),
    };
  }
  const cw = 56, gap = 46, left = 34, top = 22;
  const W = left + n * cw + 10, H = top * 2 + gap * 5 + 22;
  const x = (f) => left + (f - minF + 0.5) * cw, y = (s) => top + (s - 1) * gap;
  return {
    orient: 'landscape', W, H, cell: cw, minF, maxF,
    pos: (s, f) => ({ x: x(f), y: y(s) }),
    fretLine: (f) => ({ x1: x(f) + cw / 2, x2: x(f) + cw / 2, y1: top - 14, y2: y(6) + 14 }),
    markerRect: (f) => ({ x: x(f) - cw / 2, y: top - 14, w: cw, h: gap * 5 + 28 }),
    stringLine: (s) => ({ x1: x(minF) - cw / 2, x2: x(maxF) + cw / 2, y1: y(s), y2: y(s) }),
    fretLabel: (f) => ({ x: x(f), y: H - 6 }),
    stringLabel: (s) => ({ x: 12, y: y(s) + 4 }),
  };
}
// fret range to display: in portrait with a box selected, zoom to the box (±1 fret) inside the user range
export function liveRange({ minF, maxF, orient, boxNotes }) {
  if (orient !== 'portrait' || !boxNotes || !boxNotes.length) return { minF, maxF };
  const fs = boxNotes.map((n) => n.f);
  const lo = Math.max(minF, Math.min(...fs) - 1), hi = Math.min(maxF, Math.max(...fs) + 1);
  return lo <= hi ? { minF: lo, maxF: hi } : { minF, maxF };
}
export const resolveOrient = (pref, w, h) => (pref === 'landscape' || pref === 'portrait' ? pref : h > w ? 'portrait' : 'landscape');
