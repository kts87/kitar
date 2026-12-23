import * as T from './theory.js';
import { $, $$, fmtDeg, fmtNote } from './ui.js';

const ROOT_LABEL = (p) => ([1, 3, 6, 8, 10].includes(p) ? `${T.pcName(p)}/${T.pcName(p, true)}` : T.pcName(p));
export const rootButtons = (sel, attr) => `<div class="roots">${[...Array(12).keys()].map((p) => `<button class="chip ${p === sel ? 'on' : ''}" data-${attr}="${p}">${fmtNote(ROOT_LABEL(p))}</button>`).join('')}</div>`;

export const scaleChoicesHTML = `
    <div class="label">หมวดสเกล</div>
    <div class="roots" id="families" role="group" aria-label="หมวดสเกล"></div>
    <div class="pick-grid" id="scaleChoices" role="group" aria-label="เลือกสเกล"></div>
`;
export const positionsHTML = `
    <div class="label" id="shapeInfo" aria-live="polite"></div>
    <div id="positions" class="pick-grid" role="group" aria-label="ตำแหน่งสเกล"></div>
`;

// Only one explorer is mounted at a time. Each page keeps its own selection.
export function bindScalePicker(state, onChange) {
  const families = [...new Set(T.SCALES.map(sc => sc.group))];
  const familyNames = ['เมเจอร์ & โหมด', 'Pentatonic & Blues', 'Harmonic Minor', 'Melodic Minor', 'สมมาตร'];
  $('#families').innerHTML = families.map((group, i) =>
    `<button class="chip" title="${group}" data-family="${i}">${familyNames[i] || group}</button>`).join('');
  const showFamily = group => {
    $$('[data-family]').forEach(b => {
      const selected = families[b.dataset.family] === group;
      b.classList.toggle('on', selected);
      b.setAttribute('aria-pressed', String(selected));
    });
    $('#scaleChoices').innerHTML = T.SCALES.filter(sc => sc.group === group).map(sc =>
      `<button data-scale-id="${sc.id}" aria-pressed="${sc.id === state.scale}">${sc.en}<small>${sc.name}</small></button>`).join('');
  };
  showFamily(T.SCALE_BY_ID[state.scale].group);
  $$('[data-family]').forEach(b => b.onclick = () => showFamily(families[b.dataset.family]));
  $('#scaleChoices').onclick = e => {
    const button = e.target.closest('[data-scale-id]');
    if (!button || state.scale === button.dataset.scaleId) return;
    state.scale = button.dataset.scaleId;
    state.pos = -1;
    $$('#scaleChoices button').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    onChange('scale');
    if (!button.closest('dialog')) $('#shapeInfo').scrollIntoView({ block: 'center' });
  };
  $('#positions').onclick = e => {
    const button = e.target.closest('[data-shape]');
    if (!button) return;
    state.pos = +button.dataset.shape;
    onChange('position');
    $('#positions [aria-pressed="true"]').focus({ preventScroll: true });
  };
}

export function renderPositions(state, root, sc, positions) {
  const pent = ['minpent', 'majpent'].includes(state.scale);
  if (!positions[state.pos]) state.pos = -1;
  const frets = positions[state.pos]?.notes.map(n => n.f);
  const range = frets ? ` · เฟรต ${Math.min(...frets)}–${Math.max(...frets)}` : '';
  $('#shapeInfo').innerHTML = fmtNote(T.noteName(root)) + ' ' + sc.en + range;
  const title = pent ? 'Shape' : sc.boxParent ? 'Box' : sc.formula.length === 7 ? '3NPS' : 'ช่วง';
  $('#positions').innerHTML = `<button data-shape="-1" aria-pressed="${state.pos === -1}">ทั้งคอ</button>` +
    positions.map((pos, i) => {
      const fs = pos.notes.map(n => n.f);
      const detail = pent || sc.formula.length === 7 ? 'ขั้น ' + fmtDeg(sc.formula[i]) : 'เฟรต ' + Math.min(...fs) + '–' + Math.max(...fs);
      return `<button data-shape="${i}" aria-pressed="${state.pos === i}">${title} ${i + 1}<small>${detail}</small></button>`;
    }).join('');
}
