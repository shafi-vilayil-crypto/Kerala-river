// The paddy field (vayal) on the right bank: where the plots are, how high the water stands in each, and the
// ground they make. d is metres back from the river's edge. What grows there is in rice.js.
import { lerp, smoothstep, noise2 } from './util.js';
import { channelCenter, channelHalf } from './river.js';

export const PADDY = { z0: -62, z1: 58, near: 9, far: 46 };
export const WET = { z0: -42.5, z1: 57.5, d0: 9.6, d1: 45.6, cols: 7, rows: 3 }; // the flooded plots; the rest of the field is drier
const DZ = (WET.z1 - WET.z0) / WET.cols, DD = (WET.d1 - WET.d0) / WET.rows, BUND = 0.42; // half the width of a bund at its foot

// 0 seedlings in rows, just planted out · 1 lush and green · 2 ripe, with hanging ears
const AGE = [[1, 0, 2], [0, 1, 1], [2, 1, 0], [1, 2, 1], [0, 1, 2], [1, 0, 1], [2, 1, 0]];
export const PLOTS = []; for (let i = 0; i < WET.cols; i++) for (let j = 0; j < WET.rows; j++) {
  const z = WET.z0 + (i + 0.5) * DZ, d = WET.d0 + (j + 0.5) * DD, x = channelCenter(z) + channelHalf(z) + d;
  PLOTS.push({ i, j, z, d, hz: DZ / 2, hd: DD / 2, age: AGE[i][j], y: 2.84 + noise2(x, z) * 0.55 + (j - 1) * 0.10 });
}
const wave = (a) => Math.sin(a * 0.47) * 0.16 + Math.sin(a * 1.13 + 2) * 0.09; // nobody builds a bund with a ruler
export const plot = (i, j) => PLOTS[Math.min(WET.cols - 1, Math.max(0, i)) * WET.rows + Math.min(WET.rows - 1, Math.max(0, j))];

// The plot at (d, z), and how far it is to the middle of the nearest bund (e); e < 0 outside the plots.
export function within(d, z) {
  const u = d + wave(z), v = z + wave(d + 9), i = Math.floor((v - WET.z0) / DZ), j = Math.floor((u - WET.d0) / DD);
  const e = Math.min(u - WET.d0, WET.d1 - u, v - WET.z0, WET.z1 - v); if (e < 0) return { p: plot(i, j), e };
  const fz = (v - WET.z0) / DZ - i, fd = (u - WET.d0) / DD - j; return { p: plot(i, j), e: Math.min(fz, 1 - fz) * DZ < Math.min(fd, 1 - fd) * DD ? Math.min(fz, 1 - fz) * DZ : Math.min(fd, 1 - fd) * DD, i, j, fz, fd };
}
export function level(y, d, z) {
  if (d < WET.d0 - 2.6 || d > WET.d1 + 2.6 || z < WET.z0 - 2.6 || z > WET.z1 + 2.6) return y;
  const w = within(d, z), p = w.p; if (w.e < 0) return lerp(p.y + 0.2, y, smoothstep(0.25, 2.2, -w.e));
  const side = Math.min(w.fz, 1 - w.fz) * DZ < Math.min(w.fd, 1 - w.fd) * DD ? plot(w.i + (w.fz < 0.5 ? -1 : 1), w.j) : plot(w.i, w.j + (w.fd < 0.5 ? -1 : 1));
  return lerp(Math.max(p.y, side.y) + 0.19 + noise2(d * 9, z * 9) * 0.05, p.y - 0.13 + noise2(d * 8, z * 8) * 0.05, smoothstep(0.16, BUND + 0.12, w.e));
}
// 1 on the muddy bed of a plot, 0 on the grass of a bund
export const muddy = (d, z) => { if (d < WET.d0 || d > WET.d1 || z < WET.z0 || z > WET.z1) return 0; const w = within(d, z); return w.e < 0 ? 0 : smoothstep(0.24, 0.46, w.e); };
export const FIELD = { side: 1, z: (WET.z0 + WET.z1) / 2, d0: 5, d1: 51, hz: (WET.z1 - WET.z0) / 2 + 3.4, m: 3, step: 0.36 }; // finer ground, see dug.js
export const lineZ = (i) => WET.z0 + i * DZ, lineD = (j) => WET.d0 + j * DD, waver = wave;
