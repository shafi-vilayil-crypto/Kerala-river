// Everywhere a bird can sit. A rail is a line to stand on: a branch out to its tip, a palm frond, the edge
// of a canoe, a boom of the fishing net. Rails of trees are worked out only for the trees close by.
import * as THREE from 'three';
import { clamp, lerp } from './util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), STEEP = 0.8, REACH = 11;

export class Rail {
  // p: points on top of the thing. frame: the moving object they belong to. spot: a named perch, see shore.js
  constructor(p, { frame = null, spot = null, tip = false } = {}) {
    this.p = p; this.frame = frame; this.spot = spot; this.tip = tip; this.cum = [0]; this.flat = [];
    for (let i = 1; i < p.length; i++) { const l = p[i].distanceTo(p[i - 1]); this.cum.push(this.cum[i - 1] + l); this.flat.push(l > 1e-4 && Math.abs(p[i].y - p[i - 1].y) / l < STEEP); }
    this.len = this.cum[p.length - 1]; this.c = V(); for (const q of p) this.c.add(q); this.c.multiplyScalar(1 / p.length); this.rad = Math.max(...p.map((q) => q.distanceTo(this.c)));
  }
  seg(t) { let i = 0; while (i < this.p.length - 2 && this.cum[i + 1] < t) i++; return i; }
  at(t, out = V()) { if (this.p.length < 2) out.copy(this.p[0]); else { const i = this.seg(t); out.lerpVectors(this.p[i], this.p[i + 1], clamp((t - this.cum[i]) / (this.cum[i + 1] - this.cum[i] || 1), 0, 1)); } return this.frame ? this.frame.localToWorld(out) : out; }
  dir(t, out = V()) { if (this.p.length < 2) return out.set(0, 0, 0); const i = this.seg(t); out.subVectors(this.p[i + 1], this.p[i]).normalize(); return this.frame ? out.transformDirection(this.frame.matrixWorld) : out; }
  ok(t) { return this.p.length > 1 && t >= 0 && t <= this.len && this.flat[this.seg(t)]; }
}

// Used while the world is built.
export const rail = (world, pts, r = 0, more = {}) => { world.rails.push(new Rail(pts.map((p) => V(p.x, p.y + r, p.z)), more)); };
export const railLimb = (world, pts, r0, r1, n = 10, more = {}) => { const cv = new THREE.CatmullRomCurve3(pts); rail(world, Array.from({ length: n + 1 }, (_, i) => { const p = cv.getPointAt(i / n); p.y += lerp(r0, r1, i / n); return p; }), 0, more); };
// many copies of one plant or stone: items as for a Field, lines: [[points], …] in its own space
export const grove = (world, items, lines, keep = null) => { if (lines.length) world.groves.push({ items, lines, keep, wide: Math.max(...lines.flat().map((p) => Math.hypot(p.x, p.z))) }); };

export class Perches {
  constructor(world) {
    this.solid = world.solid; this.fixed = world.rails; this.groves = world.groves; this.grown = new Map(); this.list = []; this.from = V(1e9, 0, 0); this.d = new THREE.Object3D(); this.target = null; this.wait = 0;
    for (const p of world.perches) if (p.kind === 'branch') this.fixed.push(new Rail([p.pos], { spot: p }));
  }
  grow(g, k, i) {
    const key = k * 1e5 + i; let r = this.grown.get(key); if (r) return r; const it = g.items[i], d = this.d, lean = it.lean !== undefined;
    d.position.set(it.x, it.y, it.z); d.rotation.set(it.tilt || 0, it.rot || 0, lean ? it.lean : (it.tilt || 0) * 0.7, lean ? 'ZXY' : 'XYZ'); d.scale.set(it.s, it.sy || it.s, it.s); d.updateMatrix(); // the same as Field
    r = g.lines.map((l) => new Rail(l.map((p) => p.clone().applyMatrix4(d.matrix)), { tip: true })); this.grown.set(key, r); return r;
  }
  near(pos) {
    if (!this.more && this.from.distanceToSquared(pos) < 6) return this.list; this.from.copy(pos); this.more = false; const L = this.list = []; let left = 16; // new trees at once: a phone must not stumble when the bird flies into the forest
    if (this.grown.size > 900) this.grown.clear();
    for (const r of this.fixed) if (r.frame ? r.frame.visible && Math.abs(r.frame.getWorldPosition(this.d.position).z - pos.z) < 26 : r.c.distanceTo(pos) < r.rad + REACH) L.push(r);
    this.groves.forEach((g, k) => {
      const W = g.wide * 1.4 + REACH; let a = 0, b = g.items.length; while (a < b) { const m = (a + b) >> 1; if (g.items[m].z < pos.z - W) a = m + 1; else b = m; }
      for (; a < g.items.length && g.items[a].z < pos.z + W; a++) { const it = g.items[a]; if (Math.hypot(it.x - pos.x, it.z - pos.z) > g.wide * it.s + REACH || (g.keep && !g.keep(it))) continue; if (!this.grown.has(k * 1e5 + a) && --left < 0) { this.more = true; continue; } for (const r of this.grow(g, k, a)) if (r.c.distanceTo(pos) < r.rad + REACH) L.push(r); }
    });
    return L;
  }
  // the closest place to stand within max metres: { rail, t, d }
  nearest(pos, max, skip = null, named = true) {
    let best = null, lim = max; const q = V(), ab = V(), ap = V();
    for (const r of this.near(pos)) {
      if (r === skip || (!named && r.spot)) continue; q.copy(pos); if (r.frame) r.frame.worldToLocal(q); if (q.distanceTo(r.c) > r.rad + lim) continue;
      if (r.p.length === 1) { const d = q.distanceTo(r.p[0]); if (d < lim) { lim = d; best = { rail: r, t: 0, d }; } continue; }
      for (let i = 0; i < r.flat.length; i++) { if (!r.flat[i]) continue; ab.subVectors(r.p[i + 1], r.p[i]); ap.subVectors(q, r.p[i]); const u = clamp(ap.dot(ab) / ab.lengthSq(), 0, 1), d = ap.addScaledVector(ab, -u).length(); if (d < lim) { lim = d; best = { rail: r, t: lerp(r.cum[i], r.cum[i + 1], u), d }; } }
    }
    return best;
  }
  // What the bird is flying toward and could land on. Looked for a few times a second.
  look(bird, level, dt) {
    if (bird.perched || bird.inWater || bird.tucked || bird.homing || bird.landing || bird.speed > 13 || bird.blackout > 0) { this.target = null; return; }
    if ((this.wait -= dt) > 0) return; this.wait = 0.1; const f = V(Math.sin(bird.yaw), clamp(bird.vel.y / Math.max(bird.hSpeed, 4), -0.45, 0.3), Math.cos(bird.yaw)).normalize(), old = this.target, q = V(); let best = null, top = -1e9;
    const weigh = (r, t, w, bonus) => { q.copy(w).sub(bird.pos); const D = q.length(); if (D < 1.1 || D > 9.5 || w.y < level + 0.12) return; const c = q.dot(f) / D; if (c < 0.8) return; const s = c * 3 - D * 0.11 + bonus + (old && old.rail === r && Math.abs(old.t - t) < 0.5 ? 0.25 : 0); if (s > top && this.solid.open(bird.pos, q.copy(w).setY(w.y + 0.16)) * D > D - 0.45) { top = s; best = { rail: r, t, at: w.clone() }; } };
    for (const r of this.near(bird.pos)) { const w = V(); if (r.p.length === 1) { weigh(r, 0, r.at(0, w), 0.2); continue; } if (!r.frame && r.c.distanceTo(bird.pos) > r.rad + 9.5) continue; for (let i = 0; i < r.flat.length; i++) if (r.flat[i]) { const end = i === r.flat.length - 1, t = end ? r.len - Math.min(0.06, r.len / 2) : (r.cum[i] + r.cum[i + 1]) / 2; weigh(r, t, r.at(t, w), end && r.tip ? 0.12 : 0); } }
    this.target = best;
  }
  // Step along. want: the way the bird wants to go (x, z). Returns false when there is no way on.
  step(seat, want, metres) {
    const T = seat.rail.dir(seat.t), l = Math.hypot(T.x, T.z) || 1, s = (T.x * want.x + T.z * want.z) / l, here = seat.rail.at(seat.t);
    if (Math.abs(s) > 0.25) { const t = seat.t + Math.sign(s) * metres; if (seat.rail.ok(t)) { seat.t = t; return Math.sign(s); } }
    const need = Math.abs(s) > 0.25 ? 0.3 : 0.7; let best = null, top = need; // the end of this one, or no way along it: is there another to step across to?
    const old = seat.rail; for (const r of this.near(here)) {
      if (r === old || r.spot || r.p.length < 2) continue; const q = here.clone(); if (r.frame) r.frame.worldToLocal(q); if (q.distanceTo(r.c) > r.rad + 0.3) continue; const n = this.closest(r, q); if (!n || n.d > 0.3) continue;
      const D = r.dir(n.t), k = (D.x * want.x + D.z * want.z) / (Math.hypot(D.x, D.z) || 1), t = n.t + Math.sign(k) * (metres + 0.05); if (Math.abs(k) > top && r.ok(t)) { top = Math.abs(k); best = { r, t }; }
    }
    if (!best) return 0; seat.rail = best.r; seat.t = best.t; const D = best.r.dir(best.t); return Math.sign(D.x * want.x + D.z * want.z) || 1;
  }
  closest(r, q) { let best = null; const ab = V(), ap = V(); for (let i = 0; i < r.flat.length; i++) { if (!r.flat[i]) continue; ab.subVectors(r.p[i + 1], r.p[i]); ap.subVectors(q, r.p[i]); const u = clamp(ap.dot(ab) / ab.lengthSq(), 0, 1), d = ap.addScaledVector(ab, -u).length(); if (!best || d < best.d) best = { t: lerp(r.cum[i], r.cum[i + 1], u), d }; } return best; }
}
