// What the bird cannot fly through. Walls, bridges, boats and stones are felt by the very triangles they are
// drawn with, trunks and thick branches by the lines they were grown along, so every gap you can see is a gap
// you can use. Leaves, grass, wires and people let the bird pass.
import * as THREE from 'three';
import { clamp, lerp } from './util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), SLAB = 8, WIDE = 10, NEAR = 2.6, HELD = 30000;
// a, b, c: corners. id: which part of the world. big: large enough to stand between the bird and its camera
class Tri {
  constructor(p, i, id, name, big) {
    this.ax = p[i]; this.ay = p[i + 1]; this.az = p[i + 2]; this.ux = p[i + 3] - this.ax; this.uy = p[i + 4] - this.ay; this.uz = p[i + 5] - this.az; this.vx = p[i + 6] - this.ax; this.vy = p[i + 7] - this.ay; this.vz = p[i + 8] - this.az; this.id = id; this.name = name; this.big = big;
    this.x0 = Math.min(p[i], p[i + 3], p[i + 6]); this.x1 = Math.max(p[i], p[i + 3], p[i + 6]); this.y0 = Math.min(p[i + 1], p[i + 4], p[i + 7]); this.y1 = Math.max(p[i + 1], p[i + 4], p[i + 7]); this.z0 = Math.min(p[i + 2], p[i + 5], p[i + 8]); this.z1 = Math.max(p[i + 2], p[i + 5], p[i + 8]);
  }
  // the vector from the closest point of this triangle to (x, y, z); returns its squared length
  from(x, y, z, o) {
    const px = x - this.ax, py = y - this.ay, pz = z - this.az, { ux, uy, uz, vx, vy, vz } = this, d1 = ux * px + uy * py + uz * pz, d2 = vx * px + vy * py + vz * pz; let s = 0, t = 0;
    if (!(d1 <= 0 && d2 <= 0)) {
      const uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, d3 = d1 - uu, d4 = d2 - uv, d5 = d1 - uv, d6 = d2 - vv, vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
      if (d3 >= 0 && d4 <= d3) s = 1; else if (vc <= 0 && d1 >= 0 && d3 <= 0) s = d1 / (d1 - d3); else if (d6 >= 0 && d5 <= d6) t = 1; else if (vb <= 0 && d2 >= 0 && d6 <= 0) t = d2 / (d2 - d6);
      else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { t = (d4 - d3) / (d4 - d3 + d5 - d6); s = 1 - t; } else { const k = 1 / (va + vb + vc); s = vb * k; t = vc * k; }
    }
    o.x = px - ux * s - vx * t; o.y = py - uy * s - vy * t; o.z = pz - uz * s - vz * t; return o.x * o.x + o.y * o.y + o.z * o.z;
  }
  far(x, y, z, r) { return x < this.x0 - r || x > this.x1 + r || y < this.y0 - r || y > this.y1 + r || z < this.z0 - r || z > this.z1 + r; }
  // where a line from o along d (its whole length) goes through, 0 to 1, or 2 for a miss
  cut(o, d) {
    const { ux, uy, uz, vx, vy, vz } = this, hx = d.y * vz - d.z * vy, hy = d.z * vx - d.x * vz, hz = d.x * vy - d.y * vx, a = ux * hx + uy * hy + uz * hz; if (Math.abs(a) < 1e-9) return 2; const f = 1 / a, sx = o.x - this.ax, sy = o.y - this.ay, sz = o.z - this.az, s = f * (sx * hx + sy * hy + sz * hz); if (s < 0 || s > 1) return 2;
    const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, t = f * (d.x * qx + d.y * qy + d.z * qz); if (t < 0 || s + t > 1) return 2; const k = f * (vx * qx + vy * qy + vz * qz); return k >= 0 && k <= 1 ? k : 2;
  }
  get r() { return 0; }
}
class Limb { // a round, tapering piece of wood
  constructor(a, b, ra, rb, id, name) { this.a = a; this.d = b.clone().sub(a); this.l = this.d.lengthSq() || 1e-6; this.ra = ra; this.rb = rb; this.id = id; this.name = name; this.big = false; this.rm = Math.max(ra, rb); this.x0 = Math.min(a.x, b.x) - this.rm; this.x1 = Math.max(a.x, b.x) + this.rm; this.y0 = Math.min(a.y, b.y) - this.rm; this.y1 = Math.max(a.y, b.y) + this.rm; this.z0 = Math.min(a.z, b.z) - this.rm; this.z1 = Math.max(a.z, b.z) + this.rm; }
  from(x, y, z, o) { const px = x - this.a.x, py = y - this.a.y, pz = z - this.a.z, d = this.d, t = clamp((px * d.x + py * d.y + pz * d.z) / this.l, 0, 1); this.r = lerp(this.ra, this.rb, t); o.x = px - d.x * t; o.y = py - d.y * t; o.z = pz - d.z * t; return o.x * o.x + o.y * o.y + o.z * o.z; }
  cut(o, d) { const q = this.q || (this.q = V()); let best = 2; for (let i = 0; i <= 10; i++) { const l = Math.sqrt(this.from(o.x + d.x * i / 10, o.y + d.y * i / 10, o.z + d.z * i / 10, q)); if (l < this.r) { best = i / 10; break; } } return best; }
}
Limb.prototype.far = Tri.prototype.far;

const corners = (geo, m) => { const p = geo.attributes.position, ix = geo.index, n = ix ? ix.count : p.count, out = new Float32Array(n * 3), v = V(); for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, ix ? ix.getX(i) : i); if (m) v.applyMatrix4(m); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; } return out; };
// one thing as it was built: its corners stay a plain list until the bird comes near
class Part {
  constructor(p, id, name) { let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; } this.p = p; this.id = id; this.name = name; this.x0 = x0; this.x1 = x1; this.y0 = y0; this.y1 = y1; this.z0 = z0; this.z1 = z1; const s = [x1 - x0, y1 - y0, z1 - z0].sort((a, b) => b - a); this.size = s[0]; this.big = s[1] > 1.1; this.tris = null; }
  cut() { const l = []; for (let i = 0; i < this.p.length; i += 9) l.push(new Tri(this.p, i, this.id, this.name, this.big)); return this.tris = l; }
}
Part.prototype.far = Tri.prototype.far;

export class Solid {
  constructor() { this.name = 'house'; this.slabs = new Map(); this.stands = []; this.movers = []; this.n = 10; this.grown = new Map(); this.wide = []; this.near = []; this.atWide = V(1e9); this.atNear = V(1e9); this.stamp = 0; this.cutUp = []; this.held = 0; this.stood = 0; this.o = V(); this.best = V(); this.hit = { into: 0, name: '', id: 0, thin: false, n: V() }; this.o3 = new THREE.Object3D(); }

  // ---- used while the world is built
  // parts as they go to merge(), before they are merged: { geo, matrix }
  parts(list, name = this.name, shift = null) {
    for (const { geo, matrix } of list) {
      const q = geo.parameters; if (geo.type === 'CylinderGeometry' && Math.max(q.radiusTop, q.radiusBottom) < 0.034) continue; // wires and strings
      const m = shift ? new THREE.Matrix4().makeTranslation(shift.x, shift.y, shift.z).multiply(matrix || new THREE.Matrix4()) : matrix; this.lay(corners(geo, m), name);
    }
  }
  lay(p, name) {
    const q = new Part(p, ++this.n, name); if (q.size < 0.1) return; for (let k = Math.floor(q.z0 / SLAB), e = Math.floor(q.z1 / SLAB); k <= e; k++) { let l = this.slabs.get(k); if (!l) this.slabs.set(k, l = []); l.push(q); }
  }
  mesh(m, name = this.name) { m.updateWorldMatrix(true, false); this.lay(corners(m.geometry, m.matrixWorld), name); }
  // Many copies of one plant or stone. items as for a Field; limbs: [{ p: [points], r0, r1 }] or geo, in its own space
  stand(items, { limbs = null, geo = null, name, keep = null }) {
    let wide = 0; if (limbs) for (const l of limbs) for (const q of l.p) wide = Math.max(wide, Math.hypot(q.x, q.z)); else { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) wide = Math.max(wide, Math.hypot(p.getX(i), p.getZ(i))); }
    this.stands.push({ items: items.filter((it) => !keep || keep(it)).sort((a, b) => a.z - b.z), limbs, geo, name, wide, most: items.reduce((a, it) => Math.max(a, it.s), 0) });
  }
  // something that moves: every mesh in it so far, in the space of `frame`
  mover(frame, name, soft = false) {
    const list = []; frame.updateMatrixWorld(true); const back = frame.matrixWorld.clone().invert(); let far = 0;
    frame.traverse((m) => { if (!m.isMesh) return; const q = new Part(corners(m.geometry, new THREE.Matrix4().multiplyMatrices(back, m.matrixWorld)), ++this.n, name); q.big = false; far = Math.max(far, -q.x0, q.x1, -q.y0, q.y1, -q.z0, q.z1); list.push(q); });
    this.movers.push({ frame, name, parts: list, list: null, far: far * 1.75, inv: new THREE.Matrix4(), soft, scale: 1, on: false });
  }

  // ---- used in flight
  grow(s, k, i) {
    const key = k * 1e5 + i; let r = this.grown.get(key); if (r) { r.at = this.stamp; return r; } const it = s.items[i], d = this.o3, lean = it.lean !== undefined;
    d.position.set(it.x, it.y, it.z); d.rotation.set(it.tilt || 0, it.rot || 0, lean ? it.lean : (it.tilt || 0) * 0.7, lean ? 'ZXY' : 'XYZ'); d.scale.set(it.s, it.sy || it.s, it.s); d.updateMatrix(); r = []; // the same as Field
    if (s.limbs) s.limbs.forEach((l, j) => { const p = l.p.map((q) => q.clone().applyMatrix4(d.matrix)), n = p.length - 1; for (let e = 0; e < n; e++) r.push(new Limb(p[e], p[e + 1], lerp(l.r0, l.r1, e / n) * it.s, lerp(l.r0, l.r1, (e + 1) / n) * it.s, 1e8 + key * 64 + j, s.name)); });
    else { const p = corners(s.geo, d.matrix), id = 1e8 + key * 64; for (let e = 0; e < p.length; e += 9) r.push(new Tri(p, e, id, s.name, false)); }
    r.at = this.stamp; this.stood += r.length; this.grown.set(key, r); return r;
  }
  gather(p) {
    if (this.atWide.distanceToSquared(p) > 9) {
      this.atWide.copy(p); this.atNear.set(1e9, 0, 0); const L = this.wide = [], R = WIDE + 3, at = ++this.stamp;
      for (let k = Math.floor((p.z - R) / SLAB), e = Math.floor((p.z + R) / SLAB); k <= e; k++) { const l = this.slabs.get(k); if (l) for (const q of l) if (q.at !== at && !q.far(p.x, p.y, p.z, R)) { q.at = at; if (!q.tris) { this.held += q.cut().length; this.cutUp.push(q); } for (const t of q.tris) if (!t.far(p.x, p.y, p.z, R)) L.push(t); } }
      if (this.held > HELD) { this.held = 0; for (const q of this.cutUp) if (q.at !== at) q.tris = null; else this.held += q.tris.length; this.cutUp = this.cutUp.filter((q) => q.tris); } // what the bird has left behind goes back to a plain list
      this.stands.forEach((s, k) => { const W = s.wide * s.most * 1.15 + R, I = s.items; let a = 0, b = I.length; while (a < b) { const m = (a + b) >> 1; if (I[m].z < p.z - W) a = m + 1; else b = m; } for (; a < I.length && I[a].z < p.z + W; a++) if (Math.hypot(I[a].x - p.x, I[a].z - p.z) < s.wide * I[a].s * 1.15 + R) for (const t of this.grow(s, k, a)) if (!t.far(p.x, p.y, p.z, R)) L.push(t); });
      if (this.stood > HELD) { this.stood = 0; for (const [k, r] of this.grown) if (r.at !== at) this.grown.delete(k); else this.stood += r.length; }
    }
    if (this.atNear.distanceToSquared(p) > 0.8) { this.atNear.copy(p); this.near = this.wide.filter((t) => !t.far(p.x, p.y, p.z, NEAR + 0.9)); }
  }
  // Move q out of the thing it is deepest in. Returns that thing; the way out is left in this.best.
  push(q, r, list = this.near) {
    let top = 0, what = null; const o = this.o, B = this.best;
    for (const t of list) { if (t.far(q.x, q.y, q.z, r)) continue; const d2 = t.from(q.x, q.y, q.z, o), R = r + t.r; if (d2 >= R * R) continue; const d = Math.sqrt(d2); if (R - d > top) { top = R - d; what = t; if (d > 1e-5) B.set(o.x / d, o.y / d, o.z / d); else B.set(0, 1, 0); } }
    if (what) q.addScaledVector(B, top); return what;
  }
  // From `was` to `p` in small steps, sliding along whatever is in the way. p and vel are put right; returns the hardest touch, or null.
  move(p, was, vel, r) {
    if (was.distanceToSquared(p) > 16) return null; this.gather(p); const H = this.hit; H.into = -1; const q = was.clone(), step = p.clone().sub(was), n = Math.max(1, Math.ceil(step.length() / (r * 0.7))); step.multiplyScalar(1 / n);
    const M = this.movers.filter((m) => { m.on = m.frame.visible !== false && m.frame.getWorldPosition(this.o3.position).distanceTo(p) < m.far + 3; if (m.on) { if (!m.list) m.list = m.parts.flatMap((q) => q.cut()); m.inv.copy(m.frame.matrixWorld).invert(); m.scale = m.inv.getMaxScaleOnAxis(); } return m.on; }); if (!this.near.length && !M.length) return null;
    const meet = (t, N, soft) => { const into = -vel.dot(N); if (into > H.into) { H.into = into; H.name = t.name; H.id = t.id; H.thin = soft || t.rm < 0.12; H.n.copy(N); } if (into > 0) vel.addScaledVector(N, into); const s = step.dot(N); if (s < 0) step.addScaledVector(N, -s); }, l = V();
    for (let i = 0; i < n; i++) {
      q.add(step); for (let k = 0; k < 3; k++) { const t = this.push(q, r); if (!t) break; meet(t, this.best, false); }
      for (const m of M) { l.copy(q).applyMatrix4(m.inv); const t = this.push(l, r * m.scale, m.list); if (!t) continue; q.copy(l.applyMatrix4(m.frame.matrixWorld)); this.best.transformDirection(m.frame.matrixWorld); meet(t, this.best, m.soft); }
    }
    if (H.into < 0) return null; p.copy(q); return H;
  }
  // Everything within R of p: id → { d, x, y, z, name, id }, d from the surface, (x, y, z) the way to it
  around(p, R) {
    this.gather(p); const out = new Map(), o = this.o, look = (list, x, y, z, m) => { for (const t of list) { const r = m ? R * m.scale : R; if (t.far(x, y, z, r)) continue; const l = Math.sqrt(t.from(x, y, z, o)), d = (l - t.r) / (m ? m.scale : 1); if (d >= R) continue; const e = out.get(t.id); if (e && e.d <= d) continue; const k = -1 / (l || 1); if (m) { this.best.set(o.x * k, o.y * k, o.z * k).transformDirection(m.frame.matrixWorld); out.set(t.id, { d, x: this.best.x, y: this.best.y, z: this.best.z, name: t.name, id: t.id }); } else out.set(t.id, { d, x: o.x * k, y: o.y * k, z: o.z * k, name: t.name, id: t.id }); } };
    look(this.near, p.x, p.y, p.z, null); for (const m of this.movers) if (m.on) { const l = V().copy(p).applyMatrix4(m.inv); look(m.list, l.x, l.y, l.z, m); } return out;
  }
  // How much of the way from a to b is open, 0 to 1. big: only walls, roofs and decks count
  open(a, b, big = false) { const d = b.clone().sub(a); let k = 1; const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y), z0 = Math.min(a.z, b.z), z1 = Math.max(a.z, b.z); for (const t of this.wide) { if ((big && !t.big) || x1 < t.x0 || x0 > t.x1 || y1 < t.y0 || y0 > t.y1 || z1 < t.z0 || z0 > t.z1) continue; const c = t.cut(a, d); if (c < k) k = c; } return k; }
  // the highest thing to stand on just under (x, y, z), or null
  floor(x, y, z, deep = 0.7) { const a = V(x, y, z), d = V(0, -deep, 0); let k = 2; for (const t of this.near) { if (t.rm || x < t.x0 || x > t.x1 || z < t.z0 || z > t.z1 || y < t.y0 || y - deep > t.y1) continue; const c = t.cut(a, d); if (c < k) k = c; } return k <= 1 ? y - deep * k : null; }
}
