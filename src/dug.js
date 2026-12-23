// Ground that people have dug: the fish farm's pond and the stream (thodu) into the paddy. The water is one
// level sheet, so it shows by itself wherever the ground is lower. Where the two are is in places.js.
// d is metres back from the water's edge of the river, dz metres along it.
import { clamp, lerp, smoothstep, noise2 } from './util.js';
import { channelCenter, channelHalf } from './river.js';
import { PLACES } from './places.js';
import { FIELD } from './paddy.js';

const one = (b) => PLACES.find((p) => p.build === b) || null;
export const FARM = one('farm'), STREAM = one('stream');
export const POND = { d: 12.5, hd: 7, hz: 8.5, r: 2.4, deep: 1.9 };            // middle, half sizes, corners, depth
export const RUN = { end: 36, half: 1.6, deep: 1.15, trap: 3.2, top: 41.6 };  // where the pool ends, half width, depth, the trap, the top of the fall
export const bend = (d) => Math.sin(d * 0.13) * 1.8 * smoothstep(0, 8, d);     // the stream is not straight
export const spot = (P, d, dz = 0) => { const z = P.z + dz; return { x: channelCenter(z) + P.side * (channelHalf(z) + d), z }; };
export const inPond = (x, z) => !!FARM && Math.abs(z - FARM.z) < POND.hz + 0.6 && Math.abs(FARM.side * (x - channelCenter(z)) - channelHalf(z) - POND.d) < POND.hd + 0.6;
export const inStream = (x, z) => { if (!STREAM || Math.abs(z - STREAM.z) > 6) return false; const d = STREAM.side * (x - channelCenter(z)) - channelHalf(z); return d > 0 && d < RUN.end + 3; };

export function dig(y, d, side, x, z) {
  if (FARM && side === FARM.side && d > 0 && d < 27 && Math.abs(z - FARM.z) < 16) {
    const P = POND, qx = Math.abs(d - P.d) - P.hd + P.r, qz = Math.abs(z - FARM.z) - P.hz + P.r, sd = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - P.r + noise2(x * 5, z * 5) * 0.22;
    if (sd < 5.4) y = lerp(sd < 0 ? Math.max(-P.deep, sd * 0.95) : Math.min(sd * 0.95, 1.2 + noise2(x * 7, z * 7) * 0.12), y, smoothstep(2.8, 5.4, sd)); // water, then a bund to walk on, then the land as it was
  }
  if (STREAM && side === STREAM.side && d > -9 && d < RUN.end + 9 && Math.abs(z - STREAM.z) < 9) {
    const w = RUN.half + smoothstep(29, 34, d) * 0.7 + noise2(x * 4, z * 4) * 0.4, e = Math.hypot(z - STREAM.z - bend(d), Math.max(0, d - RUN.end));
    y = Math.min(y, e < w ? -RUN.deep * (1 - (e / w) ** 2) : (e - w) * 0.9);
  }
  return y;
}
export const dug = (x, z) => { const c = channelCenter(z), s = x < c ? -1 : 1, d = Math.abs(x - c) - channelHalf(z); return dig(3, d, s, x, z) < 2.4; };

// Both need finer ground than the rest of the bank. m: how far inside its edge the coarse ground is pushed out of sight.
export const PATCHES = [FARM && { ...FARM, d0: 0, d1: 28, hz: 16, m: 5 }, STREAM && { ...STREAM, d0: -12, d1: 52, hz: 11, m: 7 }, FIELD].filter(Boolean);
export const covered = (side, d, z) => PATCHES.some((p) => p.side === side && d > p.d0 + 3 && d < p.d1 - p.m && Math.abs(z - p.z) < p.hz - 3.2);
