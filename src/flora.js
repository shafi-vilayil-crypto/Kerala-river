// Everything that grows. Trees are grown branch by branch, and every twig ends in a sprig pictured
// from real scanned leaves; shrubs, ferns and forest herbs are scanned plants (see assets.js).
// A Field draws many copies of a plant: detailed near the bird, simpler far away, none out of view.
import { FARM, STREAM, POND, bend, spot } from './dug.js';
import * as THREE from 'three';
import { RIVER, channelCenter, channelHalf, forest, gorge, cleared } from './river.js';
import { CONFIG } from './config.js';
import { TAU, clamp, lerp, noise2, mulberry32 } from './util.js';
import { surface, U } from './materials.js';
import { T, M } from './assets.js';
import { terrainH, merge } from './world.js';
import { PADDY } from './paddy.js';
import { bunds } from './rice.js';
import { PLACES, SANDBARS, ISLET, glade } from './places.js';
import { grove } from './perches.js';
import { photograph } from './impostor.js';

const W = CONFIG.world;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- drawing many copies
// items: [{ x, y, z, s, sy, rot, tilt, lean }]; levels: [{ to: metres, parts: [{ geo, mat, shadow }] }] nearest first
export class Field {
  constructor(world, items, levels, { small = false, thin = false, wet = false } = {}) {
    this.wet = wet; items.sort((a, b) => a.z - b.z); const n = this.n = items.length, d = new THREE.Object3D(); // the list itself is not kept: a hundred thousand blades and pebbles would weigh on a phone
    this.mat = new Float32Array(n * 16); this.x = new Float32Array(n); this.z = new Float32Array(n); this.far = levels[levels.length - 1].to; this.thin = thin; this.at = V(1e9, 0, 0); this.fx = 0; this.fz = 0; this.lv = new Int8Array(n).fill(-1);
    items.forEach((it, i) => { d.position.set(it.x, it.y, it.z); d.rotation.set(it.tilt || 0, it.rot || 0, it.lean !== undefined ? it.lean : (it.tilt || 0) * 0.7, it.lean !== undefined ? 'ZXY' : 'XYZ'); d.scale.set(it.s, it.sy || it.s, it.s); d.updateMatrix(); this.mat.set(d.matrix.elements, i * 16); this.x[i] = it.x; this.z[i] = it.z; });
    this.levels = levels.map((l) => {
      let cap = 1; for (let i = 0, j = 0; i < n; i++) { while (this.z[i] - this.z[j] > l.to * 2) j++; cap = Math.max(cap, i - j + 1); } // most that can ever be in range
      const meshes = l.parts.map((p) => { const m = new THREE.InstancedMesh(p.geo, p.mat, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = !!p.shadow; m.receiveShadow = true; m.frustumCulled = m.matrixAutoUpdate = false; m.count = 0; if (small) m.layers.set(2); world.scene.add(m); return m; });
      return { to: l.to, meshes, k: 0 };
    });
    // The reflection does not need every twig: there, all nearer plants are drawn in their simplest form.
    if (this.levels.length > 1 && !small) {
      const last = this.levels[this.levels.length - 1]; let cap = 0; for (const l of this.levels.slice(0, -1)) { cap += l.meshes[0].instanceMatrix.count; for (const m of l.meshes) m.layers.set(3); }
      this.echo = last.meshes.map((q) => { const m = new THREE.InstancedMesh(q.geometry, q.material, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = m.matrixAutoUpdate = false; m.count = 0; m.layers.set(4); world.scene.add(m); return m; });
    }
    world.fields.push(this);
  }
  low(z) { let a = 0, b = this.n; while (a < b) { const m = (a + b) >> 1; if (this.z[m] < z) a = m + 1; else b = m; } return a; }
  fill(cam, fx, fz, share) {
    const near = 1.45 - share * 0.4, L = this.levels, X = this.x, Z = this.z, cx = cam.x, cz = cam.z, h = cam.y; for (const l of L) l.k = 0;
    for (let i = this.low(cz - this.far), e = this.low(cz + this.far); i < e; i++) {
      const dx = X[i] - cx, dz = Z[i] - cz, D = Math.sqrt(dx * dx + dz * dz); if (D > this.far || (D > 45 && dx * fx + dz * fz < D * 0.38 - 10)) continue;
      let grow = (this.far - D) / (this.far * 0.12); if (this.thin) grow = Math.min(grow, (share * (1.15 - 0.6 * D / this.far) - (i * 0.618034) % 1) * 8); if (grow <= 0) continue; // small plants grow in and out, they never pop
      const e = (D + h * 0.3) * near, old = this.lv[i]; let v = 0; while (v < L.length - 1 && e >= L[v].to) v++; if (old >= 0 && v === old + 1 && e < L[old].to * 1.08) v = old; else if (old >= 0 && v === old - 1 && e > L[v].to * 0.94) v = old; this.lv[i] = v; // a plant near the limit keeps its form
      const l = L[v], o = i * 16, a = l.meshes[0].instanceMatrix.array, t = l.k * 16; if (t >= a.length) continue; l.k++; for (let c = 0; c < 16; c++) a[t + c] = this.mat[o + c]; if (grow < 1) for (let c = 0; c < 11; c++) a[t + c] *= grow;
    }
    for (const l of L) l.meshes.forEach((m, i) => { m.count = l.k; m.visible = l.k > 0; if (i && l.k) m.instanceMatrix.array.set(l.meshes[0].instanceMatrix.array.subarray(0, l.k * 16)); if (l.k) m.instanceMatrix.needsUpdate = true; });
    if (this.echo) { let k = 0; for (const l of L.slice(0, -1)) { for (const m of this.echo) m.instanceMatrix.array.set(l.meshes[0].instanceMatrix.array.subarray(0, l.k * 16), k * 16); k += l.k; } for (const m of this.echo) { m.count = k; m.visible = k > 0; if (k) m.instanceMatrix.needsUpdate = true; } }
  }
}
let beat = 0; const ahead = V(0, 0, 0);
export function updateFields(world, camera, share) {
  beat++; const e = camera.matrixWorld.elements; ahead.set(-e[8], 0, -e[10]); if (ahead.lengthSq() < 0.05) ahead.set(-e[4], 0, -e[6]).multiplyScalar(-Math.sign(e[9]) || 1); ahead.normalize();
  world.fields.forEach((f, i) => { if (((beat + i) % 7 || f.at.distanceToSquared(camera.position) < 0.04) && f.at.distanceTo(camera.position) < 7 && f.fx * ahead.x + f.fz * ahead.z > 0.985) return; f.at.copy(camera.position); f.fx = ahead.x; f.fz = ahead.z; f.fill(camera.position, ahead.x, ahead.z, f.wet ? share * (1 - 0.85 * U.uBloom.value) * (1 - 0.35 * U.uFoul.value) : share); }); // water plants starve in dirty and shaded water
}
export function scatter(world, geo, mat, items, { far = 300, shadow = false, small = false, thin = false, wet = false } = {}) { return new Field(world, items, [{ to: far, parts: [{ geo, mat, shadow }] }], { small, thin, wet }); }

// ---------------------------------------------------------------- wood
// a tapering, bent limb; the bark picture is laid on in metres so it never stretches
export function limb(pts, r0, r1, seg = 8, sides = 7) {
  const curve = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(curve, seg, 1, sides), p = g.attributes.position, uv = g.attributes.uv, c = V(0, 0, 0), len = curve.getLength(), rep = Math.max(1, Math.round(TAU * r0 / 0.8));
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, c); const r = lerp(r0, r1, i / seg);
    for (let j = 0; j <= sides; j++) { const k = i * (sides + 1) + j; p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r); uv.setXY(k, j / sides * rep, i / seg * len / 1.1); }
  }
  g.computeVertexNormals(); return g;
}
class Wood {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; }
  tube(pts, r0, r1, sides, flare = 0, tone = 1) {
    const b = this.pos.length / 3, n = pts.length - 1, t = V(0, 0, 0), u = V(0, 0, 0), v = V(0, 0, 0), rep = Math.max(1, Math.round(TAU * r0 / 0.8)); let len = 0;
    for (let i = 0; i <= n; i++) {
      t.subVectors(pts[Math.min(i + 1, n)], pts[Math.max(i - 1, 0)]).normalize(); if (i === 0) { u.set(Math.abs(t.y) > 0.9 ? 1 : 0, Math.abs(t.y) > 0.9 ? 0 : 1, 0); } u.addScaledVector(t, -u.dot(t)).normalize(); v.crossVectors(t, u); if (i) len += pts[i].distanceTo(pts[i - 1]);
      const f = i / n, r = lerp(r0, r1, Math.pow(f, 0.85));
      for (let j = 0; j <= sides; j++) { const a = j / sides * TAU, c = Math.cos(a), s = Math.sin(a), k = r * (1 + flare * Math.exp(-f * 16) * (0.7 + 0.8 * Math.pow(Math.abs(Math.sin(a * 2.5)), 3))); this.pos.push(pts[i].x + (u.x * c + v.x * s) * k, pts[i].y + (u.y * c + v.y * s) * k, pts[i].z + (u.z * c + v.z * s) * k); this.nor.push(u.x * c + v.x * s, u.y * c + v.y * s, u.z * c + v.z * s); this.uv.push(j / sides * rep, len / 1.1); this.col.push(tone, tone, tone); if (i < n && j < sides) { const q = b + i * (sides + 1) + j, w = q + sides + 1; this.idx.push(q, q + 1, w, q + 1, w + 1, w); } }
    }
  }
  build() { const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(this.pos, 3)); g.setAttribute('normal', f(this.nor, 3)); g.setAttribute('uv', f(this.uv, 2)); g.setAttribute('color', f(this.col, 3)); g.setIndex(this.idx); return g; }
}

// ---------------------------------------------------------------- leaves: pictures of whole sprigs on folded cards
const BARK = new THREE.Color(1.55, 1.42, 1.25), CELL = { broad: [0, 0.5], mango: [0.5, 0.5], bamboo: [0, 0], palmate: [0.5, 0] };
function foliage(sprigs, cell, centre, { fold = true, cross = true } = {}) {
  const pos = [], nor = [], uv = [], col = [], idx = [], [cu, cv] = CELL[cell], side = V(0, 0, 0), up = V(0, 0, 0), n = V(0, 0, 0); let lo = 1e9, hi = -1e9, R = 0;
  for (const s of sprigs) { lo = Math.min(lo, s.p.y); hi = Math.max(hi, s.p.y); R = Math.max(R, Math.hypot(s.p.x - centre.x, s.p.z - centre.z)); }
  for (const s of sprigs) for (let c = 0; c < (cross ? 2 : 1); c++) {
    side.set(-s.d.z, 0.0001, s.d.x).normalize().applyAxisAngle(s.d, s.roll + c * 1.45); up.crossVectors(side, s.d).normalize(); const L = s.L * (c ? 0.88 : 1), w = L * 0.52, at = pos.length / 3, rows = fold ? [[-w, 0.10 * L], [0, -0.06 * L], [w, 0.10 * L]] : [[-w, 0], [w, 0]];
    for (const [t, sag] of [[0, 0], [1, -0.10]]) for (const [x, lift] of rows) {
      const px = s.p.x + s.d.x * L * t + side.x * x + up.x * lift, py = s.p.y + s.d.y * L * t + side.y * x + up.y * lift + sag * L, pz = s.p.z + s.d.z * L * t + side.z * x + up.z * lift; pos.push(px, py, pz);
      n.set((px - centre.x), (py - centre.y) * 0.9, (pz - centre.z)).normalize(); n.y += 0.55; n.addScaledVector(up, 0.35 * Math.sign(up.y || 1)).normalize(); nor.push(n.x, n.y, n.z); uv.push(cu + (x / w * 0.5 + 0.5) * 0.5, cv + t * 0.5);
      const out = clamp(Math.hypot(px - centre.x, pz - centre.z) / (R + 0.5), 0, 1), h = clamp((py - lo) / (hi - lo + 0.5), 0, 1), k = lerp(0.42, 1.05, Math.max(Math.pow(out, 1.3), Math.pow(h, 2.2))) * lerp(0.78, 1, h) * (s.tone || 1); col.push(k, k, k);
    }
    const m = rows.length; for (let i = 0; i < m - 1; i++) idx.push(at + i, at + i + 1, at + m + i, at + i + 1, at + m + i + 1, at + m + i);
  }
  const g = new THREE.BufferGeometry(), f = (a, k) => new THREE.Float32BufferAttribute(a, k); g.setAttribute('position', f(pos, 3)); g.setAttribute('normal', f(nor, 3)); g.setAttribute('uv', f(uv, 2)); g.setAttribute('color', f(col, 3)); g.setIndex(idx); return g;
}

// ---------------------------------------------------------------- growing a tree
// o: H height, r trunk radius, start where limbs begin, limbs, reach, rise (0 flat … 1 upright), arch, bend, twigs, leaf size, cell, whorl, stems
export function growTree(rng, o) {
  const near = new Wood(), far = new Wood(), line = new Wood(), sprigs = [], seats = [], limbs = []; const seat = (pts, a, b) => seats.push(pts.map((p, i) => V(p.x, p.y + lerp(a, b, Math.pow(i / (pts.length - 1), 0.85)), p.z))); const j = (k) => (rng() - 0.5) * k;
  const walk = (p, d, len, n, wander, lift) => { const pts = [p.clone()], dirs = [d.clone()], q = p.clone(), e = d.clone(); for (let i = 0; i < n; i++) { e.x += j(wander); e.y += j(wander) + lift; e.z += j(wander); e.normalize(); q.addScaledVector(e, len / n); pts.push(q.clone()); dirs.push(e.clone()); } return { pts, dirs }; };
  const along = (w, t) => { const f = t * (w.pts.length - 1), i = Math.min(Math.floor(f), w.pts.length - 2); return { p: w.pts[i].clone().lerp(w.pts[i + 1], f - i), d: w.dirs[Math.min(i + 1, w.dirs.length - 1)] }; };
  const leaf = (p, d, k = 1) => sprigs.push({ p, d: d.clone().normalize(), L: o.leaf * k * (0.8 + rng() * 0.45), roll: j(1.6), tone: 0.85 + rng() * 0.3 });
  const stems = o.stems || 1;
  for (let s = 0; s < stems; s++) {
    const a0 = s / stems * TAU + rng(), tilt = stems > 1 ? 0.22 + rng() * 0.25 : 0, H = o.H * (stems > 1 ? 0.8 + rng() * 0.3 : 1), r = o.r * (stems > 1 ? 0.75 : 1);
    const trunk = walk(V(Math.cos(a0) * 0.12 * (stems - 1), -0.7, Math.sin(a0) * 0.12 * (stems - 1)), V(Math.cos(a0) * tilt + j(0.05), 1, Math.sin(a0) * tilt + j(0.05)).normalize(), H + 0.7, 13, o.bend || 0.10, 0.045);
    limbs.push({ p: trunk.pts.filter((_, i) => i % 2 === 0 || i === 13), r0: r, r1: r * 0.16 }); near.tube(trunk.pts, r, r * 0.16, 11, o.flare === undefined ? 0.7 : o.flare); far.tube(trunk.pts.filter((_, i) => i % 3 === 0 || i === 13), r * 1.1, r * 0.2, 5, 0.4); line.tube([0, 5, 9, 13].map((i) => trunk.pts[i]), r * 1.1, r * 0.25, 4, 0.3); let az = rng() * TAU; const N = Math.round(o.limbs / stems);
    for (let i = 0; i < N; i++) {
      const u = (i + rng() * 0.6) / N, t = o.whorl ? o.start + (1 - o.start) * 0.97 * (Math.floor(u * o.whorl) + 0.5) / o.whorl : o.start + (0.985 - o.start) * Math.pow(u, 0.9); az += o.whorl ? TAU / (N / o.whorl) + j(0.3) : 2.4 + j(0.7);
      const b = along(trunk, t), v = (t - o.start) / (1 - o.start), rise = lerp(o.rise, Math.min(o.rise + 0.55, 1.25), v * v), len = o.reach * (o.shape ? o.shape(v) : Math.sqrt(Math.max(0.12, 1 - v * v * 0.92)) * (0.72 + 0.28 * Math.min(1, v * 4))) * (0.75 + rng() * 0.5), R = Math.max(0.022, r * 0.42 * Math.sqrt(len / o.reach) * (1 - v * 0.45));
      const m = walk(b.p, V(Math.cos(az), rise, Math.sin(az)).normalize(), len, 7, 0.26, o.arch); if (R > 0.055) limbs.push({ p: [m.pts[0], m.pts[2], m.pts[4], m.pts[6]], r0: R, r1: R * 0.3 }); near.tube(m.pts, R, R * 0.22, 6); seat(m.pts, R, R * 0.22); far.tube([m.pts[0], m.pts[3], m.pts[7]], R * 1.15, R * 0.4, 3); if (i % 2 === 0) line.tube([m.pts[0], m.pts[6]], R * 1.3, R * 0.6, 3);
      for (let k = 0; k < o.twigs; k++) {
        const c = along(m, 0.28 + 0.70 * (k + rng() * 0.7) / o.twigs), sd = (k % 2 ? 1 : -1) * (0.7 + rng() * 0.6), e = V(c.d.x * Math.cos(sd) - c.d.z * Math.sin(sd), c.d.y * 0.4 + 0.12 + j(0.7), c.d.x * Math.sin(sd) + c.d.z * Math.cos(sd)).normalize(), l = len * (0.24 + rng() * 0.18), w = walk(c.p, e, l, 3, 0.3, o.arch * 0.6); near.tube(w.pts, R * 0.36, 0.008, 3); seat(w.pts, R * 0.36, 0.008);
        for (const q of [0.35, 0.7, 1]) { const g = along(w, q); leaf(g.p, g.d.clone().add(V(j(0.7), j(0.6), j(0.7)))); }
      }
      leaf(m.pts[7], m.dirs[7], 1.1);
    }
    leaf(trunk.pts[13], V(j(0.4), 1, j(0.4))); leaf(trunk.pts[12], V(j(1), 1, j(1)));
  }
  const top = Math.max(...sprigs.map((s) => s.p.y)), low = Math.min(...sprigs.map((s) => s.p.y)), c = V(0, 0, 0); for (const s of sprigs) c.add(s.p); c.multiplyScalar(1 / sprigs.length); c.y = lerp(low, top, 0.42);
  const mid = sprigs.map((s) => ({ ...s, L: s.L * 1.1 })), some = sprigs.filter((_, i) => i % 7 < 2).map((s) => ({ ...s, L: s.L * 1.5 })), plain = { fold: false, cross: false };
  return { wood: near.build(), woodMid: far.build(), woodFar: line.build(), leaf: foliage(sprigs, o.cell, c), leafMid: foliage(mid, o.cell, c, plain), leafFar: foliage(some, o.cell, c, plain), count: sprigs.length, seats, limbs };
}
function growBamboo(rng) { // a clump of arching culms, feathery toward the tips
  const near = new Wood(), far = new Wood(), sprigs = [], seats = [], limbs = [];
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4 + rng(), r0 = Math.sqrt(i / 22) * 0.85, H = 8 + rng() * 5, out = 0.10 + 0.24 * rng() + r0 * 0.12, pts = []; const D = V(Math.cos(a), 0, Math.sin(a));
    for (let k = 0; k <= 12; k++) { const u = k / 12, b = out * H * (0.35 * u + 1.5 * u * u * u); pts.push(V(D.x * (r0 + b), -0.3 + H * (u - 0.17 * u * u * u * u), D.z * (r0 + b))); }
    limbs.push({ p: [pts[0], pts[3], pts[6], pts[8]], r0: 0.06, r1: 0.03 }); near.tube(pts, 0.052 + rng() * 0.012, 0.010, 6, 0, 0.75 + rng() * 0.45); seats.push(pts.slice(6).map((p) => V(p.x, p.y + 0.015, p.z))); if (i % 2 === 0) far.tube(pts.filter((_, k) => k % 4 === 0), 0.07, 0.02, 3);
    for (let k = 4; k <= 12; k++) for (let q = 0; q < 2; q++) { const p = pts[k], d = V(rng() - 0.5, 0.1 + rng() * 0.3, rng() - 0.5).addScaledVector(D, 0.5).normalize(); sprigs.push({ p: p.clone(), d, L: (0.95 + rng() * 0.6) * (k > 9 ? 0.85 : 1), roll: (rng() - 0.5) * 2, tone: 0.8 + rng() * 0.4 }); }
  }
  const c = V(0, 6, 0), fw = far.build(); return { wood: near.build(), woodMid: fw, woodFar: fw, leaf: foliage(sprigs, 'bamboo', c, { cross: false }), leafMid: foliage(sprigs.filter((_, i) => i % 2 === 0).map((s) => ({ ...s, L: s.L * 1.4 })), 'bamboo', c, { fold: false, cross: false }), leafFar: foliage(sprigs.filter((_, i) => i % 4 === 0).map((s) => ({ ...s, L: s.L * 1.9 })), 'bamboo', c, { fold: false, cross: false }), count: sprigs.length, seats, limbs };
}

// the head of a palm, simple enough to repeat by the hundred
function palmParts(rng) {
  const parts = []; for (let i = 0; i < 19; i++) { const L = 3.7 + rng() * 0.9, up = i < 6 ? 1.0 : i < 13 ? 0.45 : -0.2, g = new THREE.PlaneGeometry(L, 1.7, 3, 2); g.translate(L / 2, 0, 0); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let j = 0; j < p.count; j++) { const u = p.getX(j) / L, w = p.getZ(j); p.setXYZ(j, L * (u - 0.14 * u * u), L * (up * u - (0.58 + up * 0.36) * u * u) - Math.abs(w) * (0.35 + 0.5 * u), w * (1 - 0.1 * u)); } g.computeVertexNormals(); const n = g.attributes.normal; for (let j = 0; j < n.count; j++) if (n.getY(j) < 0) n.setXYZ(j, -n.getX(j), -n.getY(j), -n.getZ(j)); const t = i < 13 ? 1 : 0.72; parts.push({ geo: g, color: new THREE.Color(t * (i > 17 ? 1.35 : 1), t, t * 0.9), matrix: new THREE.Matrix4().makeRotationY(i * 2.4 + rng() * 0.3) }); } return merge(parts);
}

// blades: tall thin leaves fanning from one root
function tuft(rng, count, h, w, spread, dark, light, rows = 4) {
  const pos = [], nor = [], col = [], a = new THREE.Color(dark), b = new THREE.Color(light), c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const t = rng() * TAU, lean = spread * (0.3 + rng()), H = h * (0.6 + rng() * 0.5), bx = (rng() - 0.5) * spread * 0.9, bz = (rng() - 0.5) * spread * 0.9, sx = -Math.sin(t) * w, sz = Math.cos(t) * w, v = 0.8 + rng() * 0.4;
    const at = (u) => [bx + Math.cos(t) * lean * u * u, H * (u - 0.12 * u * u), bz + Math.sin(t) * lean * u * u, 1 - u * u * 0.95];
    for (let s = 0; s < rows; s++) {
      const p = at(s / rows), q = at((s + 1) / rows);
      for (const [k, m] of [[p, -1], [p, 1], [q, -1], [p, 1], [q, 1], [q, -1]]) { pos.push(k[0] + sx * k[3] * m, k[1], k[2] + sz * k[3] * m); nor.push(Math.cos(t) * 0.4 + m * sx * 12, 0.9, Math.sin(t) * 0.4 + m * sz * 12); c.copy(a).lerp(b, k[1] / h).multiplyScalar(v); col.push(c.r, c.g, c.b); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}

// is (x, z) somewhere trees should keep clear of?
const open = (d, side, z) => (side > 0 && z > PADDY.z0 - 4 && z < PADDY.z1 + 4 && d < PADDY.far + 3) || (side > 0 && Math.abs(z - 90) < 16 && d > 14 && d < 52) || (side < 0 && Math.abs(z) < W.wallZ + 6 && d < 5) || cleared(d, side, z);

// up: a stretch above the home river. It grows from the same trees and plants, a step at a time while the game goes on (see upper.js).
export function* plant(world, up = false) {
  const z0 = up ? (up.seed ? up.from + 260 : up.from + 60) : 0, z1 = up ? up.to + 260 : 0, rng = up ? mulberry32(2311 + up.seed) : world.rng, half = up ? (z1 - z0) / 2 : RIVER.length / 2 + 60, mid = (z0 + z1) / 2, share = up ? half / 800 : 1, K = world.kit = world.kit || {}, keep = (k, make) => K[k] || (K[k] = make());
  const leafy = (map, wind, extra = {}) => surface({ mode: 'leaf', map, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.5, wind, detail: 0.12, scale: 0.8, envMapIntensity: 0.45, ...extra });
  const at = (z, side, d) => { const x = channelCenter(z) + side * (channelHalf(z) + d); return { x, z, y: terrainH(x, z) }; };
  const spots = (n, d0, d1, pow, fits) => { const out = []; for (let i = 0; i < n * share; i++) { const z = mid + (rng() * 2 - 1) * half, side = rng() < 0.5 ? -1 : 1, d = d0 + Math.pow(rng(), pow) * (d1 - d0); if (fits(z, side, d)) out.push({ ...at(z, side, d), side, d, rot: rng() * TAU }); } return out; };

  // ---- six trees of a Kerala river bank, and bamboo
  const kinds = keep('kinds', () => [
    growTree(rng, { H: 14, r: 0.30, start: 0.42, limbs: 17, reach: 3.6, rise: 0.55, arch: 0.02, twigs: 5, leaf: 1.35, cell: 'broad' }),                                     // tall and slender
    growTree(rng, { H: 11, r: 0.36, start: 0.26, limbs: 21, reach: 4.4, rise: 0.40, arch: 0.01, twigs: 6, leaf: 1.35, cell: 'mango' }),                                    // a dense mango dome
    growTree(rng, { H: 11.5, r: 0.46, start: 0.30, limbs: 14, reach: 7.4, rise: 0.62, arch: -0.02, bend: 0.2, twigs: 8, leaf: 1.4, cell: 'broad', shape: (v) => 0.75 + 0.3 * Math.sin(v * 3) }), // a wide rain tree
    growTree(rng, { H: 15, r: 0.34, start: 0.34, limbs: 20, reach: 3.9, rise: 0.12, arch: 0.05, twigs: 6, leaf: 0.92, cell: 'palmate', whorl: 5, bend: 0.05 }),             // elavu, the silk cotton
    growTree(rng, { H: 5.2, r: 0.11, start: 0.22, limbs: 21, reach: 1.9, rise: 0.7, arch: 0.01, twigs: 3, leaf: 1.0, cell: 'broad', stems: 3, flare: 0.2, bend: 0.2 }),      // young growth
    growTree(rng, { H: 8.5, r: 0.17, start: 0.36, limbs: 13, reach: 2.6, rise: 0.8, arch: 0.02, twigs: 4, leaf: 1.15, cell: 'mango', flare: 0.4, bend: 0.14 }),
  ]);
  const bamboo = keep('bamboo', () => growBamboo(rng)), lists = kinds.map(() => []), clumps = [];
  const place = (list, odds) => { for (const t of list) { let r = rng(), k = 0; while (k < 5 && (r -= odds[k]) > 0) k++; t.s = 0.78 + rng() * 0.55; t.sy = t.s * (0.92 + rng() * 0.25); t.tilt = (rng() - 0.5) * 0.08; t.lean = (t.d < 7 ? t.side * (0.05 + rng() * 0.17) : 0) + (rng() - 0.5) * 0.08; t.y -= 0.1; lists[k].push(t); } }; // bank trees lean out for the light
  place(spots(1300, 1.6, 9, 1.0, (z, s, d) => !open(d, s, z) && rng() < 0.3 + 0.7 * forest(z)), [0.16, 0.14, 0.20, 0.08, 0.30, 0.12]);
  place(spots(3400, 7, 36, 1.0, (z, s, d) => !open(d, s, z) && rng() < 0.4 + 0.6 * forest(z)), [0.28, 0.22, 0.10, 0.12, 0.16, 0.12]);
  place(spots(6200, 32, 130, 1.0, (z, s, d) => !open(d, s, z) && rng() < 0.55 + 0.45 * forest(z)), [0.27, 0.27, 0.16, 0.12, 0.0, 0.18]);
  yield;
  if (!up) for (let i = 0; i < 16; i++) { const z = -26 + i * 3.6, x = W.wallX - 4 - rng() * 9; if (Math.abs(z - 9) > 4) lists[i % 2 ? 5 : 4].push({ x, z, y: terrainH(x, z) - 0.1, s: 0.8 + rng() * 0.5, rot: rng() * TAU, tilt: 0, lean: 0 }); }
  if (!up) for (const [z, x] of [[27.5, -39.5], [-28, -39.2], [29, -43], [-29.5, -44]]) clumps.push({ x, z, y: terrainH(x, z), s: 0.75, rot: z });
  for (const t of spots(230, 0.8, 14, 1.3, (z, s, d) => !open(d, s, z) && noise2(z * 2.1 + s * 50, 3) > 0.05)) { t.s = 0.75 + rng() * 0.5; clumps.push(t); }
  const G = world.greens, leafM = up ? G.leafM : leafy(T.sprigs, 0.0005, { vertexColors: true, blooms: true }), bark = up ? G.bark : surface({ mode: 'bark', color: 0xb3a797, vertexColors: true, detail: 0.35, bump: 0.02, scale: 0.7 }), culm = up ? G.culm : surface({ vertexColors: true, color: 0x7d8a35, roughness: 0.42, detail: 0.35, scale: 3, wind: 0.0005 });
  if (!up) for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + 0.3, d = 5.6 + (i % 3) * 0.9, x = channelCenter(ISLET.z) + ISLET.off + Math.cos(a) * d, z = ISLET.z + Math.sin(a) * d * 1.2; if (Math.abs(a - Math.PI) < 0.5) continue; lists[i % 4 === 1 ? 5 : 4].push({ x, z, y: terrainH(x, z) - 0.1, s: 0.5 + (i % 3) * 0.16, rot: a * 3, tilt: 0, lean: 0 }); }
  // a coconut palm for the far country, and the sheet of photographs
  const palmG = keep('palmG', () => palmParts(rng)), stemF = limb([V(0, -0.5, 0), V(0.25, 3.4, 0), V(0.7, 7, 0), V(0.75, 10.2, 0)], 0.19, 0.12, 5, 5), top = V(0.75, 10.2, 0), shots = {}; kinds.forEach((k, i) => { shots[i] = [{ geo: k.leafMid, map: T.sprigs }, { geo: k.woodMid, map: T.bark, color: 0x6a5f58, cut: false }]; }); shots.bamboo = [{ geo: bamboo.leafMid, map: T.sprigs }, { geo: bamboo.woodMid, color: 0x7d8a35 }]; shots.palm = [{ geo: palmG, map: T.frond, color: 0xb4c096, shift: top }, { geo: stemF, map: T.palmbark, color: 0xb8a894, cut: false }];
  kinds.forEach((k, i) => { k.id = i; }); bamboo.id = 'bamboo'; const cards = keep('cards', () => photograph(world.renderer, shots)), farLists = kinds.map(() => []), farPalms = [];
  for (let i = 0; i < 9500 * share; i++) { const z = up ? mid + (up.seed ? 20 : 100) + (rng() * 2 - 1) * (half - (up.seed ? 0 : 60)) : (rng() * 2 - 1) * (half + 160), s = rng() < 0.5 ? -1 : 1, d = 118 + Math.pow(rng(), 0.8) * 300, f = forest(z), p = at(z, s, d), wood = noise2(p.x * 0.9 + 40, z * 0.9); if (p.y < 0.7 || wood < -0.15 - f * 0.6) continue; if (rng() < 0.72 - f * 0.55) farPalms.push({ ...p, y: p.y - 0.1, s: 0.75 + rng() * 0.5, rot: rng() * TAU }); else farLists[[0, 1, 2, 0, 1, 3, 5][Math.floor(rng() * 7)]].push({ ...p, y: p.y - 0.2, s: 0.8 + rng() * 0.6, rot: rng() * TAU, tilt: 0, lean: 0 }); }
  for (let i = 0; i < 2600 * share; i++) { const z = mid + (rng() * 2 - 1) * half, s = rng() < 0.5 ? -1 : 1, d = 44 + rng() * 80, p = at(z, s, d); if (p.y < 0.7 || open(d, s, z) || rng() < forest(z) * 0.8 || noise2(p.x + 90, z * 1.3) < -0.1) continue; farPalms.push({ ...p, y: p.y - 0.1, s: 0.8 + rng() * 0.45, rot: rng() * TAU }); }
  for (const l of [...lists, clumps]) for (let i = l.length - 1; i >= 0; i--) if (l[i].side && glade(l[i].d, l[i].side, l[i].z)) l.splice(i, 1); // room for what the Realm may open later
  yield;
  const stemM = keep('stemM', () => surface({ map: T.palmbark, color: BARK, detail: 0.3, scale: 1.2, bump: 0.02 })), headG = keep('headG', () => palmG.clone().translate(top.x, top.y, top.z)), headM = keep('headM', () => leafy(T.frond, 0, { vertexColors: true, color: 0xb4c096 })); new Field(world, farPalms, [{ to: 85, parts: [{ geo: headG, mat: headM, shadow: true }, { geo: stemF, mat: stemM, shadow: true }] }, { to: 430, parts: [cards.palm] }]);
  world.solid.stand(farPalms, { limbs: [{ p: [V(0, -0.5, 0), V(0.25, 3.4, 0), V(0.7, 7, 0), V(0.75, 10.2, 0)], r0: 0.19, r1: 0.12 }], name: 'palm' });
  farLists.forEach((l, i) => { if (l.length) new Field(world, l, [{ to: 430, parts: [cards[i]] }]); });
  yield;
  const plainM = up ? G.plainM : leafy(T.sprigs, 0.0005, { vertexColors: true }), tree = (k, wood, list, leafM) => new Field(world, list, [{ to: 22, parts: [{ geo: k.leaf, mat: leafM, shadow: true }, { geo: k.wood, mat: wood, shadow: true }] }, { to: 62, parts: [{ geo: k.leafMid, mat: leafM, shadow: true }, { geo: k.woodMid, mat: wood, shadow: true }] }, { to: 380, parts: [cards[k.id]] }]);
  kinds.forEach((k, i) => tree(k, bark, lists[i], leafM)); tree(bamboo, culm, clumps, plainM); kinds.forEach((k, i) => grove(world, lists[i], k.seats)); grove(world, clumps, bamboo.seats); kinds.forEach((k, i) => world.solid.stand(lists[i], { limbs: k.limbs, name: 'tree' })); world.solid.stand(clumps, { limbs: bamboo.limbs, name: 'bamboo' }); world.greens = { leafM, plainM, bark, culm, bamboo }; world.treeKinds = kinds; world.treeSpots = [...(world.treeSpots || []), ...lists]; yield;

  // ---- scanned shrubs, ferns and broad-leaved herbs along the bank and under the trees
  const shrubM = keep('shrubM', () => leafy(T.shrub, 0.006)), under = spots(5200, 0.5, 24, 1.7, (z, s, d) => !open(d, s, z) && gorge(z) < 0.5 + rng()).filter((b) => b.y > 0.25), sets = [[], [], []];
  if (!up) for (let i = 0; i < 70; i++) { const x = W.wallX - 1.2 - rng() * 9, z = (rng() - 0.5) * 56; if (Math.abs(z - 9) > 3) under.push({ x, z, y: terrainH(x, z), rot: rng() * TAU }); }
  under.forEach((b, i) => { b.s = 0.65 + rng() * 0.7; b.y -= 0.05; if (!(b.side && b.d > 1.5 && glade(b.d, b.side, b.z))) sets[i % 3].push(b); });
  sets.forEach((l, i) => new Field(world, l, [{ to: 44, parts: [{ geo: M[`shrub${i}`], mat: shrubM, shadow: true }] }], { thin: true, small: true }));
  const bush = keep('bush', () => growTree(rng, { H: 1.7, r: 0.035, start: 0.12, limbs: 14, reach: 1.0, rise: 0.8, arch: 0, twigs: 2, leaf: 0.8, cell: 'broad', stems: 2, flare: 0 })), bushes = spots(3000, 0.4, 30, 1.5, (z, s, d) => !open(d, s, z)).filter((b) => b.y > 0.2 && !glade(b.d, b.side, b.z)); for (const b of bushes) { b.s = 0.7 + rng() * 0.8; b.y -= 0.05; }
  new Field(world, bushes, [{ to: 22, parts: [{ geo: bush.leaf, mat: leafM, shadow: true }] }, { to: 70, parts: [{ geo: bush.leafMid, mat: leafM }] }, { to: 210, parts: [{ geo: bush.leafFar, mat: leafM }] }]);
  yield;
  const herb = (names, map, n, s0, s1, to, fits) => names.forEach((g, i) => { const l = spots(n, 0.3, 16, 1.8, (z, s, d) => !open(d, s, z) && fits(z)).filter((b) => b.y > 0.2); if (names[0] === 'fern0' && !up) for (let k = 0; k < 46; k++) { const z = (rng() - 0.5) * 52; if (Math.abs(z) > 1.5) l.push({ x: W.wallX + 0.1 - rng() * 0.5, z, y: 5.95, rot: rng() * TAU }); } for (const b of l) { b.s = s0 + rng() * (s1 - s0); b.y -= 0.02; } new Field(world, l, [{ to, parts: [{ geo: M[g], mat: map, shadow: false }] }], { small: true, thin: true }); });
  herb(['fern0', 'fern1'], keep('fernM', () => leafy(T.fern, 0.03)), 3600, 1.2, 2.4, 42, (z) => rng() < forest(z) + 0.2); herb(['broadleaf0', 'broadleaf1'], keep('broadM', () => leafy(T.anthurium, 0.01, { color: 0xd8f0a8 })), 1300, 0.9, 1.7, 45, (z) => rng() < forest(z)); herb(['calathea0', 'calathea1'], keep('calM', () => leafy(T.calathea, 0.012)), 900, 0.9, 1.5, 34, (z) => rng() < forest(z));

  // ---- coconut palms, leaning over the water the way they do
  yield;
  const ribs = K.ribs = K.ribs || [], frond = (seg, wide, seats) => { const parts = []; for (let i = 0; i < 21; i++) {
    const L = 3.7 + rng() * 0.9, up = i < 7 ? 1.0 : i < 14 ? 0.45 : -0.2, g = new THREE.PlaneGeometry(L, wide, seg, 2); g.translate(L / 2, 0, 0); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
    for (let j = 0; j < p.count; j++) { const u = p.getX(j) / L, w = p.getZ(j); p.setXYZ(j, L * (u - 0.14 * u * u), L * (up * u - (0.58 + up * 0.36) * u * u) - Math.abs(w) * (0.35 + 0.5 * u), w * (1 - 0.1 * u)); }
    g.computeVertexNormals(); const nn = g.attributes.normal; for (let j = 0; j < nn.count; j++) if (nn.getY(j) < 0) nn.setXYZ(j, -nn.getX(j), -nn.getY(j), -nn.getZ(j)); const t = i < 14 ? 1 : 0.72, ry = i * 2.4 + rng() * 0.3; if (seats) seats.push(Array.from({ length: 8 }, (_, k) => { const u = (k + 1.6) / 8.6 * 0.80, d = L * (u - 0.14 * u * u); return V(d * Math.cos(ry), L * (up * u - (0.58 + up * 0.36) * u * u) + 0.032 - 0.019 * u, -d * Math.sin(ry)); })); parts.push({ geo: g, color: new THREE.Color(t * (i > 18 ? 1.35 : 1), t, t * 0.9), matrix: new THREE.Matrix4().makeRotationY(ry) });
    if (seats) { // the stalk, thick enough to hold on to
      const q = new THREE.CylinderGeometry(1, 1, 1, 4, seg, true), a = q.attributes.position, uv = q.attributes.uv; for (let j = 0; j < a.count; j++) { const u = a.getY(j) + 0.5, r = 0.032 - 0.019 * u, y = a.getX(j) * r, z = a.getZ(j) * r; a.setXYZ(j, L * (u - 0.14 * u * u), L * (up * u - (0.58 + up * 0.36) * u * u) + y, z); uv.setXY(j, u * 0.9 + 0.03, 0.5); } q.computeVertexNormals(); parts.push({ geo: q, color: new THREE.Color(1.5, 1.5, 0.95), matrix: new THREE.Matrix4().makeRotationY(ry) }); }
  } return merge(parts); };
  const nuts = []; for (let i = 0; i < 9; i++) nuts.push({ geo: new THREE.SphereGeometry(0.14, 10, 8), color: new THREE.Color(i % 3 ? 0x6f7d2a : 0x9a7a2e), matrix: new THREE.Matrix4().makeTranslation(Math.cos(i * 0.9) * 0.27, -0.28 - (i % 3) * 0.1, Math.sin(i * 0.9) * 0.27) });
  const stem = limb([V(0, -0.5, 0), V(0.5, 3, 0), V(1.1, 6.6, 0), V(1.35, 10, 0)], 0.20, 0.12, 16, 9), palms = [];
  { const p = stem.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.6) { const k = 1 + 0.5 * (0.6 - p.getY(i)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } }
  for (const t of spots(520, 0.8, 46, 1.3, (z, s, d) => !(open(d, s, z) && Math.abs(z - 90) > 16) && rng() > forest(z) * 0.85)) { t.s = 0.85 + rng() * 0.45; if (t.d < 8) t.rot = (t.side > 0 ? Math.PI : 0) + (rng() - 0.5) * 1.2; palms.push(t); }
  if (!up) for (let i = 0; i < 9; i++) { const x = W.wallX - 5 - rng() * 12, z = -24 + i * 6; if (Math.abs(z - 9) > 3) palms.push({ x, z, y: terrainH(x, z), s: 0.85 + rng() * 0.4, rot: rng() * TAU }); }
  const heads = palms.map((t) => ({ ...t, x: t.x + Math.cos(t.rot) * 1.35 * t.s, y: t.y + 10 * t.s, z: t.z - Math.sin(t.rot) * 1.35 * t.s })), fm = keep('fm', () => leafy(T.frond, 0.004, { vertexColors: true, color: 0xb4c096 })), nutM = keep('nutM', () => surface({ vertexColors: true, roughness: 0.55 })), nutG = keep('nutG', () => merge(nuts));
  scatter(world, stem, stemM, palms, { far: 340, shadow: true });
  new Field(world, heads, [{ to: 60, parts: [{ geo: keep('frondA', () => frond(8, 1.5, ribs)), mat: fm, shadow: true }] }, { to: 360, parts: [{ geo: keep('frondB', () => frond(3, 1.7)), mat: fm }] }]); scatter(world, nutG, nutM, heads, { far: 110 });

  grove(world, heads, ribs); world.solid.stand(palms, { limbs: [{ p: new THREE.CatmullRomCurve3([V(0, -0.5, 0), V(0.5, 3, 0), V(1.1, 6.6, 0), V(1.35, 10, 0)]).getPoints(6), r0: 0.20, r1: 0.12 }], name: 'palm' }); yield;
  // rows of them along the water, bent far out over it, on the paddy bund, by the houses and on the island
  { const r2 = mulberry32(up ? 6062 + up.seed : 6061), homes = up ? up.places : PLACES, bent = limb([V(0, -0.5, 0), V(1.7, 2.8, 0), V(3.3, 6.2, 0), V(4.1, 10.4, 0)], 0.19, 0.11, 18, 9), row = [], near = (z) => homes.some((p) => p.build === 'home' && Math.abs(p.z - z) < 24);
    for (const side of [-1, 1]) for (let z = up ? up.from + (up.seed ? 32 : 64) : -668; z < (up ? up.to + 30 : 640); z += 3.6 + r2() * 5) { const bund = side > 0 && z > PADDY.z0 - 4 && z < PADDY.z1 + 4, d = bund ? 1.6 + r2() * 2.6 : 0.5 + r2() * 2.4; if (gorge(z) > 0.3 || cleared(d, side, z) || (side < 0 && Math.abs(z) < W.wallZ + 7)) continue; if (!bund && !near(z) && (r2() < forest(z) * 1.15 - 0.2 || noise2(z * 1.9 + side * 40, 5) < -0.12)) continue; const p = at(z, side, d); row.push({ ...p, y: p.y - 0.1, s: 0.72 + r2() * 0.5, rot: (side > 0 ? Math.PI : 0) + (r2() - 0.5) * 1.5 }); }
    for (const p of homes) if (p.build === 'home') for (let i = 0; i < 5; i++) { const zz = p.z + (i - 2) * 4 + r2() * 2, q = at(zz, p.side, 14 + r2() * 8), u = [r2() * 0.45, r2() * TAU]; if (!cleared(14, p.side, zz) || Math.abs(zz - p.z) < 8) row.push({ ...q, s: 0.8 + u[0], rot: u[1] }); }
    if (!up) for (const [a, d, s] of [[0.5, 6.6, 0.8], [1.25, 7.4, 0.95], [2.2, 6.9, 0.72], [3.5, 7.1, 0.88], [4.4, 7.8, 1.0], [5.3, 7.2, 0.76]]) { const x = channelCenter(ISLET.z) + ISLET.off + Math.cos(a) * d, z = ISLET.z + Math.sin(a) * d * 1.2; row.push({ x, z, y: terrainH(x, z) - 0.1, s, rot: -a + (r2() - 0.5) * 0.5 }); }
    const tops = row.map((t) => ({ ...t, x: t.x + Math.cos(t.rot) * 4.1 * t.s, y: t.y + 10.4 * t.s, z: t.z - Math.sin(t.rot) * 4.1 * t.s })); scatter(world, bent, stemM, row, { far: 360, shadow: true }); const lean2 = K.lean2 = K.lean2 || []; new Field(world, tops, [{ to: 60, parts: [{ geo: keep('frondC', () => frond(8, 1.5, lean2)), mat: fm, shadow: true }] }, { to: 380, parts: [{ geo: keep('frondD', () => frond(3, 1.7)), mat: fm }] }]); scatter(world, nutG, nutM, tops.map((t) => ({ ...t })), { far: 110 }); grove(world, tops, lean2); world.solid.stand(row, { limbs: [{ p: new THREE.CatmullRomCurve3([V(0, -0.5, 0), V(1.7, 2.8, 0), V(3.3, 6.2, 0), V(4.1, 10.4, 0)]).getPoints(7), r0: 0.19, r1: 0.11 }], name: 'palm' }); }

  // ---- grass: scanned tufts at your feet, simpler blades beyond
  yield;
  const blade = keep('blade', () => surface({ mode: 'leaf', vertexColors: true, side: THREE.DoubleSide, roughness: 0.5, wind: 0.10, detail: 0.2, scale: 0.5, envMapIntensity: 0.5 }));
  const grass = spots(30000, 0.3, 22, 1.8, (z, s, d) => !(s > 0 && d > PADDY.near && open(d, s, z)) && gorge(z) < rng()).filter((g) => g.y > 0.12);
  if (!up) for (let i = 0; i < 2600; i++) { const x = W.wallX - 0.25 - Math.pow(rng(), 1.5) * 18, z = (rng() - 0.5) * 60; grass.push({ x, z, y: terrainH(x, z), rot: rng() * TAU }); }
  if (!up) for (let i = 0; i < 900; i++) { const z = (rng() - 0.5) * 53, x = W.wallX + 0.05 + rng() * 0.25; grass.push({ x, z, y: 5.95 + rng() * 0.2, rot: rng() * TAU, tilt: (rng() - 0.5) * 0.9, lean: -0.5 - rng() * 1.2 }); } // turf hanging over the nest bank
  if (STREAM && !up) for (let i = 0; i < 1500; i++) { const d = 3 + rng() * 42, e = rng() < 0.5 ? -1 : 1, q = spot(STREAM, d, bend(d) + e * (1.5 + Math.pow(rng(), 1.3) * 5)), y = terrainH(q.x, q.z); if (y > 0.2) grass.push({ x: q.x, z: q.z, y, rot: rng() * TAU }); } // along the paddy stream
  if (FARM && !up) for (let i = 0; i < 700; i++) { const a = rng() * TAU, r = 1.02 + rng() * 0.5, q = spot(FARM, POND.d + Math.cos(a) * POND.hd * r, Math.sin(a) * POND.hz * r), y = terrainH(q.x, q.z); if (y > 0.2) grass.push({ x: q.x, z: q.z, y, rot: rng() * TAU }); } // and round the farm pond
  if (!up) grass.push(...bunds(rng, 5200)); else for (const b of SANDBARS) if (b.z > up.from && b.z < up.to) for (let i = 0; i < 900; i++) { const z = b.z + (rng() * 2 - 1) * b.rz, x = channelCenter(z) + b.off + (rng() * 2 - 1) * b.rx, y = terrainH(x, z); if (y > 0.3 && noise2(x * 5 + 7, z * 3) > 0.2 + rng() * 0.25) grass.push({ x, z, y, rot: rng() * TAU, k: 1.5 }); } // tufts hold the higher sand
  for (const g of grass) { g.s = (0.7 + rng() * 0.8) * (g.k || 1); g.y -= 0.03; }
  yield; scatter(world, keep('tuftA', () => tuft(rng, 15, 0.50, 0.009, 0.36, 0x26380c, 0x93ab3c, 3)), blade, grass, { far: 70, small: true, thin: true });
  for (let i = 0; i < 4; i++) { const l = grass.filter((_, k) => k % 6 === i).map((g) => ({ ...g, s: 2.2 + g.s * 1.2, rot: g.rot + 1 })); scatter(world, M[`grass${i}`], keep('grassM' + i, () => leafy(T.grass, 0.08, { color: 0xe8f6b8 })), l, { far: 24, small: true, thin: true }); }

  // ---- cattails standing in the shallows, in beds
  yield;
  const reedG = (n, w) => { const parts = [{ geo: tuft(rng, n, 2.1, w, 0.5, 0x2f4c18, 0x86a544), color: null }]; for (let i = 0; i < 2; i++) { const x = (i - 0.5) * 0.3, z = (rng() - 0.5) * 0.3, H = 1.95 + i * 0.25, st = new THREE.CylinderGeometry(0.007, 0.011, H, 5); st.translate(x, H / 2, z); parts.push({ geo: st, color: new THREE.Color(0x7a8a3a) }); const hd = new THREE.CapsuleGeometry(0.016, 0.17, 3, 8); hd.translate(x, H + 0.08, z); parts.push({ geo: hd, color: new THREE.Color(0x4a2e1a) }); const tip = new THREE.CylinderGeometry(0.002, 0.006, 0.16, 4); tip.translate(x, H + 0.29, z); parts.push({ geo: tip, color: new THREE.Color(0x9a8a50) }); } return merge(parts); };
  const reeds = spots(17000, -3.4, 0.7, 0.8, (z, s, d) => noise2(z * 4.3 + s * 40, 7) > -0.10 && gorge(z) < 0.3 && !(s < 0 && Math.abs(z) < W.wallZ + 3) && !(s > 0 && z > 2 && z < 26) && !open(d, 0, z)).filter((r) => r.y > -0.9);
  for (const r of reeds) { r.s = 0.8 + rng() * 0.5; r.y = Math.max(r.y - 0.05, -0.8); r.tilt = (rng() - 0.5) * 0.14; }
  const rm = keep('rm', () => surface({ mode: 'leaf', vertexColors: true, side: THREE.DoubleSide, roughness: 0.42, wind: 0.014, detail: 0.15, envMapIntensity: 0.6 })); new Field(world, reeds, [{ to: 26, parts: [{ geo: keep('reedA', () => reedG(15, 0.014)), mat: rm, shadow: true }] }, { to: 210, parts: [{ geo: keep('reedB', () => tuft(rng, 9, 2.1, 0.026, 0.5, 0x2f4c18, 0x86a544, 2)), mat: rm }] }]);

  // ---- eelgrass on the bed
  yield; const weeds = []; for (let i = 0; i < 17000; i++) { const z = mid + (rng() * 2 - 1) * half, x = channelCenter(z) + (rng() * 2 - 1) * channelHalf(z) * 0.95, y = terrainH(x, z); if (y < -0.8 && noise2(x * 5, z * 5) > 0.0) weeds.push({ x, z, y: y - 0.05, s: 0.7 + rng() * 0.9, rot: rng() * TAU }); }
  scatter(world, keep('tuftB', () => tuft(rng, 8, 1.7, 0.016, 0.6, 0x15300a, 0x7fae2e)), keep('eelM', () => surface({ mode: 'leaf', vertexColors: true, side: THREE.DoubleSide, wind: 0.05, roughness: 0.6 })), weeds, { far: 60, small: true, thin: true, wet: true });
}
