// The map: a real 13 km reach of the Chaliyar River in Kerala, near Areekode.
// Its course and bank-to-bank width come from OpenStreetMap (© OpenStreetMap contributors, ODbL),
// scaled about 1:7 along the river and less across; the bends are softened so you can fly them.
// World axes: +z is upstream (roughly east), +x is 90° left of that (roughly north);
// nothing is mirrored. The nest sits at z = 0.
// Artistic licence: the forest thickens and the banks turn to rock at the two GORGES, as they do
// further upstream near Nilambur. The real river is wide and sandy here.
import { clamp, lerp, smoothstep } from './util.js';
import { CLEARINGS } from './places.js';

export const RIVER = { length: 1400, step: 14 };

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
const GORGES = [{ z: 330, len: 58, half: 9 }, { z: -395, len: 48, half: 11 }];

function sample(arr, z) {
  const f = clamp((RIVER.length / 2 - z) / RIVER.step, 0, arr.length - 1.001), i = Math.floor(f), t = f - i;
  const a = arr[Math.max(i - 1, 0)], b = arr[i], c = arr[i + 1], d = arr[Math.min(i + 2, arr.length - 1)];
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); // Catmull-Rom
}
const inGorge = (z) => Math.max(...GORGES.map((g) => 1 - smoothstep(g.len * 0.6, g.len * 1.35, Math.abs(z - g.z))));
// The bank is straightened around the nest so the sand wall can be flat.
const nestW = (z) => 1 - smoothstep(34, 95, Math.abs(z));

// one entry per metre, so the per-fish, per-frame lookups stay cheap
const Z0 = -1000, N = 2000, tabC = new Float32Array(N + 1), tabH = new Float32Array(N + 1), tabG = new Float32Array(N + 1);
for (let i = 0; i <= N; i++) {
  const z = Z0 + i, w = nestW(z), g = GORGES.reduce((a, b) => (Math.abs(b.z - z) < Math.abs(a.z - z) ? b : a));
  tabG[i] = inGorge(z);
  tabC[i] = lerp(sample(CENTER, z), 0, w);
  tabH[i] = lerp(lerp(sample(HALF, z), g.half, tabG[i]), 40, w);
}
const look = (tab, z) => { const f = clamp(z - Z0, 0, N - 0.001), i = Math.floor(f); return lerp(tab[i], tab[i + 1], f - i); };

export const channelCenter = (z) => look(tabC, z);
export const channelHalf = (z) => look(tabH, z);
export const gorge = (z) => look(tabG, z);          // 0 … 1, rock walls
export const forest = (z) => clamp(0.35 + smoothstep(60, 260, z) * 0.65 - smoothstep(-60, -330, z) * 0.15, 0, 1); // 1 is closed canopy

// The places themselves, and the clearings they need in the forest, are in places.js.
export const cleared = (d, side, z) => CLEARINGS.some((c) => (!c.side || c.side === side) && Math.abs(z - c.z) < c.half && d > c.d0 && d < c.d1);
