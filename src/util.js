export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const sign = (v) => (v < 0 ? -1 : 1);
export const approach = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
// the short way round from one heading to another
export const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
export function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Cheap 2-D value noise from layered sines; good enough for banks and hills.
export function noise2(x, z) {
  return (Math.sin(x * 0.11 + z * 0.07) + Math.sin(x * 0.053 - z * 0.091 + 1.7) * 0.8
    + Math.sin(x * 0.23 + 3.1) * Math.sin(z * 0.19 + 0.4) * 0.6) / 2.4;
}
