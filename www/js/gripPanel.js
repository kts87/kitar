import { store } from './ui.js';
import { findGrip, stringNotes, strokes } from './grip.js';
import { soundStrings } from './audio.js';
import { pcName } from './theory.js';

export function bindGrips(container, voicings) {
  let view, stop, panel;
  function close() {
    stop?.();
    stop = null;
    view?.dispose();
    view = null;
    panel?.remove();
    panel = null;
  }
  async function open(grip) {
    close();
    const notes = stringNotes(grip.frets);
    const fingerNames = ['', 'ชี้', 'กลาง', 'นาง', 'ก้อย'];
    const directions = [];
    for(let k=1;k<=4;k++){
      const rows = notes.filter((_,i)=>grip.fingers[i]===k);
      if(rows.length>1) directions.push(`นิ้ว${fingerNames[k]}ทาบเฟรต ${rows[0].fret} สาย ${rows[0].string}–${rows.at(-1).string}`);
    }
    const skip = notes.filter(n=>n.fret==null).map(n=>n.string);
    if(skip.length) directions.push('งดดีดสาย '+skip.join(', '));
    const rings = notes.filter(n=>n.fret===0).map(n=>n.string);
    if(rings.length) directions.push('สายเปิด '+rings.join(', '));
    const box = document.createElement('section');
    panel = box;
    box.className = 'grip card inner';
    box.innerHTML = `<div class="grip-head"><b>มือซ้าย 3D · ${grip.name}</b><button class="btn sm" data-close>กลับไปดู 2D</button></div>
      <div class="grip-body">
        <div>
          <div class="hand-scene"><canvas aria-label="มือซ้ายจับคอร์ด ลากเพื่อหมุน"></canvas>
          </div>
          <div class="controls views">
            <button class="btn sm" data-angle="0">ด้านหน้า</button>
            <button class="btn sm" data-angle="1">มุมผู้เล่น</button>
            <button class="btn sm" data-angle="2">ดูการกด</button>
            <button class="btn sm" data-zoom="1.2" aria-label="ขยาย">＋</button>
            <button class="btn sm" data-zoom="0.83333" aria-label="ย่อ">−</button>
            <button class="btn sm" data-angle="0.32">รีเซ็ต</button>
          </div>
        </div>
        <div>
          <h4>${directions.join(' · ')}</h4>
          <p class="muted">1 ชี้ · 2 กลาง · 3 นาง · 4 ก้อย</p>
          <div class="controls pressure">
            <button class="btn sm" data-replay>▶ สาธิตการกด</button>
            <label>ยกนิ้ว <input type="range" min="0" max="100" value="100" aria-label="ระดับการกดสาย"> กดสาย</label>
          </div>
          <div class="string-guide">
            <label><input type="checkbox" role="switch" data-guide> แสดงสีสาย</label>
            <span class="skip">X งดดีด</span>
            <span class="play">O ดีดสายเปิด · ตัวเลข ดีดตามเฟรต</span>
          </div>
          <div class="grip-strings">${notes.map(({string,fret,midi},i)=>`<button data-string="${string}" ${midi==null?'disabled':''}>
            <small>สาย ${string}</small><b>${fret==null?'X':fret===0?'O':fret}</b>
            <span>${fret==null?'งดดีด':fret===0?'เปิด':'เฟรต '+fret}</span>
            <small>${midi==null?'—':pcName(midi%12)}${grip.fingers[i]?' · นิ้ว '+grip.fingers[i]:''}</small></button>`).join('')}
          </div>
          <div class="controls">
            <button class="btn primary" data-mode="down">↓ ดีดลง</button>
            <button class="btn" data-mode="up">↑ ดีดขึ้น</button>
            <button class="btn" data-mode="slow">ไล่ทีละสาย</button>
          </div>
          <div class="muted" role="status">ลากเพื่อหมุนมือ · แตะสายเพื่อฟังเสียง</div>
        </div>
      </div>`;
    const guide = box.querySelector('[data-guide]');
    guide.checked = store.get('stringGuide',true);
    box.classList.toggle('guided',guide.checked);
    guide.onchange = () => {
      store.set('stringGuide',guide.checked);
      box.classList.toggle('guided',guide.checked);
      view?.setGuide(guide.checked);
    };
    container.append(box);
    const status = box.querySelector('[role=status]');
    const canvas = box.querySelector('canvas');
    function highlight(s) {
      box.querySelectorAll('[data-string]').forEach(b=>b.classList.toggle('lit',+b.dataset.string===s));
      view?.highlight(s);
      const note = notes[6-s];
      status.textContent = `สาย ${s} · ${pcName(note.midi%12)}${Math.floor(note.midi/12)-1} · ${note.fret?'เฟรต '+note.fret:'สายเปิด'}`;
    }
    const pressure = box.querySelector('.pressure input');
    pressure.oninput = () => view?.press(pressure.valueAsNumber/100);
    box.onclick = e => {
      const b = e.target.closest('button');
      if(!b) return;
      const d = b.dataset;
      if('close' in d) return close();
      if('replay' in d) view?.replay(p=>pressure.value=p);
      if(d.angle) view?.setView(+d.angle);
      if(d.zoom) view?.zoomBy(+d.zoom);
      if(d.mode || d.string) {
        if(view){view.press(1);pressure.value=100;}
        stop?.();
        stop = soundStrings(d.mode ? strokes(grip.frets,d.mode) : [notes[6-d.string]],highlight);
      }
    };
    box.scrollIntoView({block:'nearest'});
    try {
      const { handView } = await import('./hand.js');
      if(panel === box) view = handView(canvas,grip,guide.checked);
    } catch (error) {
      console.warn('Hand renderer unavailable',error);
      box.querySelector('.pressure').remove();
      box.querySelector('.hand-scene').textContent = 'อุปกรณ์นี้เปิดภาพ 3D ไม่ได้ ใช้ตารางนิ้วและเสียงได้ตามปกติ';
      box.querySelector('.views').remove();
    }
  }
  container.querySelectorAll('.diag').forEach((diagram,i)=>{
    const grip = findGrip(voicings[i].frets);
    if(!grip) return;
    const button = document.createElement('button');
    button.className = 'btn sm primary grip-open';
    button.textContent = 'ดูมือ 3D';
    button.onclick = e => {
      e.stopPropagation();
      open(grip);
    };
    diagram.append(button);
  });
  return close;
}
