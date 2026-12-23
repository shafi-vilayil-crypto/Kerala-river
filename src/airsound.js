// The living sounds of the banks: small birds in the morning, jackals and dogs far off at dusk, crickets and
// cheeveedu (cicadas) at night. And what a factory does to all of it: the birds fall silent, and a low machine
// is left. Every voice is worked out here from pitch curves; there are no recordings.
import { clamp, smoothstep } from './util.js';

const TAU = Math.PI * 2, R = (a, b) => a + Math.random() * (b - a), P = (l) => l[Math.floor(Math.random() * l.length)];

// A voice is a list of notes: [start, length, pitches along the way, loudness]. Times in seconds, pitches in Hz.
const BIRDS = {
  // magpie-robin (mannathikkili): a slow, sweet, never quite repeated whistle
  robin: { near: 0.055, notes() { const l = [], k = R(0.92, 1.08); let t = 0; for (let i = 3 + Math.floor(R(0, 4)); i > 0; i--) { const f = R(2100, 3500) * k, d = R(0.09, 0.28); l.push([t, d, P([[f, f * 1.22], [f * 1.18, f], [f, f * 1.15, f * 0.94], [f, f]]), R(0.6, 1)]); t += d + R(0.03, 0.13); } return l; } },
  // red-whiskered bulbul: a quick, cheerful run of three or four
  bulbul: { near: 0.045, notes() { const f = R(1900, 2300), l = [[0, 0.09, [f, f * 1.25], 0.8], [0.13, 0.07, [f * 1.4, f * 1.2], 0.9], [0.23, 0.15, [f * 1.15, f * 1.5, f * 1.1], 1]]; return Math.random() < 0.5 ? l : [...l, [0.43, 0.12, [f * 1.3, f], 0.7]]; } },
  // tailorbird: loud for its size, the same two notes over and over
  tailor: { near: 0.026, notes() { const f = R(3300, 3900), l = []; for (let i = 0, n = 4 + Math.floor(R(0, 5)); i < n; i++) l.push([i * 0.27, 0.06, [f, f * 1.28], 0.7], [i * 0.27 + 0.085, 0.07, [f * 1.2, f * 0.9], 1]); return l; } },
  // sunbird: tiny bright drops of sound
  sunbird: { near: 0.018, notes() { const l = []; let t = 0; for (let i = 5 + Math.floor(R(0, 7)); i > 0; i--) { const f = R(4300, 5600); l.push([t, 0.045, [f, f * 0.82], R(0.5, 1)]); t += R(0.08, 0.17); } return l; } },
  // spotted dove: soft and low, from somewhere in the shade
  dove: { near: 0.05, notes() { const f = R(500, 570); return [[0, 0.16, [f, f * 1.06], 0.6], [0.24, 0.16, [f, f * 1.06], 0.7], [0.50, 0.52, [f * 1.08, f * 1.12, f * 0.95], 1]]; } },
  // koel (kuyil): each call a little higher than the last
  koel: { near: 0.034, far: true, notes() { const l = [], f = R(880, 980), n = 4 + Math.floor(R(0, 4)); for (let i = 0; i < n; i++) { const k = 1 + i * 0.055; l.push([i * 1.05, 0.14, [f * k, f * k * 1.05], 0.5], [i * 1.05 + 0.19, 0.42, [f * k * 1.18, f * k * 1.55, f * k * 1.42], 0.6 + 0.4 * i / n]); } return l; } },
};
// jackals (kurukkan): one begins, the others climb in after it, and it ends in yelps
function jackals() { const l = [], n = 3 + Math.floor(R(0, 2)); for (let i = 0; i < n; i++) { const t = i * R(0.7, 1.2), f = R(430, 560) * (1 + i * 0.06), d = R(1.5, 2.4); l.push([t, d, [f, f * 1.55, f * 1.72, f * 1.66, f * 1.2], 1 - i * 0.12]); } let t = n * 0.9 + 1.3; for (let i = 5 + Math.floor(R(0, 6)); i > 0; i--) { const f = R(720, 1050); l.push([t, 0.13, [f, f * 1.35, f * 0.9], R(0.3, 0.6)]); t += R(0.14, 0.32); } return l; }
// a village dog that answers them (ooriyidal): long, and falling at the end
function dog() { const l = []; let t = 0; for (let i = 1 + Math.floor(R(0, 2)); i > 0; i--) { const f = R(300, 380), d = R(1.8, 2.7); l.push([t, d, [f, f * 1.38, f * 1.45, f * 1.4, f * 1.36, f * 0.95], 1]); t += d + R(0.7, 1.4); } return l; }

// ---- loops that never sound the same twice, because their lengths differ
const loop = (seconds, rate, seed) => { let s = seed; const n = seconds * rate, L = new Float32Array(n), Q = new Float32Array(n), rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; return { n, L, Q, rnd }; };
// field crickets: each has its own pitch, place and rhythm, and rests now and then
export function* crickets({ seconds, rate }) {
  const { n, L, Q, rnd } = loop(seconds, rate, 11); for (let c = 0; c < 7; c++) {
    const hz = 3300 + rnd() * 1300, every = 0.55 + rnd() * 0.75, pulses = 3 + Math.floor(rnd() * 2), pan = rnd(), a = (0.25 + rnd() * 0.75) * 0.5, l = Math.cos(pan * Math.PI / 2) * a, r = Math.sin(pan * Math.PI / 2) * a; let rest = 0;
    for (let k = 0, m = Math.floor(seconds / every); k < m; k++) { if (rest > 0) { rest--; continue; } if (rnd() < 0.07) rest = 2 + Math.floor(rnd() * 5); const t0 = k * seconds / m + rnd() * 0.03; for (let p = 0; p < pulses; p++) { const at = Math.floor((t0 + p * 0.038) * rate), len = Math.floor(0.024 * rate); for (let i = 0; i < len; i++) { const v = Math.sin(TAU * hz * i / rate) * Math.sin(Math.PI * i / len) ** 2 * (0.6 + p * 0.15), j = (at + i) % n; L[j] += v * l; Q[j] += v * r; } } }
    yield null;
  } yield [L, Q];
}
// cheeveedu: a thin, even shimmer from the trees that swells and sinks
export function* cicadas({ seconds, rate }) {
  const { n, L, Q, rnd } = loop(seconds, rate, 29), whole = (hz) => Math.round(hz * seconds) / seconds; for (let c = 0; c < 6; c++) {
    const hz = whole(3900 + rnd() * 900), beat = whole(38 + rnd() * 34), slow = whole(0.11 + rnd() * 0.2), ph = rnd() * TAU, pan = rnd(), l = Math.cos(pan * Math.PI / 2) * 0.16, r = Math.sin(pan * Math.PI / 2) * 0.16;
    for (let i = 0; i < n; i++) { const t = i / rate, v = Math.sin(TAU * hz * t) * (0.5 + 0.5 * Math.sin(TAU * beat * t)) ** 2 * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(TAU * slow * t + ph)) ** 2); L[i] += v * l; Q[i] += v * r; if (i % 60000 === 0) yield null; }
  } yield [L, Q];
}
// a factory across the water: a hum that is slightly out of tune with itself, a slow press, a leak of steam
export function* machine({ seconds, rate }) {
  const { n, L, Q, rnd } = loop(seconds, rate, 47); let s1 = 0, s2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate, hum = Math.sin(TAU * 50 * t) * 0.30 + Math.sin(TAU * 100 * t) * 0.22 + Math.sin(TAU * 106 * t) * 0.13 + Math.sin(TAU * 150 * t) * 0.07 + Math.sin(TAU * 212 * t) * 0.035 * (1 + Math.sin(TAU * 0.25 * t)), u = (t % 1) / 1, press = Math.sin(TAU * (74 * u - 26 * u * u)) * Math.exp(-u * 11) * 0.42 * Math.min(1, u * 60), v = ((t + 0.5) % 1), clank = (Math.sin(TAU * 431 * v) + Math.sin(TAU * 677 * v) * 0.6) * Math.exp(-v * 26) * 0.045;
    const w = rnd() * 2 - 1; s1 += (w - s1) * 0.22; s2 += (s1 - s2) * 0.05; const steam = (s1 - s2) * 0.10 * Math.max(0, Math.sin(TAU * t / 4)) ** 3, x = hum * (0.86 + 0.14 * Math.sin(TAU * 0.5 * t)) + press; L[i] = x + clank + steam * 0.6; Q[i] = x + clank * 0.6 + steam; if (i % 30000 === 0) yield null;
  } yield [L, Q];
}

export class AirSound {
  // fx: the game's sound; out: where these sounds go
  constructor(fx, out) {
    this.fx = fx; this.c = fx.ctx; this.out = out; this.next = 1.5; this.howl = 6; this.g = {};
    // near voices go straight out, far ones through leaves and distance
    this.far = this.c.createBiquadFilter(); this.far.type = 'lowpass'; this.far.frequency.value = 1500; this.far.connect(out); this.echo = this.c.createConvolver(); const n = Math.round(this.c.sampleRate * 2.2), b = this.c.createBuffer(2, n, this.c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let j = 0; j < n; j++) d[j] = (Math.random() * 2 - 1) * (1 - j / n) ** 3 * (j < 900 ? 0 : 1); } this.echo.buffer = b; const wet = this.c.createGain(); wet.gain.value = 0.10; this.echo.connect(wet); wet.connect(this.far);
  }
  async fill() { // the loops, made in small steps so that the game never waits
    for (const [k, make, o] of [['crickets', crickets, { seconds: 13, rate: 24000 }], ['cicadas', cicadas, { seconds: 17, rate: 24000 }], ['machine', machine, { seconds: 8, rate: 16000 }]]) {
      let out, t = performance.now(); for (const v of make(o)) { if (v) out = v; if (performance.now() - t > 4) { await new Promise((r) => setTimeout(r, 0)); t = performance.now(); } }
      const b = this.c.createBuffer(2, out[0].length, o.rate), s = this.c.createBufferSource(), g = this.c.createGain(); out.forEach((d, i) => b.copyToChannel(d, i)); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(this.out); s.start(0, Math.random() * 5); this.g[k] = g;
    }
  }
  sing(notes, loud, { far = false, pan = R(-0.8, 0.8), type = 'sine', wave = 0 } = {}) {
    const c = this.c, t0 = c.currentTime + 0.03, p = c.createStereoPanner(), bus = c.createGain(); p.pan.value = pan; bus.gain.value = loud; bus.connect(p); p.connect(far ? this.far : this.out); if (far) p.connect(this.echo); let end = 0;
    for (const [at, d, pitch, v] of notes) {
      const o = c.createOscillator(), g = c.createGain(), t = t0 + at, soft = Math.min(0.12, d * 0.3); o.type = type; o.connect(g); g.connect(bus); o.frequency.setValueAtTime(pitch[0], t); pitch.slice(1).forEach((f, i, l) => o.frequency.exponentialRampToValueAtTime(f, t + d * (i + 1) / l.length));
      if (wave) { const w = c.createOscillator(), a = c.createGain(); w.frequency.value = R(4.5, 6); a.gain.value = pitch[0] * wave; w.connect(a); a.connect(o.frequency); w.start(t); w.stop(t + d); }
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + soft); g.gain.setValueAtTime(v, t + d * 0.6); g.gain.linearRampToValueAtTime(0.0001, t + d); o.start(t); o.stop(t + d + 0.02); end = Math.max(end, at + d);
    }
    return end;
  }
  // t: time of day 0 … 1 (see dayLabel in world.js). works: 0 … 1, how near a factory is. hush: under water, in the nest
  update(dt, { t, works, rain, hush }) {
    const now = this.c.currentTime, on = this.fx.muted ? 0 : 1, free = (1 - works) ** 2 * (1 - 0.8 * rain) * hush, set = (k, v) => { if (this.g[k]) this.g[k].gain.setTargetAtTime(on * v, now, 0.8); };
    const night = smoothstep(0.47, 0.58, t) * (1 - smoothstep(0.93, 0.985, t)), dusk = smoothstep(0.42, 0.48, t) * (1 - smoothstep(0.60, 0.68, t)), dawn = t > 0.5 ? smoothstep(0.93, 0.99, t) : 1 - smoothstep(0.16, 0.30, t), day = t > 0.93 || t < 0.52 ? 1 : 0; this.state = { night, dusk, dawn };
    set('crickets', night * free * 0.15); set('cicadas', (night * 0.075 + dusk * 0.03) * free); set('machine', works ** 1.5 * (0.35 + 0.65 * hush) * 0.085);
    if (!on || hush < 0.5) return;
    if ((this.next -= dt) < 0) { // a bird: often in the morning, now and then at noon, a last few in the evening
      this.next = R(0.8, 2.6) / (0.22 + 0.78 * dawn); if (day && Math.random() < free * (t > 0.42 && t < 0.52 ? 0.5 : 1)) { const k = P(dawn > 0.4 ? ['robin', 'robin', 'bulbul', 'bulbul', 'tailor', 'sunbird', 'sunbird', 'dove', 'koel'] : ['bulbul', 'sunbird', 'dove', 'dove', 'tailor']), b = BIRDS[k]; if (k !== this.last || Math.random() < 0.3) { this.last = k; this.next += this.sing(b.notes(), b.near * R(0.3, 1), { far: !!b.far }) * 0.5; } }
    }
    if ((this.howl -= dt) < 0) { // jackals and dogs: far away, and not often
      this.howl = R(24, 46); if (Math.random() < dusk * free + 0.12 * night * free) { this.sing(jackals(), 0.036, { far: true, type: 'triangle', wave: 0.012 }); if (Math.random() < 0.75) setTimeout(() => { if (!this.fx.muted) this.sing(dog(), 0.030, { far: true, type: 'triangle', wave: 0.018 }); }, R(3500, 6500)); }
    }
  }
}
export const nearWorks = (p, chimneys = []) => chimneys.reduce((k, c) => Math.max(k, 1 - smoothstep(45, 165, Math.hypot(p.x - c.x, p.z - c.z))), 0);
