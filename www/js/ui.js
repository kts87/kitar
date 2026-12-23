// ===== shared UI components =====
import * as T from './theory.js';
import { liveLayout } from './layout.js';
import { DEFAULT_INLAY, INLAY_STYLES, inlaySVG, liveInlayBoxes, fretboardInlayBoxes, sanitizeSvg, svgDataUrl, inlayHref } from './inlays.js';

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const fmtNote = (s) => String(s).replace(/([A-G])(##|x)(?![a-z])/g, '$1𝄪').replace(/#/g, '♯').replace(/([A-G])bb(?![a-z])/g, '$1𝄫').replace(/([A-G])b/g, '$1♭');
export const fmtDeg = (s) => String(s).replace(/##/g, '𝄪').replace(/#/g, '♯').replace(/bb/g, '𝄫').replace(/b(?=\d)/g, '♭');

export const store = {
  get(k, d) { try { const v = localStorage.getItem('gt.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('gt.' + k, JSON.stringify(v)); } catch {} },
};

// fret x positions (realistic-ish shrinking fret spacing)
export function fretGeometry(maxFret = 24, nutW = 46, first = 74) {
  const xs = [0, nutW]; let w = first;
  for (let f = 1; f <= maxFret; f++) { xs.push(xs[xs.length - 1] + w); w *= 0.962; }
  return xs; // xs[f+1] = right edge (fret wire) of fret f; xs[1] = nut
}

/**
 * Fretboard SVG.
 * marks: Map("s-f" -> {label, cls})  cls: root|scale|chord|dim|cur|next|ok|bad|target
 */
export function fretboardSVG({ tuning, maxFret = 24, marks = new Map(), showAll = false, flats = false, allLabel = null, minFret = 0, showInlays = true }) {
  const xs = fretGeometry(maxFret);
  const W = xs[xs.length - 1] + 14, top = 28, gap = 30, H = top + gap * 5 + 34;
  const y = (s) => top + (s - 1) * gap;
  let o = `<svg class="fb" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="fretboard">`;
  o += `<defs><linearGradient id="wood" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#2a1d14"/><stop offset="1" stop-color="#1b120c"/></linearGradient></defs>`;
  o += `<rect x="${xs[1]}" y="${top - 12}" width="${xs[maxFret + 1] - xs[1]}" height="${gap * 5 + 24}" fill="url(#wood)" rx="4"/>`;
  // markers
  if (showInlays) { const st = inlaySettings(); o += inlaySVG(fretboardInlayBoxes(xs, y(3) + gap / 2, gap, maxFret, st), { ...st, opacity: Math.min(1, st.opacity * 2.2) }); }
  // frets
  for (let f = 1; f <= maxFret + 1; f++) o += `<line x1="${xs[f]}" x2="${xs[f]}" y1="${top - 12}" y2="${y(6) + 12}" class="${f === 1 ? 'nut' : 'fret'}"/>`;
  // fret numbers
  for (let f = 0; f <= maxFret; f++) { const cx = f === 0 ? xs[1] / 2 : (xs[f] + xs[f + 1]) / 2; o += `<text x="${cx}" y="${H - 6}" class="fnum ${T.FRET_MARKERS.includes(f) ? 'mk' : ''}">${f}</text>`; }
  // strings
  for (let s = 1; s <= 6; s++) o += `<line x1="${xs[1]}" x2="${xs[maxFret + 1]}" y1="${y(s)}" y2="${y(s)}" class="str" stroke-width="${0.9 + (s - 1) * 0.42}"/>`;
  // notes
  for (let s = 1; s <= 6; s++) for (let f = minFret; f <= maxFret; f++) {
    const cx = f === 0 ? xs[1] / 2 - 2 : (xs[f] + xs[f + 1]) / 2, cy = y(s);
    const m = marks.get(`${s}-${f}`);
    if (m) o += `<g class="note ${m.cls || ''}" data-s="${s}" data-f="${f}"><circle cx="${cx}" cy="${cy}" r="12.5"/><text x="${cx}" y="${cy + 4.2}">${fmtDeg(fmtNote(m.label ?? ''))}</text></g>`;
    else if (showAll) { const p = T.pcAt(tuning, s, f); o += `<g class="note all" data-s="${s}" data-f="${f}"><circle cx="${cx}" cy="${cy}" r="11"/><text x="${cx}" y="${cy + 4}">${fmtNote(allLabel ? allLabel(p) : T.pcName(p, flats))}</text></g>`; }
    else o += `<g class="note hit" data-s="${s}" data-f="${f}"><circle cx="${cx}" cy="${cy}" r="12"/></g>`;
  }
  o += '</svg>';
  return o;
}

export function chordDiagramSVG(frets, { title = '', tuning = T.STD, rootPc = null, labels = null, barre = null } = {}) {
  const played = frets.filter((f) => f != null && f > 0);
  const maxF = played.length ? Math.max(...played) : 0, minF = played.length ? Math.min(...played) : 1;
  const base = maxF <= 5 ? 1 : minF;
  const rows = Math.max(4, maxF - base + 1);
  const W = 130, sx = 22, gx = 17, top = 36, gy = 22, H = top + gy * rows + 26;
  let o = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="cd">`;
  if (title) o += `<text x="${W / 2}" y="13" class="cd-title">${fmtNote(title)}</text>`;
  if (base === 1) o += `<rect x="${sx - 1}" y="${top - 4}" width="${gx * 5 + 2}" height="4" class="cd-nut"/>`;
  else o += `<text x="${sx - 8}" y="${top + gy / 2 + 4}" class="cd-base">${base}</text>`;
  for (let r = 0; r <= rows; r++) o += `<line x1="${sx}" x2="${sx + gx * 5}" y1="${top + r * gy}" y2="${top + r * gy}" class="cd-fret"/>`;
  for (let i = 0; i < 6; i++) o += `<line x1="${sx + i * gx}" x2="${sx + i * gx}" y1="${top}" y2="${top + rows * gy}" class="cd-str"/>`;
  if (barre != null) {
    const idx = frets.map((f, i) => (f === barre ? i : -1)).filter((i) => i >= 0);
    if (idx.length >= 2) { const a = Math.min(...idx), b = Math.max(...idx); const yy = top + (barre - base + 0.5) * gy; o += `<rect x="${sx + a * gx - 7}" y="${yy - 7}" width="${(b - a) * gx + 14}" height="14" rx="7" class="cd-barre"/>`; }
  }
  frets.forEach((f, i) => {
    const x = sx + i * gx;
    const pc = f == null ? null : T.mod(tuning[i] + f, 12);
    if (f == null) o += `<text x="${x}" y="${top - 9}" class="cd-x">×</text>`;
    else if (f === 0) o += `<circle cx="${x}" cy="${top - 13}" r="4.5" class="cd-open ${pc === rootPc ? 'root' : ''}"/>`;
    else { const yy = top + (f - base + 0.5) * gy; o += `<circle cx="${x}" cy="${yy}" r="7.5" class="cd-dot ${pc === rootPc ? 'root' : ''}"/>`; }
    if (labels && f != null) o += `<text x="${x}" y="${top + rows * gy + 16}" class="cd-lab">${fmtDeg(fmtNote(labels[i] || ''))}</text>`;
  });
  return o + '</svg>';
}

export function toast(msg) {
  let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2200);
}

// Big "Live" fretboard (horizontal or vertical). Geometry comes from layout.js; text is always upright.
export function liveFretboardSVG({ tuning, minF = 0, maxF = 24, labels = () => '', orient = 'landscape', rangeMin = null, rangeMax = null }) {
  const Lo = liveLayout({ orient, minF, maxF });
  let o = `<svg class="lfb ${Lo.orient}" data-span="${maxF - minF + 1}" viewBox="0 0 ${Lo.W} ${Lo.H}" width="${Lo.W}" height="${Lo.H}" preserveAspectRatio="xMidYMid meet">`;
  for (let f = minF; f <= maxF; f++) if (T.FRET_MARKERS.includes(f)) { const r = Lo.markerRect(f); o += `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" class="lmk${T.DOUBLE_MARKERS.includes(f) ? ' dbl' : ''}"/>`; }
  { const st = inlaySettings(); o += inlaySVG(liveInlayBoxes(Lo, { ...st, minF: rangeMin, maxF: rangeMax }), st); }
  for (let f = minF; f <= maxF; f++) {
    const l = Lo.fretLine(f); o += `<line x1="${l.x1}" x2="${l.x2}" y1="${l.y1}" y2="${l.y2}" class="${f === 0 ? 'lnut' : 'lfret'}"/>`;
    const t = Lo.fretLabel(f); o += `<text x="${t.x}" y="${t.y}" class="lfn ${T.FRET_MARKERS.includes(f) ? 'mk' : ''}">${f}</text>`;
  }
  for (let s = 1; s <= 6; s++) {
    const l = Lo.stringLine(s); o += `<line x1="${l.x1}" x2="${l.x2}" y1="${l.y1}" y2="${l.y2}" class="lstr" stroke-width="${0.8 + (s - 1) * 0.35}"/>`;
    const t = Lo.stringLabel(s); o += `<text x="${t.x}" y="${t.y}" class="lsn">${fmtNote(T.pcName(tuning[6 - s], true))}</text>`;
  }
  for (let s = 1; s <= 6; s++) for (let f = minF; f <= maxF; f++) { const p = Lo.pos(s, f); o += `<g class="ld" id="ld-${s}-${f}" data-s="${s}" data-f="${f}"><circle class="halo" cx="${p.x}" cy="${p.y}" r="21"/><circle class="core" cx="${p.x}" cy="${p.y}" r="${Lo.orient === 'portrait' ? 15 : 13}"/><text x="${p.x}" y="${p.y + 4.5}">${fmtDeg(fmtNote(labels(s, f)))}</text></g>`; }
  return o + '</svg>';
}

// ---------- inlay settings (shared by Live mode and the main fretboard) ----------
export function inlaySettings() { return { ...DEFAULT_INLAY, ...store.get('inlay', {}) }; }
export function inlayPanelHTML() {
  const st = inlaySettings();
  const tile = (x) => { const href = x.id === 'custom' ? st.custom : svgDataUrl(x.svg); return `<button class="inl-tile ${st.style === x.id ? 'on' : ''}" data-inl="${x.id}" title="${x.name}">${href ? `<img src="${href}" alt="">` : '<span>⤒</span>'}<small>${x.name}</small></button>`; };
  return `<details class="inl-panel"><summary>🎨 ลายอินเลย์บนคอ (Inlays)</summary>
    <div class="inl-tiles">${INLAY_STYLES.map(tile).join('')}</div>
    <div class="controls">
      <label>ความจาง <input type="range" id="inlOp" min="0" max="60" value="${Math.round(st.opacity * 100)}"> <b id="inlOpV">${Math.round(st.opacity * 100)}%</b></label>
      <label>ขนาด <input type="range" id="inlSz" min="50" max="160" value="${Math.round(st.size * 100)}"> <b id="inlSzV">${Math.round(st.size * 100)}%</b></label>
      <label>เฟร็ต 12/24 <select id="inlTw"><option value="double" ${st.twelve === 'double' ? 'selected' : ''}>คู่ (Double)</option><option value="special" ${st.twelve === 'special' ? 'selected' : ''}>แบบพิเศษ (Special)</option><option value="single" ${st.twelve === 'single' ? 'selected' : ''}>เดี่ยว (Single)</option></select></label>
      <label class="btn sm inl-up">⤒ อัปโหลดลายเอง (SVG/PNG/JPG/WebP)<input type="file" id="inlFile" accept=".svg,image/svg+xml,image/png,image/jpeg,image/webp" hidden></label>
    </div><p class="muted">ไฟล์อัปโหลดเก็บไว้ในเครื่องนี้เท่านั้น · รูปภาพถูกย่อเหลือไม่เกิน 192px · SVG ถูกกรองสคริปต์/ลิงก์ภายนอกออก และแสดงผลแบบรูปภาพ (สคริปต์ทำงานไม่ได้)</p></details>`;
}
export function bindInlayPanel(root, onChange) {
  const save = (patch) => { store.set('inlay', { ...inlaySettings(), ...patch }); onChange(); };
  root.querySelectorAll('[data-inl]').forEach((b) => (b.onclick = () => { if (b.dataset.inl === 'custom' && !inlaySettings().custom) return root.querySelector('#inlFile').click(); save({ style: b.dataset.inl }); root.querySelectorAll('[data-inl]').forEach((x) => x.classList.toggle('on', x === b)); }));
  root.querySelector('#inlOp').oninput = (e) => { root.querySelector('#inlOpV').textContent = e.target.value + '%'; save({ opacity: +e.target.value / 100 }); };
  root.querySelector('#inlSz').oninput = (e) => { root.querySelector('#inlSzV').textContent = e.target.value + '%'; save({ size: +e.target.value / 100 }); };
  root.querySelector('#inlTw').onchange = (e) => save({ twelve: e.target.value });
  root.querySelector('#inlFile').onchange = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const url = await loadInlayFile(file);
      save({ style: 'custom', custom: url });
      const t = root.querySelector('[data-inl="custom"]'); t.innerHTML = `<img src="${url}" alt=""><small>อัปโหลดเอง (Custom)</small>`;
      root.querySelectorAll('[data-inl]').forEach((x) => x.classList.toggle('on', x === t)); toast('ใช้ลายที่อัปโหลดแล้ว');
    } catch (err) { toast('ใช้ไฟล์นี้ไม่ได้: ' + err.message); }
    e.target.value = '';
  };
}
export async function loadInlayFile(file) {
  if (file.size > 8 * 1024 * 1024) throw new Error('ไฟล์ใหญ่เกิน 8MB');
  if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) {
    const clean = sanitizeSvg(await file.text());
    if (!clean) throw new Error('ไม่ใช่ SVG ที่ถูกต้อง');
    const url = svgDataUrl(clean);
    if (url.length > 150000) throw new Error('SVG ซับซ้อนเกินไป (เกิน ~110KB)');
    return url;
  }
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('รองรับ SVG, PNG, JPG, WebP');
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 192 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  let url = c.toDataURL('image/webp', 0.85);
  if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/png');
  if (url.length > 200000) throw new Error('รูปใหญ่เกินไปหลังย่อ');
  return url;
}
