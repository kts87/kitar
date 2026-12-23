// ===== Fretboard inlays: built-in original artwork, custom uploads, placement (pure parts testable in node) =====
import * as T from './theory.js';

const PEARL = `<defs><linearGradient id="p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset=".5" stop-color="#e6e0d2"/><stop offset="1" stop-color="#cfe6ea"/></linearGradient></defs>`;
const wrap = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${PEARL}<g fill="url(#p)">${body}</g></svg>`;
function starPath(cx, cy, R, r, n = 5) {
  let d = ''; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + (i * Math.PI) / n, rr = i % 2 ? r : R; d += (i ? 'L' : 'M') + (cx + rr * Math.cos(a)).toFixed(1) + ' ' + (cy + rr * Math.sin(a)).toFixed(1); } return d + 'Z';
}
// All artwork below is original, deliberately simple geometry.
export const INLAY_STYLES = [
  { id: 'dots', name: 'จุดกลม (Dots)', svg: wrap('<circle cx="50" cy="50" r="30"/>'), special: wrap('<circle cx="50" cy="50" r="30"/><circle cx="50" cy="50" r="40" fill="none" stroke="#e6e0d2" stroke-width="5"/>') },
  { id: 'birds', name: 'นก (Birds)', svg: wrap('<path d="M6 50 C20 30 36 28 50 46 C64 28 80 30 94 50 C80 42 66 44 54 58 L50 66 L46 58 C34 44 20 42 6 50 Z"/><circle cx="50" cy="44" r="4"/>'), special: wrap('<path d="M4 44 C18 22 36 22 50 40 C64 22 82 22 96 44 C82 36 66 38 54 54 L50 62 L46 54 C34 38 18 36 4 44 Z"/><path d="M22 70 C32 60 42 60 50 68 C58 60 68 60 78 70 C68 66 60 68 52 76 L50 80 L48 76 C40 68 32 66 22 70 Z"/>') },
  { id: 'stars', name: 'ดาว (Stars)', svg: wrap(`<path d="${starPath(50, 52, 40, 16)}"/>`), special: wrap(`<path d="${starPath(50, 52, 44, 18)}"/><path d="${starPath(50, 52, 18, 7)}" fill="#9fb8bd"/>`) },
  { id: 'beer', name: 'ขวดเบียร์ (Beer bottle)', svg: wrap('<rect x="43" y="4" width="14" height="6" rx="2"/><path d="M44 10 H56 V30 C56 38 68 42 68 56 V90 C68 94 65 96 62 96 H38 C35 96 32 94 32 90 V56 C32 42 44 38 44 30 Z"/><rect x="36" y="58" width="28" height="20" rx="3" fill="#a9c0c4"/>'), special: wrap('<g transform="translate(-14 0) rotate(-12 50 50)"><rect x="43" y="4" width="14" height="6" rx="2"/><path d="M44 10 H56 V30 C56 38 68 42 68 56 V90 C68 94 65 96 62 96 H38 C35 96 32 94 32 90 V56 C32 42 44 38 44 30 Z"/></g><g transform="translate(14 0) rotate(12 50 50)"><rect x="43" y="4" width="14" height="6" rx="2"/><path d="M44 10 H56 V30 C56 38 68 42 68 56 V90 C68 94 65 96 62 96 H38 C35 96 32 94 32 90 V56 C32 42 44 38 44 30 Z"/></g>') },
  { id: 'jack', name: 'แจ็คกีตาร์ (Jack plug)', svg: wrap('<path d="M2 50 L8 44 H12 V56 H8 Z"/><rect x="13" y="45" width="4" height="10" fill="#9fb8bd"/><rect x="18" y="44" width="30" height="12" rx="1"/><rect x="48" y="36" width="34" height="28" rx="5"/><g fill="#a9c0c4"><rect x="54" y="36" width="3" height="28"/><rect x="61" y="36" width="3" height="28"/><rect x="68" y="36" width="3" height="28"/></g><path d="M82 42 L94 46 V54 L82 58 Z"/><rect x="94" y="47" width="6" height="6"/>'), special: wrap('<g transform="translate(0 -18)"><path d="M2 50 L8 44 H12 V56 H8 Z"/><rect x="13" y="45" width="4" height="10" fill="#9fb8bd"/><rect x="18" y="44" width="30" height="12" rx="1"/><rect x="48" y="36" width="34" height="28" rx="5"/><path d="M82 42 L94 46 V54 L82 58 Z"/></g><g transform="translate(100 118) rotate(180)"><path d="M2 50 L8 44 H12 V56 H8 Z"/><rect x="13" y="45" width="4" height="10" fill="#9fb8bd"/><rect x="18" y="44" width="30" height="12" rx="1"/><rect x="48" y="36" width="34" height="28" rx="5"/><path d="M82 42 L94 46 V54 L82 58 Z"/></g>') },
  { id: 'custom', name: 'อัปโหลดเอง (Custom)', svg: null },
];
export const INLAY_BY_ID = Object.fromEntries(INLAY_STYLES.map((s) => [s.id, s]));
export const DEFAULT_INLAY = { style: 'dots', opacity: 0.18, size: 1, twelve: 'double', custom: null };

// ---------- SVG sanitizer (defence in depth: inlays are also rendered via <image>, where scripts never run) ----------
export function sanitizeSvg(text) {
  if (typeof text !== 'string' || text.length > 400000) return null;
  let s = text;
  s = s.replace(/<\?xml-stylesheet[\s\S]*?\?>/gi, '').replace(/<!DOCTYPE[\s\S]*?(\[[\s\S]*?\])?\s*>/gi, '').replace(/<!ENTITY[\s\S]*?>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
  for (const tag of ['script', 'foreignObject', 'iframe', 'object', 'embed', 'audio', 'video', 'canvas', 'handler', 'listener', 'set', 'animate', 'animateMotion', 'animateTransform']) {
    s = s.replace(new RegExp(`<${tag}\\b[\\s\\S]*?<\\/${tag}\\s*>`, 'gi'), '').replace(new RegExp(`<${tag}\\b[^>]*\\/?>`, 'gi'), '');
  }
  s = s.replace(/\s(on[a-z]+)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // href / xlink:href / src: keep only local fragments (#id) and embedded raster data URLs
  s = s.replace(/\s((?:xlink:)?href|src)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi, (m, attr, _q, a, b, c) => {
    const v = (a ?? b ?? c ?? '').trim();
    return /^#[\w:.-]+$/.test(v) || /^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(v) ? ` ${attr}="${v}"` : '';
  });
  // external url(...) in attributes / style, @import, javascript:
  s = s.replace(/url\(\s*(['"]?)(?!#)[^)]*\1\s*\)/gi, 'none').replace(/@import[^;]*;?/gi, '').replace(/javascript:/gi, '').replace(/data:text\/html/gi, '');
  const start = s.search(/<svg[\s>]/i);
  if (start < 0 || !/<\/svg\s*>/i.test(s)) return null;
  s = s.slice(start, s.search(/<\/svg\s*>(?![\s\S]*<\/svg)/i) + 6);
  const head = s.slice(0, s.indexOf('>') + 1);
  if (!/xmlns=/.test(head)) s = s.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  if (/xlink:/.test(s) && !/xmlns:xlink=/.test(head)) s = s.replace(/<svg/i, '<svg xmlns:xlink="http://www.w3.org/1999/xlink"');
  return s;
}
export const svgDataUrl = (svg) => 'data:image/svg+xml;base64,' + (typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(svg))) : Buffer.from(svg, 'utf8').toString('base64'));

// ---------- placement ----------
// center: middle of the marker fret cell (between strings 3 & 4); step: one string gap (cross-axis).
// Double markers (12, 24) sit between strings 2–3 and 4–5, i.e. ±1 string gap across the neck.
export function inlayMarks({ orient = 'landscape', center, step, f, twelve = 'double' }) {
  if (!T.FRET_MARKERS.includes(f)) return [];
  const dbl = T.DOUBLE_MARKERS.includes(f);
  if (dbl && twelve === 'double') {
    return orient === 'portrait'
      ? [{ x: center.x - step, y: center.y, f, part: 0 }, { x: center.x + step, y: center.y, f, part: 1 }]
      : [{ x: center.x, y: center.y - step, f, part: 0 }, { x: center.x, y: center.y + step, f, part: 1 }];
  }
  return [{ x: center.x, y: center.y, f, part: 0, special: dbl && twelve === 'special' }];
}
// all inlay boxes for a Live layout (from layout.js liveLayout)
export function liveInlayBoxes(Lo, { size = 1, twelve = 'double', minF, maxF } = {}) {
  const out = [];
  const step = Lo.orient === 'portrait' ? 58 : 46; // string spacing used by liveLayout
  const base = Lo.orient === 'portrait' ? 46 : 44;
  for (let f = Lo.minF; f <= Lo.maxF; f++) {
    const r = Lo.markerRect(f);
    for (const m of inlayMarks({ orient: Lo.orient, center: { x: r.x + r.w / 2, y: r.y + r.h / 2 }, step, f, twelve })) {
      const s = base * size * (m.special ? 1.25 : T.DOUBLE_MARKERS.includes(f) && twelve === 'double' ? 0.8 : 1);
      out.push({ ...m, x: m.x - s / 2, y: m.y - s / 2, w: s, h: s, oor: minF != null && (f < minF || f > maxF) });
    }
  }
  return out;
}
export function inlayHref(st, special = false) {
  if (st.style === 'custom') return st.custom || null;
  const s = INLAY_BY_ID[st.style] || INLAY_BY_ID.dots;
  return svgDataUrl(special && s.special ? s.special : s.svg);
}
export function inlaySVG(boxes, st) {
  const a = inlayHref(st, false), b = inlayHref(st, true);
  if (!a) return '';
  return `<g class="inlays" style="opacity:${st.opacity}" pointer-events="none">${boxes.map((x) => `<image href="${x.special ? b : a}" x="${x.x.toFixed(1)}" y="${x.y.toFixed(1)}" width="${x.w.toFixed(1)}" height="${x.h.toFixed(1)}" preserveAspectRatio="xMidYMid meet" class="${x.oor ? 'oor' : ''}"/>`).join('')}</g>`;
}

export function fretboardInlayBoxes(xs, yMid, step, maxFret, { size = 1, twelve = 'double' } = {}) {
  const out = [];
  for (const f of T.FRET_MARKERS) if (f <= maxFret) {
    const w = xs[f + 1] - xs[f], cx = (xs[f] + xs[f + 1]) / 2;
    for (const m of inlayMarks({ orient: 'landscape', center: { x: cx, y: yMid }, step, f, twelve })) {
      const s = Math.min(w * 0.78, 34) * size * (m.special ? 1.25 : T.DOUBLE_MARKERS.includes(f) && twelve === 'double' ? 0.75 : 1);
      out.push({ ...m, x: m.x - s / 2, y: m.y - s / 2, w: s, h: s });
    }
  }
  return out;
}
