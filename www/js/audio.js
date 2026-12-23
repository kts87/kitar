import { sampleFor } from './tones.js';
// ===== Web Audio: plucked-string synth, metronome, microphone pitch tracking =====
import { midiToFreq } from './theory.js';
import { detectPitch, ksRender } from './practice.js';

let ctx = null;
export function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
const cache = new Map();
function pluckBuffer(midi) {
  const sample = sampleFor(midi);
  if (sample) return sample;
  if (cache.has(midi)) return cache.get(midi);
  const c = ac(), sr = c.sampleRate;
  const r = ksRender(midiToFreq(midi), sr, Math.floor(sr * 2.5));
  const buf = c.createBuffer(1, r.data.length, sr);
  buf.getChannelData(0).set(r.data);
  const item = { buf, rate: r.rate };
  cache.set(midi, item);
  return item;
}
export function playMidi(midi, { when = 0, dur = 1.4, gain = 0.35, pluck = true } = {}) {
  const c = ac(), t = when || c.currentTime;
  const g = c.createGain();
  g.connect(c.destination);
  if (pluck) {
    const src = c.createBufferSource();
    const it = pluckBuffer(midi);
    src.buffer = it.buf; src.playbackRate.value = it.rate;
    g.gain.setValueAtTime(gain, t);
    g.gain.setValueAtTime(gain, t + dur);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.6);
    src.connect(g); src.start(t); src.stop(t + dur + 0.7);
  } else {
    const f = midiToFreq(midi);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    [1, 2, 3].forEach((h, i) => { const o = c.createOscillator(); const og = c.createGain(); og.gain.value = [1, 0.35, 0.15][i]; o.frequency.value = f * h; o.connect(og).connect(g); o.start(t); o.stop(t + dur + 0.05); });
  }
}
export function playChord(midis, { strum = 0.03, ...o } = {}) {
  const t = ac().currentTime + 0.02;
  midis.forEach((m, i) => playMidi(m, { ...o, when: t + i * strum }));
}
export function click(when, accent) {
  const c = ac(), o = c.createOscillator(), g = c.createGain();
  o.frequency.value = accent ? 1760 : 1100;
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(accent ? 0.6 : 0.35, when + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
  o.connect(g).connect(c.destination); o.start(when); o.stop(when + 0.06);
}

// Lookahead metronome scheduler
export class Metronome {
  constructor() { this.muted = false; this.bpm = 80; this.beats = 4; this.sub = 1; this.running = false; this.onBeat = null; this.queue = []; this.accentOn = true; }
  start() {
    const c = ac(); this.running = true; this.next = c.currentTime + 0.08; this.count = 0;
    this.timer = setInterval(() => this.tick(), 25); this.raf();
  }
  stop() { this.running = false; clearInterval(this.timer); cancelAnimationFrame(this.rafId); this.queue = []; }
  tick() {
    const c = ac();
    while (this.next < c.currentTime + 0.12) {
      const pulse = this.count % (this.beats * this.sub);
      const isBeat = pulse % this.sub === 0;
      if (!this.muted) {
        if (isBeat) click(this.next, this.accentOn && pulse === 0);
        else subClick(this.next);
      }
      this.queue.push({ t: this.next, beat: Math.floor(pulse / this.sub), isBeat });
      this.next += 60 / this.bpm / this.sub; this.count++;
    }
  }
  raf() {
    const loop = () => { const now = ac().currentTime; while (this.queue.length && this.queue[0].t <= now) { const q = this.queue.shift(); if (q.isBeat && this.onBeat) this.onBeat(q.beat, q.t); } if (this.running) this.rafId = requestAnimationFrame(loop); };
    this.rafId = requestAnimationFrame(loop);
  }
}
function subClick(when) {
  const c = ac(), o = c.createOscillator(), g = c.createGain();
  o.frequency.value = 800; g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(0.12, when + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, when + 0.03);
  o.connect(g).connect(c.destination); o.start(when); o.stop(when + 0.04);
}

// Microphone / audio-interface input with device, channel (1 / 2 / mix), gain, meters, clip and optional monitor
import { channelRouting, levelStats, pickInputDevice } from './practice.js';
export const INPUT_DEFAULTS = { deviceId: '', channel: '1', gain: 1, monitor: false };
// monitor is session-only (sessionStorage) so it never switches itself back on after a reload → no surprise feedback
const monOn = () => { try { return sessionStorage.getItem('gt.inMon') === '1'; } catch { return false; } };
export function inputSettings() { let v = {}; try { v = JSON.parse(localStorage.getItem('gt.input') || '{}'); } catch {} return { ...INPUT_DEFAULTS, ...v, monitor: monOn() }; }
export function saveInputSettings(p) {
  const { monitor, ...rest } = { ...inputSettings(), ...p };
  if ('monitor' in p) try { sessionStorage.setItem('gt.inMon', p.monitor ? '1' : '0'); } catch {}
  try { localStorage.setItem('gt.input', JSON.stringify(rest)); } catch {}
}
export async function listInputs() {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput');
}
const ACTIVE = new Set();
export class Mic {
  constructor() { this.on = false; this.freq = -1; this.level = 0; this.chStats = []; this.clipUntil = [0, 0]; this.fellBack = false; this.channelCount = 1; }
  async start(opts = {}) {
    const c = ac();
    this.opts = { ...inputSettings(), ...opts };
    let devId = this.opts.deviceId;
    try { const pick = pickInputDevice(await navigator.mediaDevices.enumerateDevices(), devId); if (devId && pick.fellBack) { devId = ''; this.fellBack = true; } } catch {}
    const base = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 2 } };
    try { this.stream = await navigator.mediaDevices.getUserMedia({ audio: devId ? { ...base, deviceId: { exact: devId } } : base }); }
    catch (e) { if (!devId || e.name === 'NotAllowedError') throw e; this.fellBack = true; this.stream = await navigator.mediaDevices.getUserMedia({ audio: base }); }
    const tr = this.stream.getAudioTracks()[0];
    const st = tr?.getSettings?.() || {};
    this.deviceId = st.deviceId || devId; this.label = tr?.label || '';
    this.src = c.createMediaStreamSource(this.stream);
    this.channelCount = Math.max(1, Math.min(2, st.channelCount || this.src.channelCount || 1));
    this.split = c.createChannelSplitter(2);
    this.src.connect(this.split);
    this.chAn = [0, 1].map((i) => { const a = c.createAnalyser(); a.fftSize = 2048; this.split.connect(a, i); return a; });
    this.chBuf = this.chAn.map((a) => new Float32Array(a.fftSize));
    this.sel = c.createGain(); this.gainNode = c.createGain(); this.mon = c.createGain(); this.mon.gain.value = 0;
    this.an = c.createAnalyser(); this.an.fftSize = 2048;
    this.sel.connect(this.gainNode); this.gainNode.connect(this.an); this.gainNode.connect(this.mon); this.mon.connect(c.destination);
    this.buf = new Float32Array(this.an.fftSize);
    this.applyRouting(); this.setGain(this.opts.gain); this.setMonitor(this.opts.monitor);
    this.on = true; ACTIVE.add(this);
    return this;
  }
  applyRouting(channel = this.opts.channel) {
    this.opts.channel = channel;
    this.routeWeights?.forEach((g) => { try { g.disconnect(); } catch {} });
    const r = channelRouting(channel, this.channelCount);
    this.routing = r;
    this.routeWeights = r.routes.map(([ch, w]) => { const g = ac().createGain(); g.gain.value = w; this.split.connect(g, ch); g.connect(this.sel); return g; });
  }
  setGain(g) { this.opts.gain = g; if (this.gainNode) this.gainNode.gain.value = g; }
  setMonitor(on) { this.opts.monitor = on; if (this.mon) this.mon.gain.setTargetAtTime(on ? 1 : 0, ac().currentTime, 0.02); }
  readChannels() {
    const now = performance.now();
    this.chStats = this.chAn.map((a, i) => { a.getFloatTimeDomainData(this.chBuf[i]); const s = levelStats(this.chBuf[i]); if (s.clip) this.clipUntil[i] = now + 1500; return { ...s, clipHold: this.clipUntil[i] > now }; });
    return this.chStats;
  }
  read(minRms = 0.008) {
    if (!this.on) return -1;
    this.an.getFloatTimeDomainData(this.buf);
    let s = 0; for (let i = 0; i < this.buf.length; i++) s += this.buf[i] * this.buf[i];
    this.level = Math.sqrt(s / this.buf.length);
    this.readChannels();
    this.freq = detectPitch(this.buf, ac().sampleRate, { minRms });
    return this.freq;
  }
  stop() { if (this.stream) this.stream.getTracks().forEach((t) => t.stop()); try { this.mon?.disconnect(); this.src?.disconnect(); } catch {} this.on = false; ACTIVE.delete(this); }
}
export const activeMics = () => [...ACTIVE];

// One independent playback session per chord viewer.
export function soundStrings(events, highlight = () => {}) {
  const c = ac();
  const voices = events.map(e => ({ ...e, ...pluckBuffer(e.midi) }));
  const start = c.currentTime + 0.025;
  const bus = c.createGain();
  bus.gain.value = voices.length > 1 ? 0.15 : 0.36;
  bus.connect(c.destination);
  const timers = [];
  const sources = voices.map(({ string, buf, rate, delay = 0 }) => {
    const t = start + delay;
    const src = c.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const tone = c.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.setValueAtTime(6200 - string * 420, t);
    tone.frequency.exponentialRampToValueAtTime(2300 - string * 190, t + 0.55);
    const gain = c.createGain();
    gain.gain.setValueAtTime(1, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 2.35);
    src.connect(tone).connect(gain).connect(bus);
    src.start(t);
    timers.push(setTimeout(() => highlight(string), (t - c.currentTime) * 1000));
    return src;
  });
  return () => {
    timers.forEach(clearTimeout);
    bus.gain.setTargetAtTime(0, c.currentTime, 0.006);
    sources.forEach(src => src.stop(c.currentTime + 0.03));
  };
}
