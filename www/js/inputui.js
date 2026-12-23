// ===== Input / audio-interface panel (shared by Live mode and play-along) =====
import { $, toast } from './ui.js';
import * as A from './audio.js';
import { gainToDb } from './practice.js';

const sliderToGain = (x) => Math.pow(2, (x - 50) / 12.5); // 0..100 → 1/16x .. 16x (≈ −24..+24 dB)
const gainToSlider = (g) => Math.round(50 + 12.5 * Math.log2(g));

export function inputPanelHTML() {
  const st = A.inputSettings();
  return `<details class="in-panel" id="inPanel"><summary>🎛️ อินพุตเสียง / ออดิโออินเทอร์เฟซ <span class="muted" id="inSum"></span></summary>
    <div class="controls">
      <label>อุปกรณ์ <select id="inDev"><option value="">ค่าเริ่มต้นของระบบ</option></select></label>
      <button class="btn sm" id="inRefresh">↻ รีเฟรช</button>
      <div class="seg" id="inCh"><button data-v="1">ช่อง 1</button><button data-v="2">ช่อง 2</button><button data-v="mix">รวม</button></div>
    </div>
    <div class="controls">
      <label>เกนอินพุต <input type="range" id="inGain" min="0" max="100" value="${gainToSlider(st.gain)}"> <b id="inGainV"></b></label>
      <label class="chk"><input type="checkbox" id="inMon" ${st.monitor ? 'checked' : ''}> มอนิเตอร์เสียง (ฟังเสียงกีตาร์ผ่านแอป)</label>
    </div>
    <div class="in-meters">${[0, 1].map((i) => `<div class="in-m" id="inM${i}"><span>ช่อง ${i + 1}</span><span class="in-bar"><i></i></span><span class="in-clip">CLIP</span><span class="in-db">—</span></div>`).join('')}</div>
    <div class="muted" id="inStatus">ยังไม่ได้เปิดอินพุต — กด "เริ่มฟัง" / "เปิดไมค์" ก่อน แล้วชื่ออุปกรณ์จะแสดงหลังอนุญาต</div>
    <ul class="muted in-help">
      <li>เสียบกีตาร์เข้าช่อง <b>Hi-Z / INST</b> ของออดิโออินเทอร์เฟซ (ถ้าเสียบช่อง LINE เสียงจะเบาและทุ้ม) แล้วเลือกอินเทอร์เฟซในช่อง "อุปกรณ์"</li>
      <li>อินเทอร์เฟซ 2 ช่องมักส่งกีตาร์มาแค่ช่อง 1 หรือช่อง 2 — เลือกช่องที่แถบสัญญาณขยับ (หรือ "รวม" ถ้าใช้ทั้งสองช่อง)</li>
      <li>ปรับปุ่มเกนบนอินเทอร์เฟซให้ดีดแรงสุดแล้ว <b>ไม่ขึ้น CLIP</b> จากนั้นค่อยใช้ "เกนอินพุต" ในแอปช่วยถ้าเสียงยังเบา (เกนในแอปไม่ช่วยแก้เสียงแตกจากอินเทอร์เฟซ)</li>
      <li>แอปปิด Echo cancellation / Noise suppression / Auto gain ให้อัตโนมัติ เพื่อให้จับระดับเสียงได้แม่น</li>
      <li>มอนิเตอร์ปิดไว้เป็นค่าเริ่มต้น: ถ้าเปิดขณะใช้ลำโพง (ไม่ใช่หูฟัง) อาจเกิดเสียงหอน และเสียงจะหน่วงกว่าเสียงจริงเล็กน้อย — ควรฟังผ่านช่อง Direct monitor ของอินเทอร์เฟซแทน</li>
      <li>iPad/iPhone: รองรับอินเทอร์เฟซ USB แบบ class-compliant (ต่อผ่าน USB-C หรืออะแดปเตอร์ Lightning) แต่ Safari อาจเลือกอุปกรณ์/ช่องได้จำกัด และมักให้มาแค่โมโน (ช่อง 1) — ถ้าเลือกไม่ได้ ให้เปลี่ยนอินพุตใน Control Center ของ iOS</li>
    </ul></details>`;
}

export function bindInputPanel(root, { getMic, restart }) {
  const st = () => A.inputSettings();
  const devSel = $('#inDev', root);
  const fill = async () => {
    const list = await A.listInputs().catch(() => []);
    const cur = st().deviceId;
    devSel.innerHTML = `<option value="">ค่าเริ่มต้นของระบบ</option>` + list.filter((d) => d.deviceId !== 'default' && d.deviceId !== 'communications').map((d, i) => `<option value="${d.deviceId}">${d.label || `อุปกรณ์อินพุต ${i + 1} (อนุญาตไมค์ก่อนเพื่อดูชื่อ)`}</option>`).join('');
    devSel.value = list.some((d) => d.deviceId === cur) ? cur : '';
  };
  fill();
  const onDevChange = () => fill();
  navigator.mediaDevices?.addEventListener?.('devicechange', onDevChange);
  $('#inRefresh', root).onclick = fill;
  devSel.onchange = async () => { A.saveInputSettings({ deviceId: devSel.value }); if (getMic()) { await restart(); fill(); } };
  const segs = [...root.querySelectorAll('#inCh button')];
  const markCh = () => segs.forEach((b) => b.classList.toggle('on', b.dataset.v === st().channel));
  segs.forEach((b) => (b.onclick = () => { A.saveInputSettings({ channel: b.dataset.v }); markCh(); getMic()?.applyRouting(b.dataset.v); }));
  markCh();
  const gv = () => { const g = st().gain; $('#inGainV', root).textContent = `${g >= 1 ? '+' : ''}${gainToDb(g).toFixed(1)} dB`; };
  $('#inGain', root).oninput = (e) => { const g = sliderToGain(+e.target.value); A.saveInputSettings({ gain: g }); getMic()?.setGain(g); gv(); };
  gv();
  $('#inMon', root).onchange = (e) => { if (e.target.checked && !confirm('เปิดมอนิเตอร์? ถ้าใช้ลำโพงอาจเกิดเสียงหอน (feedback) ควรใช้หูฟัง และเสียงจะหน่วงเล็กน้อย')) { e.target.checked = false; return; } A.saveInputSettings({ monitor: e.target.checked }); getMic()?.setMonitor(e.target.checked); };
  let raf = 0, lastStatus = '';
  const tick = () => {
    const m = getMic();
    for (const i of [0, 1]) {
      const el = $('#inM' + i, root); if (!el) return;
      const s = m?.chStats?.[i];
      const used = m?.routing?.routes.some(([ch]) => ch === i);
      el.classList.toggle('used', !!used); el.classList.toggle('absent', !!m && m.channelCount < i + 1);
      el.querySelector('i').style.width = s ? Math.max(0, Math.min(100, ((s.db + 60) / 60) * 100)) + '%' : '0%';
      el.querySelector('.in-clip').classList.toggle('on', !!s?.clipHold);
      el.querySelector('.in-db').textContent = s && isFinite(s.db) ? `${s.db.toFixed(0)} dB` : '—';
    }
    const status = m ? `ใช้: ${m.label || 'อุปกรณ์เริ่มต้น'} · ${m.channelCount} ช่อง · ฟังจาก${m.routing?.effective === 'mix' ? 'ช่อง 1+2' : 'ช่อง ' + m.routing?.effective}${m.routing?.fallback ? ' (อุปกรณ์มีช่องเดียว จึงใช้ช่อง 1)' : ''}${m.fellBack ? ' · ไม่พบอุปกรณ์ที่บันทึกไว้ ใช้ค่าเริ่มต้นแทน' : ''}` : 'ยังไม่ได้เปิดอินพุต — กด "เริ่มฟัง" / "เปิดไมค์" ก่อน แล้วชื่ออุปกรณ์จะแสดงหลังอนุญาต';
    if (status !== lastStatus) { $('#inStatus', root).textContent = status; $('#inSum', root).textContent = m ? `— ${m.label || 'อุปกรณ์เริ่มต้น'} · ${m.routing?.effective === 'mix' ? 'รวม' : 'ช่อง ' + m.routing?.effective}` : ''; lastStatus = status; if (m) fill(); }
    raf = requestAnimationFrame(tick);
  };
  tick();
  return () => { cancelAnimationFrame(raf); navigator.mediaDevices?.removeEventListener?.('devicechange', onDevChange); };
}
