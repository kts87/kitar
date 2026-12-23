import { store } from './ui.js';

const names = {clean:'Clean', acoustic:'Acoustic', crunch:'Crunch', distortion:'Distortion', synth:'เสียงสังเคราะห์'};
let selected = store.get('tone','clean');
if (!Object.hasOwn(names,selected)) selected='clean';
let samples = new Map(), state = 'idle', request;
export function sampleFor(midi) {
  const key = Math.round(midi/3)*3;
  const buf = samples.get(key);
  return buf && {buf, rate:2**((midi-key)/12)};
}
function status() {
  const el = document.querySelector('#toneStatus');
  if(el) el.textContent = state==='loading'?'กำลังโหลดเสียง…':state==='error'?'โหลดไม่ได้ ใช้เสียงสังเคราะห์แทน':'';
}
async function load() {
  request?.abort();
  const job = request = new AbortController();
  samples.clear();
  if(selected==='synth'){state='ready';status();return;}
  state='loading';
  status();
  try {
    const res = await fetch(new URL('../tones/'+selected+'.json',import.meta.url),{signal:job.signal});
    if(!res.ok) throw new Error('Sound bank unavailable');
    const clips = await res.json();
    const decoder = new OfflineAudioContext(1,1,44100);
    const bank = new Map();
    for(const [midi,data] of Object.entries(clips)){
      if(job.signal.aborted) return;
      const bytes = Uint8Array.from(atob(data),c=>c.charCodeAt(0));
      const buf = await decoder.decodeAudioData(bytes.buffer);
      bank.set(+midi,buf);
    }
    if(job.signal.aborted)return;
    samples=bank;
    state='ready';
  } catch {
    if(job.signal.aborted)return;
    state='error';
  }
  status();
}
export function mountTonePicker(parent) {
  const row = document.createElement('div');
  row.className='tone-row';
  row.innerHTML=`<label>เสียงกีตาร์ <select id="toneChoice">${Object.entries(names).map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select></label>
    <small role="status" id="toneStatus"></small><a href="tones/CREDITS.txt" target="_blank" rel="noopener">เครดิตเสียง</a>`;
  parent.append(row);
  const picker=row.querySelector('select');
  picker.value=selected;
  picker.onchange=()=>{selected=picker.value;store.set('tone',selected);load();};
  if(state==='idle'||state==='error')load();
  else status();
}
