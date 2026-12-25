// The map: a real 13 km reach of the Chaliyar River in Kerala, near Areekode.
// Its course and bank-to-bank width come from OpenStreetMap (© OpenStreetMap contributors, ODbL),
// scaled about 1:7 along the river and less across; the bends are softened so you can fly them.
// World axes: +z is upstream (roughly east), +x is 90° left of that (roughly north);
// nothing is mirrored. The nest sits at z = 0.
// Above z = 700 lies the upper river, which opens when a Realm reaches level 5: the next 15 km of the real
// one, from there past Edavanna to Mampad, about 1:10 along. Its loops are opened out, or no bird could fly them.
// Above z = 2100 the same line goes on for another 14 km, past Conolly's teak plot and Nilambur: level 8.
// Artistic licence: the forest thickens and the banks turn to rock at the two GORGES, as they do
// further upstream near Nilambur. The real river is wide and sandy here.
import { clamp, lerp, smoothstep } from './util.js';
import { CLEARINGS, UPPER } from './places.js';

export const RIVER = { length: 1400, step: 14 };
// How far upstream the water is open now. It moves once, from RIVER.length / 2 to UPPER.to: see upper.js
export const reach = { top: RIVER.length / 2 };

// one value every 14 m, from the upstream end (z = 700) to the downstream end (z = -700)
const CENTER = [
  103.6, 103.8, 104.2, 104.7, 104.7, 103.7, 101.1, 95.9, 87.8, 77.3, 65.6, 53.6, 41.8, 30.4, 20.4, 13.3, 10.9,
  14.2, 22.2, 32.2, 41.3, 47.5, 50.5, 51.0, 49.0, 44.8, 38.7, 32.0, 26.1, 21.9, 19.3, 18.1, 17.9, 18.3, 19.0,
  19.6, 20.1, 20.5, 20.6, 20.2, 19.4, 18.3, 16.8, 15.2, 13.5, 11.6, 9.5, 7.2, 4.8, 2.4, 0.0, -2.3, -4.6, -6.7,
  -8.5, -9.9, -10.7, -10.9, -10.2, -7.7, -2.0, 8.3, 22.1, 36.4, 48.1, 56.4, 62.3, 67.5, 72.8, 78.5, 84.6,
  90.8, 97.0, 102.8, 107.8, 111.5, 113.5, 113.2, 110.2, 104.1, 95.2, 84.8, 74.9, 66.8, 61.2, 58.2, 57.2, 58.0,
  61.0, 67.0, 76.8, 89.4, 101.7, 110.7, 115.6, 117.3, 116.9, 115.3, 112.7, 109.9, 108.0,
];
const HALF = [
  25.9, 24.6, 22.2, 21.3, 22.6, 25.2, 27.7, 28.6, 29.4, 32.4, 36.9, 38.7, 37.5, 34.7, 31.3, 30.4, 32.9, 34.8,
  32.8, 29.9, 24.6, 19.1, 17.0, 16.2, 17.2, 19.0, 19.0, 22.6, 26.6, 25.3, 21.7, 18.8, 17.1, 16.1, 16.4, 17.5,
  18.5, 19.6, 20.7, 21.2, 20.7, 19.5, 19.3, 20.1, 21.1, 22.3, 23.9, 25.1, 25.9, 26.4, 26.1, 25.4, 25.1, 25.6,
  26.4, 27.8, 28.8, 27.8, 26.8, 29.8, 36.3, 41.8, 41.0, 33.9, 27.7, 25.3, 25.8, 27.7, 28.5, 27.9, 27.6, 28.3,
  29.4, 30.0, 29.8, 29.4, 29.9, 31.1, 32.1, 30.8, 29.2, 30.9, 32.5, 31.2, 29.0, 27.1, 25.1, 23.8, 26.3, 31.8,
  33.6, 31.6, 29.3, 25.9, 24.1, 24.5, 25.8, 27.6, 28.7, 28.5, 27.4,
];
// the upper river, from z = 700 on upstream; it runs on past UPPER.to, so its end is out of sight round a bend
const UP_CENTER = [
  103.6, 104.1, 105.1, 105.3, 103.7, 100.0, 95.7, 93.0, 92.8, 94.3, 95.8, 96.0, 93.9, 89.0, 81.8, 73.5, 66.0,
  60.9, 59.1, 60.0, 61.7, 62.4, 59.9, 53.6, 44.1, 33.2, 21.9, 10.7, -0.2, -10.4, -18.7, -23.8, -25.1, -22.5,
  -16.8, -9.1, -0.2, 8.9, 17.9, 25.1, 27.9, 25.2, 17.8, 8.6, -0.7, -9.4, -17.3, -23.5, -26.8, -26.4, -21.9,
  -14.3, -5.0, 5.1, 15.3, 25.6, 35.4, 43.6, 47.8, 46.8, 41.2, 32.9, 23.4, 13.4, 3.2, -7.1, -17.1, -26.3, -33.0,
  -34.7, -30.9, -23.1, -13.8, -4.0, 5.4, 13.2, 17.3, 16.6, 11.9, 5.4, -1.3, -7.0, -11.7, -15.3, -17.9, -19.5,
  -20.3, -20.3, -19.5, -17.9, -15.6, -12.5, -8.5, -3.9, 1.2, 6.1, 10.2, 12.8, 13.8, 13.4, 12.0, 10.1, 8.3, 7.0,
  6.0, 5.1, 4.4, 3.9, 3.8, 4.3, 5.5, 7.4, 9.3, 9.7, 7.5, 2.9, -2.7, -8.1, -12.4, -14.4,
  // from z = 2380 on: the Nilambur stretch
  -14.9, -14.2, -13.6, -14.5, -17.2, -20.9, -24.6, -27.5, -28.0, -24.9, -18.4, -9.7, -0.1, 9.7, 19.6, 29.0, 37.0,
  41.8, 42.7, 39.9, 34.6, 27.7, 19.8, 11.0, 1.8, -7.6, -17.0, -26.2, -33.5, -36.8, -35.6, -31.8, -27.9, -24.3,
  -20.1, -14.6, -8.1, -1.3, 5.3, 11.0, 15.0, 16.2, 14.2, 9.1, 2.1, -5.4, -12.7, -19.2, -24.4, -27.1, -26.4,
  -22.0, -14.8, -6.3, 2.6, 11.6, 20.0, 27.2, 31.5, 32.1, 28.8, 22.9, 15.4, 8.6, 3.6, 1.3, 1.3, 2.2,
  3.3, 4.9, 8.3, 14.0, 20.5, 25.2, 26.2, 23.5, 18.1, 10.8, 2.4, -6.6, -15.4, -23.1, -28.5, -31.8, -33.6,
  -34.1, -32.7, -28.5, -21.6, -13.2, -4.6, 2.5, 6.9, 8.2, 7.2, 6.4,
];
const UP_HALF = [
  25.9, 25.9, 26.0, 25.7, 25.2, 25.4, 26.7, 27.8, 28.6, 28.3, 26.3, 26.1, 26.9, 27.3, 25.8, 23.7, 28.6, 33.9,
  35.5, 29.9, 25.5, 24.9, 27.9, 29.6, 31.8, 32.1, 32.2, 30.7, 27.4, 24.9, 23.9, 23.6, 23.9, 25.6, 27.7, 27.4,
  24.4, 22.9, 25.4, 28.9, 31.8, 30.3, 28.0, 25.5, 24.2, 23.6, 23.3, 24.7, 26.0, 27.3, 28.5, 28.3, 27.0, 24.6,
  22.9, 22.8, 26.6, 28.5, 29.0, 26.8, 27.0, 28.5, 31.7, 35.2, 36.7, 34.3, 29.9, 28.0, 27.3, 30.5, 31.8, 31.9,
  27.6, 24.5, 24.3, 25.1, 25.3, 24.3, 24.0, 23.9, 24.8, 26.5, 29.0, 31.4, 33.9, 36.0, 36.5, 34.4, 29.9, 25.4,
  24.7, 26.8, 28.8, 29.0, 29.5, 29.1, 29.9, 30.3, 31.3, 29.8, 27.8, 28.3, 31.6, 35.6, 37.8, 38.7, 39.0, 36.4,
  35.1, 33.4, 33.2, 34.2, 33.9, 32.9, 27.8, 26.5, 23.7, 23.1, 21.5, 22.8,
  25.0, 25.3, 25.8, 24.1, 23.5, 23.5, 23.8, 27.3, 32.2, 38.0, 38.8, 34.6, 29.4, 24.8, 22.8, 22.8, 23.3,
  24.1, 24.7, 26.0, 28.6, 30.8, 29.6, 27.5, 29.9, 33.1, 33.5, 33.5, 35.6, 37.8, 34.6, 30.7, 28.1, 28.6,
  27.4, 26.6, 23.5, 22.8, 24.1, 25.5, 25.9, 25.0, 24.0, 23.2, 23.4, 23.8, 24.8, 24.0, 24.0, 24.1, 24.5,
  25.0, 26.0, 26.5, 26.5, 26.3, 26.6, 25.7, 25.5, 27.3, 32.0, 36.5, 36.8, 35.4, 33.1, 32.3, 31.1, 29.2,
  27.2, 29.2, 32.0, 37.1, 38.7, 38.5, 33.1, 25.7, 20.3, 19.2, 19.7, 20.8, 23.3, 22.7, 21.6, 18.7, 19.2,
  20.0, 23.0, 24.8, 25.6, 24.2, 23.1, 21.4, 19.4, 19.7, 21.5, 23.1,
];
const GORGES = [{ z: 330, len: 58, half: 9 }, { z: -395, len: 48, half: 11 }, { z: 1478, len: 46, half: 10 }, { z: 3180, len: 46, half: 13 }];

function sample(arr, z) {
  const f = clamp(Math.abs(RIVER.length / 2 - z) / RIVER.step, 0, arr.length - 1.001), i = Math.floor(f), t = f - i;
  const a = arr[Math.max(i - 1, 0)], b = arr[i], c = arr[i + 1], d = arr[Math.min(i + 2, arr.length - 1)];
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); // Catmull-Rom
}
const inGorge = (z) => Math.max(...GORGES.map((g) => 1 - smoothstep(g.len * 0.6, g.len * 1.35, Math.abs(z - g.z))));
// The bank is straightened around the nest so the sand wall can be flat.
const nestW = (z) => 1 - smoothstep(34, 95, Math.abs(z));

// one entry per metre, so the per-fish, per-frame lookups stay cheap
const Z0 = -1000, N = 4690, tabC = new Float32Array(N + 1), tabH = new Float32Array(N + 1), tabG = new Float32Array(N + 1);
for (let i = 0; i <= N; i++) {
  const z = Z0 + i, w = nestW(z), up = z > RIVER.length / 2, g = GORGES.reduce((a, b) => (Math.abs(b.z - z) < Math.abs(a.z - z) ? b : a));
  tabG[i] = inGorge(z);
  tabC[i] = lerp(sample(up ? UP_CENTER : CENTER, z), 0, w);
  tabH[i] = lerp(lerp(sample(up ? UP_HALF : HALF, z), g.half, tabG[i]), 40, w);
}
const look = (tab, z) => { const f = clamp(z - Z0, 0, N - 0.001), i = Math.floor(f); return lerp(tab[i], tab[i + 1], f - i); };

export const channelCenter = (z) => look(tabC, z);
export const channelHalf = (z) => look(tabH, z);
export const gorge = (z) => look(tabG, z);          // 0 … 1, rock walls
const village = (z, at, wide) => 1 - smoothstep(wide * 0.35, wide, Math.abs(z - at));
export const forest = (z) => clamp(0.35 + smoothstep(60, 260, z) * 0.65 - smoothstep(-60, -330, z) * 0.15 - (z > UPPER.from ? 0.72 * village(z, 1130, 190) + 0.68 * village(z, 1985, 200) + 0.6 * village(z, 2800, 170) + 0.6 * village(z, 3010, 130) : 0), 0, 1); // 1 is closed canopy

// The places themselves, and the clearings they need in the forest, are in places.js.
export const cleared = (d, side, z) => CLEARINGS.some((c) => (!c.side || c.side === side) && Math.abs(z - c.z) < c.half && d > c.d0 && d < c.d1);
