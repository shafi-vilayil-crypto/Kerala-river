// Rain, one drop at a time. A leaf that is hit gives a tiny dull tap; the river gives a small round plop, because a
// drop folds in a bubble of air; and the forest far away is so many of them that only a hush is left. In light rain
// single drops can be heard, in heavy rain they melt together, and when it stops the trees go on dripping.
import { murmur } from './watersound.js';
import { clamp, smoothstep } from './util.js';

const TAU = Math.PI * 2, random = (seed) => { let s = seed; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const even = (L, R) => { let sum = 0; const n = L.length; for (let i = 0; i < n; i++) sum += L[i] * L[i] + R[i] * R[i]; const k = 0.12 / Math.sqrt(sum / (2 * n)); for (let i = 0; i < n; i++) { L[i] = Math.tanh(L[i] * k); R[i] = Math.tanh(R[i] * k); } return [L, R]; };

// Taps on leaves. count: per second; low, high: pitch of the leaf in Hz; ring: how fast the tap dies; big: how rare the loud ones are
export function* taps({ seconds, rate, count, low, high, ring, big, seed }) {
  const n = seconds * rate, L = new Float32Array(n), R = new Float32Array(n), rnd = random(seed), total = Math.round(count * seconds);
  for (let j = 0; j < total; j++) {
    const at = Math.floor(rnd() * n), hz = low * (high / low) ** ((rnd() + rnd()) / 2), d = ring * (hz / low) ** 0.6 * (0.7 + rnd() * 0.8), len = Math.floor(5 / d * rate), a = (0.10 + rnd() ** big) * (low / hz) ** 0.5, pan = 0.5 + (rnd() - 0.5) * 0.9, l = a * Math.cos(pan * Math.PI / 2), r = a * Math.sin(pan * Math.PI / 2), fall = Math.exp(-d / rate), ph = rnd() * TAU, soft = Math.max(4, rate / hz * 0.35); let env = 1, s = 0;
    for (let i = 0; i < len; i++) { s += ((rnd() * 2 - 1) - s) * 0.5; const v = (Math.sin(TAU * hz * i / rate + ph) * 0.55 + s * 0.8) * env * (i < soft ? i / soft : 1), k = (at + i) % n; env *= fall; L[k] += v * l; R[k] += v * r; }
    if (j % 150 === 0) yield null; // so the game never waits for it
  }
  yield even(L, R);
}
// The rain over the whole forest. Each side has its own noise; it runs twice round, so the end meets the beginning.
export function* hush({ seconds, rate, seed }) {
  const n = seconds * rate, out = [], rnd = random(seed);
  for (let side = 0; side < 2; side++) {
    const w = new Float32Array(n), o = new Float32Array(n); for (let i = 0; i < n; i++) w[i] = rnd() * 2 - 1; let a = 0, b = 0, c = 0, h = 0; const p = side * 2.1;
    for (let i = 0; i < n * 2; i++) { const x = w[i % n], t = (i % n) / n * TAU; a += (x - a) * 0.42; b += (a - b) * 0.10; c += (a - c) * 0.30; h += (c - h) * 0.045; if (i >= n) o[i - n] = (b * 1.5 + (c - h) * 0.42) * (0.86 + 0.09 * Math.sin(t * 2 + p) + 0.05 * Math.sin(t * 5 + p * 2)); if (i % 20000 === 0) yield null; }
    out.push(o);
  }
  yield even(...out);
}
export const RAIN = {
  hush: [hush, { seconds: 14, rate: 24000, seed: 3 }],
  leaves: [taps, { seconds: 11, rate: 32000, count: 1500, low: 700, high: 5200, ring: 330, big: 7, seed: 17 }], // steady rain in the trees
  few: [taps, { seconds: 16, rate: 32000, count: 34, low: 620, high: 3400, ring: 240, big: 4, seed: 41 }],       // the single drops of a light rain
  river: [murmur, { seconds: 12, rate: 32000, low: 1000, high: 4600, count: 330, gush: 0.12, rise: 0.16, seed: 59 }],
  drips: [murmur, { seconds: 19, rate: 24000, low: 420, high: 1500, count: 2.6, gush: 0.4, rise: 0.22, seed: 83 }], // big drops that gathered on a leaf first
};
// Thunder far away. The lightning is kilometres long, so its sound arrives in pieces, for seconds, and only the low part comes through.
// far: 0 … 1. Returns one channel.
export function* rumble({ rate, far, seed }) {
  const long = 7 + far * 3, n = Math.floor(long * rate), o = new Float32Array(n), rnd = random(seed), claps = []; for (let i = 0; i < 26; i++) claps.push([0.12 + rnd() ** 1.5 * (long - 3.6), 0.25 + rnd() * 1.1, 0.25 + rnd() * 0.75]); claps.push([0.5, 1.4, 1.1]);
  let a = 0, b = 0, c = 0, d = 0, top = 0; for (let i = 0; i < n; i++) {
    const t = i / rate; let e = 0; for (const [at, len, v] of claps) if (t > at && t < at + len * 5) { const u = t - at; e += v * Math.min(1, u / 0.09) * Math.exp(-u / len); }
    const cut = 1 - Math.exp(-TAU * (90 + 330 * (1 - far * 0.6) * Math.exp(-t * 0.55)) / rate); a += (rnd() * 2 - 1 - a) * cut; b += (a - b) * cut; c += (b - c) * cut; d += (c - d) * 0.008; o[i] = (c - d) * e * Math.exp(-t * 0.28) * Math.min(1, (long - t) / 1.5); top = Math.max(top, Math.abs(o[i])); if (i % 8000 === 0) yield null;
  }
  for (let i = 0; i < n; i++) o[i] /= top; yield o;
}

export class RainSound {
  constructor(fx, out) { this.fx = fx; this.c = fx.ctx; this.out = out; this.g = {}; this.wet = 0; }
  async work(steps) { let out, t = performance.now(); for (const v of steps) { if (v) out = v; if (performance.now() - t > 4) { await new Promise((r) => setTimeout(r, 0)); t = performance.now(); } } return out; }
  async fill() { const c = this.c; for (const [k, [make, o]] of Object.entries(RAIN)) { const l = await this.work(make(o)), b = c.createBuffer(2, l[0].length, o.rate), s = c.createBufferSource(), g = c.createGain(); l.forEach((d, i) => b.copyToChannel(d, i)); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(this.out); s.start(0, Math.random() * o.seconds); this.g[k] = g; } }
  // k: 0 dry … 1 downpour. land: 0 over the middle of the river … 1 among the trees. shut: under water or in the nest
  levels(k, land, height, shut) {
    const near = shut ? 0.45 : 1 / (1 + Math.max(height, 0) * 0.035), some = smoothstep(0.02, 0.12, k), full = k ** 0.9, open = 1 - land;
    return { hush: some * (0.05 + 0.26 * full) * (shut ? 0.6 : 1), leaves: some * full * (0.07 + 0.27 * land) * near, few: some * 0.16 * (1 - 0.6 * k) * (0.35 + 0.65 * land) * near, river: some * (0.03 + 0.20 * full) * (0.25 + 0.75 * open) * near, drips: this.wet * (0.02 + 0.13 * land) * near * (shut ? 0 : 1) };
  }
  update(dt, k, { land = 0, height = 0, shut = false } = {}) {
    this.wet = k > this.wet ? Math.min(k, this.wet + dt * 0.08) : Math.max(k, this.wet - dt / 70); const t = this.c.currentTime, gust = 1 + 0.10 * Math.sin(t * 0.31) + 0.07 * Math.sin(t * 0.83 + 1), v = this.levels(k, land, height, shut);
    for (const n in this.g) this.g[n].gain.setTargetAtTime(this.fx.muted ? 0 : v[n] * (n === 'drips' ? 1 : gust), t, 0.6);
  }
  // far: 0 … 1; wait: seconds after the light, as sound is slower than light
  async thunder(far = 0.6, wait = 0) {
    const c = this.c, due = c.currentTime + wait, d = await this.work(rumble({ rate: 12000, far, seed: Math.floor(Math.random() * 1e9) })); if (this.fx.muted) return; const b = c.createBuffer(1, d.length, 12000), s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), at = Math.max(due, c.currentTime + 0.02), side = Math.random() * 0.8 - 0.4;
    b.copyToChannel(d, 0); s.buffer = b; g.gain.value = 0.42 - 0.24 * clamp(far, 0, 1); p.pan.setValueAtTime(side, at); p.pan.linearRampToValueAtTime(-side, at + 6); s.connect(g); g.connect(p); p.connect(this.out); s.start(at);
  }
}
