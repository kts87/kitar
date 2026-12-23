import { ksRender } from '../www/js/practice.js';
import { midiToFreq } from '../www/js/theory.js';
import fs from 'fs';
const sr = 48000, seq = [57, 60, 62, 63, 64, 67, 69, 40, 52, 70]; // A3 C4 D4 Eb4(out) E4 G4 A4 E2 E3 Bb4(out)
const parts = [];
for (const m of seq) { const r = ksRender(midiToFreq(m), sr, Math.round(sr * 0.9 / r0(m)), m); parts.push(resample(r.data, r.rate)); parts.push(new Float32Array(Math.round(sr * 0.25))); }
function r0() { return 1; }
function resample(d, rate) { const n = Math.floor(d.length / rate), o = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * rate, k = Math.floor(x), fr = x - k; o[i] = (d[k] * (1 - fr) + (d[k + 1] ?? 0) * fr) * 0.5 * Math.exp(-i / sr * 1.5); } return o; }
const total = parts.reduce((a, p) => a + p.length, 0), buf = Buffer.alloc(44 + total * 2);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + total * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(total * 2, 40);
let o = 44; for (const p of parts) for (const v of p) { buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(v * 32767))), o); o += 2; }
fs.writeFileSync('/tmp/gt-notes.wav', buf); console.log('wav', (total / sr).toFixed(2), 's');
