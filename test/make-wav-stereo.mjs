import fs from 'fs';
// stereo: L = near-silence, R = the mono note sequence from /tmp/gt-notes.wav
const m = fs.readFileSync('/tmp/gt-notes.wav'); const n = (m.length - 44) / 2, sr = 48000;
const buf = Buffer.alloc(44 + n * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
for (let i = 0; i < n; i++) { buf.writeInt16LE(Math.round(Math.sin(i * 0.37) * 8), 44 + i * 4); buf.writeInt16LE(m.readInt16LE(44 + i * 2), 46 + i * 4); }
fs.writeFileSync('/tmp/gt-stereo.wav', buf); console.log('stereo wav', n / sr, 's');
