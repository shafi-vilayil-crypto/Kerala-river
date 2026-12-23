// The sound of the river, worked out from how water makes sound. A stream murmurs because it folds
// in small air bubbles, and each one rings like a tiny bell while it closes: big bubbles low, small
// ones high, the pitch rising slightly as the bubble nears the surface. Thousands of them, in uneven
// gushes, are a brook. (Bubble pitch: Minnaert 1933. Damping and rise: van den Doel 2005.)
//
// low, high    range of pitches in Hz      count   bubbles per second
// gush         0 = even … 1 = in surges    rise    how strongly the pitch slides up
export function* murmur({ seconds, rate, low, high, count, gush = 0.6, rise = 0.1, seed = 1 }) {
  const n = Math.floor(seconds * rate), L = new Float32Array(n), R = new Float32Array(n), TAU = Math.PI * 2;
  let s = seed; const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // Several slow swells that all fit a whole number of times, so the end meets the beginning.
  const swells = Array.from({ length: 9 }, (_, i) => ({ k: Math.max(1, Math.round(seconds * (0.13 * 1.62 ** i))), p: rnd() * TAU, a: 1 / (1 + i * 0.35) }));
  const flow = (t) => { let v = 0; for (const w of swells) v += Math.sin(TAU * w.k * t / seconds + w.p) * w.a; return Math.exp(v * gush * 0.75); };
  const total = Math.round(count * seconds); let done = 0, most = 0; for (let i = 0; i < 400; i++) most = Math.max(most, flow(i / 400 * seconds));
  while (done < total) {
    const t0 = rnd() * seconds, f = flow(t0); if (rnd() * most > f) continue; done++;
    // a gush often leaves a little run of bubbles, each smaller than the last: the "glug" in the murmur
    const run = rnd() < 0.16 ? 2 + Math.floor(rnd() * 4) : 1; let hz = low * (high / low) ** (((rnd() + rnd()) / 2) ** 1.25), at = t0; const pan = 0.5 + (rnd() - 0.5) * 0.85, loud = (0.12 + rnd() ** 4) * (low / hz) ** 0.55;
    for (let j = 0; j < run; j++) {
      const r = 3.26 / hz, d = 0.13 / r + 0.0072 * r ** -1.5, slide = rise * d * (0.4 + rnd() * 1.4), len = Math.min(Math.floor(5.5 / d * rate), n - 1), start = Math.floor(at * rate), a = loud * 0.8 ** j, l = a * Math.cos(pan * Math.PI / 2), q = a * Math.sin(pan * Math.PI / 2), fall = Math.exp(-d / rate), soft = Math.max(8, rate / hz * 0.5);
      let env = 1, ph = 0; for (let i = 0; i < len; i++) { const t = i / rate; ph += TAU * hz * (1 + Math.min(slide * t, 0.9)) / rate; const v = Math.sin(ph) * env * (i < soft ? i / soft : 1); env *= fall; const k = (start + i) % n; L[k] += v * l; R[k] += v * q; }
      at += (1.2 + rnd() * 2.2) / d; hz *= 1.06 + rnd() * 0.16;
    }
    if (done % 60 === 0) yield null; // so the game never waits for it
  }
  let sum = 0; for (let i = 0; i < n; i++) sum += L[i] * L[i] + R[i] * R[i]; const k = 0.12 / Math.sqrt(sum / (2 * n));
  for (let i = 0; i < n; i++) { L[i] = Math.tanh(L[i] * k); R[i] = Math.tanh(R[i] * k); }
  yield [L, R];
}
// Three voices of the same river. Their lengths differ, so together they never repeat in the same way.
export const WATER = {
  deep: { seconds: 13, rate: 24000, low: 190, high: 760, count: 95, gush: 0.75, rise: 0.12, seed: 5 },     // the body: slow glugs under the bank
  brook: { seconds: 17, rate: 32000, low: 480, high: 2100, count: 260, gush: 0.6, rise: 0.1, seed: 23 },   // the murmur itself
  drops: { seconds: 11, rate: 32000, low: 1500, high: 5200, count: 420, gush: 0.5, rise: 0.06, seed: 71 }, // light on the stones
};
