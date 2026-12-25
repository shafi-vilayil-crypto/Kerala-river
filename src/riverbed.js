// The river from below. Where the water is clean: beds of rounded stones, sand, dead trees that sank long
// ago, the roots of the bank reaching in, and soft green water plants. Where it is not, the same things
// lie under silt; the material (mode "stone" and the leaves under water) sees to that. See docs/DESIGN.md.
import * as THREE from 'three';
import { TAU, clamp, lerp, mulberry32, noise2 } from './util.js';
import { CONFIG } from './config.js';
import { RIVER, channelCenter, channelHalf, gorge } from './river.js';
import { surface } from './materials.js';
import { terrainH, merge, weld } from './world.js';
import { Field, scatter, limb } from './flora.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h);

// a stone rolled round by a thousand monsoons: a ball pressed flat, a little uneven, never sharp
function cobble(rng, detail, a, flat, long) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, n = g.attributes.normal, v = V(), q = [0, 1, 2, 3].map(() => V(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize());
  const at = (x) => { let r = 1; q.forEach((d, i) => { const k = x.dot(d); r += a * (Math.sin(k * (2.1 + i * 0.8) + i * 1.7) * 0.10 - Math.max(0, k - 0.55) * 0.35); }); return V(x.x * r * long, x.y * r * flat, x.z * r); };
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const s = V(v.y, v.z, v.x).cross(v).normalize(), t = v.clone().cross(s), e = 0.02, o = at(v), A = at(v.clone().addScaledVector(s, e).normalize()).sub(o), B = at(v.clone().addScaledVector(t, e).normalize()).sub(o), N = A.cross(B).normalize(); if (N.dot(v) < 0) N.negate(); p.setXYZ(i, o.x, o.y, o.z); n.setXYZ(i, N.x, N.y, N.z); }
  for (const a of Object.values(g.attributes)) for (let i = 0; i < a.array.length; i++) a.array[i] = Math.round(a.array[i] * 8192) / 8192; // so that corners meant to be the same are the same
  return weld(g);
}
// a mound of fine soft stems, each with rings of small leaves
function mound(rng, stems, rings, tall, c0, c1, wide = 0.0055, leaves = 5) {
  const pos = [], nor = [], col = [], id = [], a = C(c0), b = C(c1), c = C(0);
  for (let s = 0; s < stems; s++) {
    const t = rng() * TAU, r = Math.sqrt(rng()) * 0.34, H = tall * (1 - r * 1.3) * (0.7 + rng() * 0.5), lean = r * 1.1 + rng() * 0.12, x0 = Math.cos(t) * r, z0 = Math.sin(t) * r;
    for (let k = 0; k < rings; k++) {
      const u = (k + 0.4) / rings, y = H * u, off = lean * u * u, x = x0 + Math.cos(t) * off, z = z0 + Math.sin(t) * off, L = 0.085 * (1.15 - u * 0.75); c.copy(a).lerp(b, u * 0.8 + rng() * 0.2);
      for (let j = 0; j < leaves; j++) { const w = j / leaves * TAU + k * 1.1 + s, dx = Math.cos(w), dz = Math.sin(w), n = pos.length / 3; pos.push(x - dz * wide, y, z + dx * wide, x + dz * wide, y, z - dx * wide, x + dx * L, y + L * 0.7, z + dz * L); for (let q = 0; q < 3; q++) { nor.push(dx * 0.4, 0.85, dz * 0.4); col.push(c.r, c.g, c.b); } id.push(n, n + 1, n + 2); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(id); return g;
}
// long ribbons that lie along the current (downstream is -z)
function ribbons(rng, n, segs, tall, c0, c1) {
  const pos = [], nor = [], col = [], id = [], a = C(c0), b = C(c1), c = C(0);
  for (let i = 0; i < n; i++) {
    const t = rng() * TAU, x0 = Math.cos(t) * rng() * 0.16, z0 = Math.sin(t) * rng() * 0.16, H = tall * (0.55 + rng() * 0.6), w = 0.011 + rng() * 0.008, side = (rng() - 0.5) * 0.5, ph = rng() * 6, base = pos.length / 3, tw = rng() * 1.2;
    for (let k = 0; k <= segs; k++) { const u = k / segs, y = H * (u - 0.32 * u * u), z = z0 - H * 0.62 * u * u, x = x0 + side * H * u * u + Math.sin(u * 7 + ph) * 0.03 * u, W = w * Math.min(1, (1 - u) * 5 + 0.15), ca = Math.cos(tw + u), sa = Math.sin(tw + u); c.copy(a).lerp(b, u); for (const s of [-1, 1]) { pos.push(x + ca * W * s, y, z + sa * W * s); nor.push(0, 0.9, 0.35); col.push(c.r, c.g, c.b); } if (k < segs) { const q = base + k * 2; id.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(id); return g;
}

export function* bed(world, up = false) { // up: a stretch above the home river, see upper.js
  const rng = mulberry32(up ? 7742 + up.seed : 7741), half = up ? (up.to - up.from) / 2 : RIVER.length / 2, mid = up ? (up.from + up.to) / 2 : 0, K = world.bedKit = world.bedKit || {}, keep = (k, make) => K[k] || (K[k] = make()), bank = (z, s) => s < 0 && Math.abs(z) < CONFIG.world.wallZ + 3;
  // ---- stones, in bars: big ones first, small ones filling in between
  const kinds = [[0.7, 0.62, 1.25], [1, 0.5, 1.5], [0.8, 0.74, 1.08], [1.2, 0.56, 1.3]], lists = kinds.map(() => []);
  for (let i = 0; i < 90000; i++) {
    const z = mid + (rng() * 2 - 1) * half, u = (rng() * 2 - 1), x = channelCenter(z) + Math.sign(u) * Math.pow(Math.abs(u), 0.75) * channelHalf(z) * 0.99, bar = noise2(x * 1.7 + 9, z * 1.1) + gorge(z) * 0.5; if (bar < -0.04 + rng() * 0.20) continue; const y = terrainH(x, z); if (y > -0.12 || y < -7.5) continue;
    const s = 0.045 + Math.pow(rng(), 2.7) * (0.40 + gorge(z) * 0.3); lists[i % 4].push({ x, z, y: y + s * 0.18, s, rot: rng() * TAU, tilt: (rng() - 0.5) * 0.35 });
  }
  yield;
  const stone = keep('stone', () => surface({ mode: 'stone', roughness: 0.62, detail: 0.2, scale: 14, bump: 0.012, envMapIntensity: 0.4 }));
  kinds.forEach((k, i) => { const seed = 60 + i; new Field(world, lists[i], [{ to: 5, parts: [{ geo: keep(`c6${i}`, () => cobble(mulberry32(seed), 6, ...k)), mat: stone }] }, { to: 13, parts: [{ geo: keep(`c3${i}`, () => cobble(mulberry32(seed), 3, ...k)), mat: stone }] }, { to: 34, parts: [{ geo: keep(`c1${i}`, () => cobble(mulberry32(seed), 1, ...k)), mat: stone }] }], { small: true }); });

  // ---- plants, in gardens between the stones
  yield;
  const soft = keep('soft', () => surface({ mode: 'leaf', vertexColors: true, side: THREE.DoubleSide, wind: 0.09, roughness: 0.6, envMapIntensity: 0.4 })), long = keep('long', () => surface({ mode: 'leaf', vertexColors: true, side: THREE.DoubleSide, wind: 0.05, roughness: 0.5, envMapIntensity: 0.4 })), M1 = [], M2 = [], R1 = [];
  for (let i = 0; i < 26000; i++) {
    const z = mid + (rng() * 2 - 1) * half, x = channelCenter(z) + (rng() * 2 - 1) * channelHalf(z) * 0.97, y = terrainH(x, z); if (y > -0.75 || y < -6.5) continue; const g = noise2(x * 2.1 + 40, z * 1.6 + 7), h = noise2(x * 1.3 - 20, z * 0.9 + 60), room = Math.min(1, -y - 0.35);
    if (g > 0.22) (rng() < 0.72 ? M1 : M2).push({ x, z, y: y - 0.02, s: (0.55 + rng() * 0.9) * room, rot: rng() * TAU }); else if (h > 0.16) R1.push({ x, z, y: y - 0.02, s: (0.7 + rng() * 0.8) * room, rot: (rng() - 0.5) * 0.7 });
  }
  const two = (near, far, mat, items) => new Field(world, items, [{ to: 7, parts: [{ geo: near, mat }] }, { to: 30, parts: [{ geo: far, mat }] }], { small: true, thin: true, wet: true });
  two(mound(mulberry32(5), 44, 12, 0.62, 0x1c3d0a, 0x7fa83c), mound(mulberry32(5), 15, 8, 0.62, 0x1c3d0a, 0x7fa83c, 0.012, 4), soft, M1); two(mound(mulberry32(8), 34, 12, 0.48, 0x30260a, 0xa8873a), mound(mulberry32(8), 13, 7, 0.48, 0x30260a, 0xa8873a, 0.012, 4), soft, M2);
  two(ribbons(mulberry32(6), 26, 9, 1.35, 0x1d4410, 0x86b83a), ribbons(mulberry32(6), 12, 4, 1.35, 0x1d4410, 0x86b83a), long, R1);

  // ---- roots of the bank trees, reaching down through the water. They follow the slope of the bank, arching clear of it. Each spreads from the bank (+x is out over the river)
  yield;
  const bark = keep('bark', () => surface({ mode: 'bark', color: 0xb59a7c, detail: 0.35, scale: 2.2, bump: 0.03 })), rootSet = keep('rootSet', () => [0, 1, 2].map((q) => {
    const r = mulberry32(300 + q), parts = []; for (let i = 0; i < 8; i++) {
      const z0 = (r() - 0.5) * 1.3, out = 1.2 + r() * 2.0, dz = z0 * 1.3 + (r() - 0.5) * 1.8, arch = 0.16 + r() * 0.46, bed = (x) => -0.35 * x - 0.10, pts = [V(-0.9, 0.75, z0 * 0.5), V(-0.05, 0.36 + r() * 0.2, z0), V(out * 0.38, bed(out * 0.38) + arch, z0 + dz * 0.3 + (r() - 0.5) * 0.3), V(out * 0.72, bed(out * 0.72) + arch * 0.6, z0 + dz * 0.7 + (r() - 0.5) * 0.3), V(out, bed(out) - 0.12, dz + z0)], R0 = 0.05 + r() * 0.075; parts.push({ geo: limb(pts, R0, 0.022, 16, 8), color: C(0xffffff) });
      for (let j = 0; j < 3; j++) { const k = 1 + (j % 3), a = pts[k], L = 0.30 + r() * 0.5; parts.push({ geo: limb([a.clone(), a.clone().add(V((r() - 0.3) * L * 0.5, -L * 0.4, (r() - 0.5) * L)), a.clone().add(V((r() - 0.3) * L, -L, (r() - 0.5) * L * 1.4))], 0.030, 0.006, 6, 5), color: C(0xffffff) }); }
    } return merge(parts);
  })), rootAt = [[], [], []];
  for (let i = 0; i < 520; i++) { const z = mid + (rng() * 2 - 1) * half, s = rng() < 0.5 ? -1 : 1; if (bank(z, s) || gorge(z) > 0.45 || noise2(z * 0.9 + s * 30, 3) < -0.05) continue; const x = channelCenter(z) + s * (channelHalf(z) - 0.25); if (terrainH(x, z) > 0.5) continue; rootAt[i % 3].push({ x, z, y: 0.02, s: 0.75 + rng() * 0.6, rot: (s > 0 ? Math.PI : 0) + (rng() - 0.5) * 0.5 }); }
  rootAt.forEach((l, i) => scatter(world, rootSet[i], bark, l, { far: 60, small: true }));

  // ---- trees that sank long ago
  const logs = [0, 1].map((q) => { const r = mulberry32(900 + q), L = 5.2 + q, y = (t) => 0.16 + Math.sin(t * 2.4 + q) * 0.14, parts = [{ geo: limb([V(-L / 2, y(0), 0), V(-L / 6, y(0.33), 0.22), V(L / 6, y(0.66), 0.10), V(L / 2, y(1) + 0.1, -0.2)], 0.30 - q * 0.06, 0.15, 26, 12), color: C(0xffffff) }]; for (let i = 0; i < 5; i++) { const t = -0.35 + i * 0.19, a = r() * 2 - 1, H = 0.5 + r() * 1.1, o = V(t * L, 0.2, 0.08); parts.push({ geo: limb([o, o.clone().add(V(H * 0.25, H * 0.5, a * H * 0.5)), o.clone().add(V(H * 0.55, H * 0.85, a * H))], 0.085, 0.045, 9, 8), color: C(0xffffff) }); } for (const [t, x, z, r0] of [[0, -L / 2, 0, 0.30 - q * 0.06], [1, L / 2, -0.2, 0.15]]) parts.push({ geo: new THREE.SphereGeometry(r0 * 0.98, 12, 8).scale(0.35, 1, 1).translate(x, y(t) + t * 0.1, z), color: C(0xffffff) }); return merge(parts); }), sunk = [[], []];
  for (let i = 0; i < 170; i++) { const z = mid + (rng() * 2 - 1) * half, x = channelCenter(z) + (rng() * 2 - 1) * channelHalf(z) * 0.86, y = terrainH(x, z); if (y > -1.7 || y < -6) continue; const rot = rng() * TAU, a = terrainH(x + Math.cos(rot) * 2, z - Math.sin(rot) * 2), b = terrainH(x - Math.cos(rot) * 2, z + Math.sin(rot) * 2); sunk[i % 2].push({ x, z, y: Math.min(y, (a + b) / 2) - 0.02, s: 0.75 + rng() * 0.4, rot, lean: Math.atan2(a - b, 4) }); }
  sunk.forEach((l, i) => scatter(world, logs[i], bark, l, { far: 60, small: true }));
}
