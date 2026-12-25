// The way round for voice when two browsers cannot reach each other directly, as on many mobile networks: small pieces of
// sound go over the line to the team server, which hands them on and keeps nothing.
// One piece is 60 ms, squeezed to four bits a sample (IMA ADPCM, which every browser can do in a few lines) and complete
// in itself, so a lost one is only a short gap. [number 2 bytes, start value 2, step 1, samples 480]
const STEPS = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767];
const TURN = [-1, -1, -1, -1, 2, 4, 6, 8], N = 960, SIZE = 5 + N / 2, RATE = 16000, LEAD = 0.14, LATE = 0.6; // LEAD: how long a piece waits, so that an uneven line does not stutter
const hold = (v, a, b) => (v < a ? a : v > b ? b : v);
const next = (s, code) => { const q = STEPS[s.i]; let d = q >> 3; if (code & 4) d += q; if (code & 2) d += q >> 1; if (code & 1) d += q >> 2; s.v = hold(s.v + (code & 8 ? -d : d), -32768, 32767); s.i = hold(s.i + TURN[code & 7], 0, 88); return s.v; };
export function squeeze(f, no, s) {
  const b = new Uint8Array(SIZE), w = new DataView(b.buffer); w.setUint16(0, no & 65535); w.setInt16(2, s.v); b[4] = s.i;
  for (let i = 0; i < N; i++) { const d = Math.round(hold(f[i], -1, 1) * 32767) - s.v, q = STEPS[s.i]; let e = Math.abs(d), c = d < 0 ? 8 : 0; if (e >= q) { c |= 4; e -= q; } if (e >= q >> 1) { c |= 2; e -= q >> 1; } if (e >= q >> 2) c |= 1; next(s, c); b[5 + (i >> 1)] |= i & 1 ? c << 4 : c; }
  return b;
}
export function open(b) {
  if (b.length !== SIZE) return null; const w = new DataView(b.buffer, b.byteOffset, SIZE), s = { v: w.getInt16(2), i: Math.min(b[4], 88) }, f = new Float32Array(N); for (let i = 0; i < N; i++) f[i] = next(s, i & 1 ? b[5 + (i >> 1)] >> 4 : b[5 + (i >> 1)] & 15) / 32768; return { no: w.getUint16(0), f };
}

// my microphone, piece by piece. The last few are kept back, so that the first sound of a word is not cut off.
export class Tap {
  constructor(ctx, mic, send, failed) { this.ctx = ctx; this.send = send; this.kept = []; this.no = 0; this.s = { v: 0, i: 0 }; this.live = false; this.start(mic).catch(() => { if (!this.over) { this.stop(); failed(); } }); }
  async start(mic) {
    const c = this.ctx; if (!c.tapReady) c.tapReady = c.audioWorklet.addModule(new URL('./voicetap.js', import.meta.url)).catch((e) => { c.tapReady = null; throw e; }); await c.tapReady; if (this.over) return;
    this.from = c.createMediaStreamSource(mic); this.node = new AudioWorkletNode(c, 'voicetap'); this.quiet = c.createGain(); this.quiet.gain.value = 0; this.from.connect(this.node).connect(this.quiet).connect(c.destination); // a silent end, or the browser does not run it
    this.node.port.onmessage = (e) => { if (this.over) return; this.kept.push(e.data); if (this.live) for (const f of this.kept.splice(0)) this.send(squeeze(f, this.no++, this.s)); else if (this.kept.length > 3) this.kept.shift(); };
  }
  stop() { this.over = true; this.kept = []; for (const n of [this.from, this.node, this.quiet]) if (n) n.disconnect(); if (this.node) this.node.port.onmessage = null; }
}

// a friend's voice, put together again
export class Ear {
  constructor(ctx) { this.ctx = ctx; this.gain = ctx.createGain(); this.gain.connect(ctx.destination); this.at = 0; this.got = 0; this.energy = 0; }
  take(b) {
    const p = open(b), c = this.ctx; if (!p || c.state !== 'running') return; const now = c.currentTime; this.got++; for (const v of p.f) this.energy += v * v;
    if (this.at < now + 0.01) this.at = now + LEAD; else if (this.at > now + LATE) return; // too far behind: skip rather than talk late
    const a = c.createBuffer(1, N, RATE), n = c.createBufferSource(); a.copyToChannel(p.f, 0); n.buffer = a; n.connect(this.gain); n.start(this.at); this.at += N / RATE;
  }
  loud(v) { this.gain.gain.value = v; }
  stop() { this.gain.disconnect(); }
}
