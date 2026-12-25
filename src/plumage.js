// The kingfisher you look at all game. It is built the way a bird is: a slim body, then a few
// thousand separate feathers laid over it like tiles, wings with an arm, a wrist and a hand that open and
// close every flight feather by itself, a tail that fans, a head that turns, and a bill that opens. Bill points +z, y is up.
import * as THREE from 'three';
import { surface, contourFeather, flightFeather } from './materials.js';
import { TAU, clamp, lerp, smoothstep, mulberry32 } from './util.js';
import { merge } from './world.js';

const col = (h) => new THREE.Color(h), V = (x, y, z) => new THREE.Vector3(x, y, z);
const AZURE = col(0x14c8f2), GLINT = col(0x7df0ff), COBALT = col(0x0a78cc), TEAL = col(0x0b5f66), CROWN = col(0x06434c), RUST = col(0xe0701c), PALE = col(0xf4ead8), DARK = col(0x05262c), SMOKE = col(0x5a4c46), MANTLE = col(0x1c5257);

// ---------------------------------------------------------------- the body as a smooth surface
// z, half-width, half-height, centre height
const BODY = [[-0.200, 0.010, 0.008, 0.016], [-0.175, 0.024, 0.018, 0.016], [-0.13, 0.043, 0.036, 0.010], [-0.07, 0.061, 0.056, 0.003], [-0.01, 0.070, 0.068, 0], [0.045, 0.069, 0.067, 0.006], [0.09, 0.060, 0.059, 0.020], [0.125, 0.054, 0.053, 0.036], [0.16, 0.055, 0.052, 0.050], [0.187, 0.050, 0.046, 0.054], [0.21, 0.036, 0.033, 0.051], [0.228, 0.020, 0.018, 0.047], [0.236, 0.008, 0.008, 0.046]];
const Z0 = BODY[0][0], Z1 = BODY[BODY.length - 1][0], TAB = [];
for (let i = 0; i <= 600; i++) {
  const u = i / 600 * (BODY.length - 1), k = Math.min(Math.floor(u), BODY.length - 2), t = u - k, a = BODY[Math.max(k - 1, 0)], b = BODY[k], d = BODY[k + 1], e = BODY[Math.min(k + 2, BODY.length - 1)];
  TAB.push(b.map((_, q) => b[q] + 0.5 * t * (d[q] - a[q] + t * (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q] + t * (3 * (b[q] - d[q]) + e[q] - a[q])))));
}
function section(z) { let lo = 0, hi = 600; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (TAB[m][0] <= z) lo = m; else hi = m; } const a = TAB[lo], b = TAB[hi], t = clamp((z - a[0]) / (b[0] - a[0] || 1), 0, 1); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)]; }
// point and outward normal at angle an (0 is the spine) and length z, lifted off the skin
function skin(an, z, lift = 0) {
  const zc = clamp(z, Z0, Z1), [w, h, y] = section(zc), [w2, h2, y2] = section(clamp(zc + 0.004, Z0, Z1)), s = Math.sin(an), c = Math.cos(an);
  const n = V(s / Math.max(w, 0.004), c / Math.max(h, 0.004), 0).normalize(), slope = ((w2 - w) * Math.abs(s) + (h2 - h) * Math.abs(c) + (y2 - y) * c) / 0.004; n.z = -clamp(slope, -1.5, 1.5); n.normalize();
  return { p: V(s * w, y + c * h, z).addScaledVector(n, lift), n };
}

// Sitting: the head stays level and sinks into the shoulders, the back slopes down in one straight line to
// the tail, and the breast fills out right under the bill. The body is laid along a curved spine, station by
// station, so nothing kinks. k = 1 is a bird at rest on a branch.
const LINE = 0.034, BEND = [0.182, 0.030], LEAN = 1.06, SPINE = [], SN = 600, SZ = [-0.34, 0.190];
const lean = (z) => LEAN * smoothstep(BEND[0], BEND[1], z) - 0.10 * smoothstep(-0.06, -0.20, z);
{ let y = LINE, z = SZ[1]; const dz = (SZ[1] - SZ[0]) / SN; for (let i = 0; i <= SN; i++) { const u = SZ[1] - i * dz, t = lean(u), l = dz * (1 - 0.16 * smoothstep(0.16, 0.12, u) * smoothstep(0.0, 0.05, u)); SPINE.push([z, y, t]); z -= Math.cos(t) * l; y -= Math.sin(t) * l; } }
// The front line of the bird at rest, chin to vent, as (z, y) every 2 cm of body length: one full, even curve.
const FRONT = [[0.190, 0.009], [0.181, -0.006], [0.176, -0.022], [0.1735, -0.040], [0.1725, -0.058], [0.171, -0.077], [0.168, -0.096], [0.162, -0.115], [0.153, -0.133], [0.140, -0.150], [0.124, -0.165], [0.107, -0.178], [0.089, -0.189], [0.071, -0.199], [0.054, -0.207], [0.038, -0.215], [0.022, -0.222], [0.007, -0.228], [-0.008, -0.233], [-0.022, -0.237]];
function front(z) { // the point, and the way the skin faces there
  const f = clamp((0.190 - z) / 0.02, 0, FRONT.length - 1.001), i = Math.floor(f), t = f - i, A = FRONT[Math.max(i - 1, 0)], B = FRONT[i], C = FRONT[i + 1], D = FRONT[Math.min(i + 2, FRONT.length - 1)];
  const at = (q) => B[q] + 0.5 * t * (C[q] - A[q] + t * (2 * A[q] - 5 * B[q] + 4 * C[q] - D[q] + t * (3 * (B[q] - C[q]) + D[q] - A[q]))), d = (q) => lerp(C[q] - A[q], D[q] - B[q], t);
  return [at(0), at(1), Math.atan2(-d(1), -d(0))];
}
export function sit(p, k, n = null) {
  if (p.z >= SZ[1]) return 0;
  const f = clamp((SZ[1] - p.z) / (SZ[1] - SZ[0]), 0, 1) * SN, i = Math.min(Math.floor(f), SN - 1), q = f - i, A = SPINE[i], B = SPINE[i + 1], t = lerp(A[2], B[2], q), c = Math.cos(t), s = Math.sin(t), sy = lerp(A[1], B[1], q), sz = lerp(A[0], B[0], q);
  const [, h, yc] = section(clamp(p.z, Z0, Z1)), w = Math.max(0, (yc - p.y) / h), m = yc - LINE, v = p.y - LINE, fill = 1 + 0.20 * smoothstep(-0.19, 0.01, p.z) * smoothstep(0.17, 0.06, p.z); // w: how far round to the front, 0 at the flank, 1 at the breastbone
  let y = sy + v * c, z = sz - v * s, a = t;
  if (w > 0) { const F = front(p.z), g = smoothstep(0, 0.6, w), my = sy + m * c, mz = sz - m * s, on = smoothstep(-0.215, -0.185, p.z); y = lerp(y, my + (F[1] - my) * w, g * on); z = lerp(z, mz + (F[0] - mz) * w, g * on); a = lerp(t, F[2], g * on); }
  p.set(p.x * lerp(1, fill, k), lerp(p.y, y, k), lerp(p.z, z, k)); if (n) { const ca = Math.cos(a), sa = Math.sin(a), ny = n.y, nz = n.z; n.y = ny * ca + nz * sa; n.z = nz * ca - ny * sa; } return t * k;
}

// In the air the body is drawn out: a clear neck, broad flat shoulders where the wings are carried, and a rump that runs
// slim into the tail. Only the flying shape is changed; the sitting one above is measured from photographs.
const NECK = [0.0485, 0.112];
function fly(p, n = null) {
  const z = p.z, dip = (c, w) => Math.exp(-(((z - c) / w) ** 2)), sx = 1 - 0.16 * dip(0.112, 0.020) + 0.10 * dip(0.048, 0.030) - 0.17 * smoothstep(-0.02, -0.13, z), y0 = section(clamp(z, Z0, Z1))[2], up = p.y > y0 ? 1 : 0;
  const sy = 1 - 0.10 * dip(0.112, 0.020) - (up ? 0.14 : 0.24) * smoothstep(0.10, 0.03, z) - 0.10 * smoothstep(-0.02, -0.13, z); p.x *= sx; p.y = y0 + (p.y - y0) * sy; if (n) n.set(n.x / sx, n.y / sy, n.z).normalize(); return p;
}

// ---------------------------------------------------------------- where each colour goes
const tmp = new THREE.Color();
function paint(an, z, rnd, out) {
  const up = Math.abs(an), j = (rnd - 0.5) * 0.16;
  if (z > 0.112) { // head
    out.copy(CROWN).lerp(TEAL, 0.3 + rnd * 0.4);
    const lore = z > 0.186;
    out.lerp(RUST, smoothstep(1.16, 1.26, up + j) * smoothstep(0.142, 0.152, z + j * 0.05));
    out.lerp(PALE, smoothstep(1.02, 1.12, up + j) * (1 - smoothstep(0.142, 0.152, z + j * 0.05)) * (1 - smoothstep(1.9, 2.0, up)));
    out.lerp(tmp.copy(COBALT).lerp(TEAL, 0.25 + rnd * 0.5), smoothstep(1.72, 1.8, up + j) * (1 - smoothstep(2.12, 2.2, up + j)) * smoothstep(0.112, 0.13, z) * (1 - smoothstep(0.2, 0.215, z))); // moustache
    out.lerp(PALE, smoothstep(2.18, 2.28, up + j)); if (lore) out.lerp(DARK, (1 - smoothstep(0.10, 0.2, Math.abs(up - 1.38))) * 0.9);
  } else {
    out.copy(TEAL).lerp(MANTLE, 0.35 + rnd * 0.5).lerp(COBALT, 0.3 * smoothstep(0, -0.1, z)); out.lerp(RUST, smoothstep(1.42, 1.56, up + j)); out.lerp(PALE, smoothstep(2.3, 2.6, up) * smoothstep(0.08, 0.112, z));
    const w = lerp(0.66, 0.27, smoothstep(-0.10, 0.05, z)) * (1 - 0.25 * smoothstep(0.06, 0.112, z)), s = 1 - smoothstep(w * 0.72, w * 1.12, up + j * 1.4); // narrow between the shoulders, wide over the rump
    out.lerp(AZURE, s); out.lerp(COBALT, s * (0.55 * smoothstep(-0.10, -0.17, z) + 0.35 * smoothstep(0.5, 1, up / w)));
  }
  return out.multiplyScalar(0.82 + rnd * 0.36);
}

// ---------------------------------------------------------------- feathers
// Collects small curved cards. at(s, q) gives { p, n } for s along the feather and q = -1 … 1 across it.
export class Feathers {
  constructor() { Object.assign(this, { pos: [], nor: [], uv: [], col: [], plume: [], idx: [] }); }
  add(at, shade, rows = 4, seed = 0) {
    const base = this.pos.length / 3;
    for (let i = 0; i <= rows; i++) for (let q = -1; q <= 1; q++) {
      const s = i / rows, { p, n, span = 0 } = at(s, q), c = shade(s, q);
      this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.uv.push((q + 1) / 2, s); this.col.push(c.r, c.g, c.b); this.plume.push(span, seed);
      if (i < rows && q < 1) { const k = base + i * 3 + q + 1; this.idx.push(k, k + 1, k + 3, k + 1, k + 4, k + 3); }
    }
  }
  build(upright = false) {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.pos, 3)); g.setAttribute('normal', f(this.nor, 3)); g.setAttribute('uv', f(this.uv, 2)); g.setAttribute('color', f(this.col, 3)); g.setAttribute('plume', f(this.plume, 2)); g.setIndex(this.idx);
    return upright ? withSit(g) : g;
  }
}
function withSit(g) {
  const P = g.attributes.position, N = g.attributes.normal, a = [], b = [], p = V(0, 0, 0), n = V(0, 0, 0);
  for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i); const p1 = p.clone(), n1 = n.clone(); sit(p, 1, n); a.push(p.x, p.y, p.z); b.push(n.x, n.y, n.z); fly(p1, n1); P.setXYZ(i, p1.x, p1.y, p1.z); N.setXYZ(i, n1.x, n1.y, n1.z); }
  g.morphAttributes.position = [new THREE.Float32BufferAttribute(a, 3)]; g.morphAttributes.normal = [new THREE.Float32BufferAttribute(b, 3)]; return g;
}
// a feather lying on the body, rooted at (an, z) and pointing to the tail
function onSkin(an, z, L, W, lift, turn = 0, rise = 0.004) {
  return (s, q) => {
    const zz = z - L * s * Math.cos(turn), [w, h] = section(clamp(zz, Z0, Z1)), R = Math.max((w + h) / 2, 0.022), a = an + (L * s * Math.sin(turn) + q * W * 0.5) / R;
    return skin(a, zz, lift + rise * s + (1 - q * q) * W * 0.10);
  };
}

function coat(rng) {
  const body = new Feathers(), head0 = new Feathers(), c = new THREE.Color(), root = new THREE.Color(); let z = -0.172, row = 0;
  while (z < 0.232) { // rows from the tail forward, each covering the roots of the one behind
    const head = smoothstep(0.10, 0.14, z), face = smoothstep(0.185, 0.215, z), L = lerp(lerp(0.030, 0.0125, head), 0.0075, face), W = L * lerp(0.62, 0.72, head), [w, h] = section(z), n = Math.max(7, Math.round(TAU * (w + h) / 2 / (W * 0.56)));
    for (let i = 0; i < n; i++) {
      const an = ((i + (row % 2) * 0.5 + (rng() - 0.5) * 0.3) / n) * TAU - Math.PI, rnd = rng(), up = Math.abs(an), zr = z + (rng() - 0.5) * L * 0.25 + L * 0.5, l = L * (0.85 + rng() * 0.35);
      if (z > 0.18 && Math.abs(up - 1.27) < 0.2 && z < 0.2) continue; const F = zr > NECK[1] + 0.004 ? head0 : body; // (room for the eye) the head turns by itself
      const tip = paint(an, zr - l * 0.8, rnd, new THREE.Color()), crown = zr > 0.108 && up < 1.12, azure = tip.b > 0.45 && tip.r < 0.2 && !crown, glint = azure && rng() < 0.3;
      root.copy(tip).multiplyScalar(azure ? 0.42 : tip.r > 0.4 ? 0.74 : 0.5); const loose = tip.r > 0.4 && !head, silk = azure && !head ? 1 + 0.75 * smoothstep(0.06, -0.06, z) : 1; // breast feathers are soft and long, those of the back hang in long bright strands
      F.add(onSkin(an, zr, l * (loose ? 1.25 : silk), W * (0.9 + rng() * 0.25) * (silk > 1 ? 0.80 : 1), 0.0006 + rnd * 0.0008, (rng() - 0.5) * (loose ? 0.7 : 0.35), head ? 0.0016 : loose ? 0.0022 : 0.0036), (s, q) => {
        c.copy(root).lerp(tip, smoothstep(0.1, 0.65, s));
        if (crown) c.lerp(AZURE, smoothstep(0.62, 0.80, s) * (1 - Math.abs(q) * 0.45) * (rnd < 0.7 ? 0.42 : 0.08)); // a small bright bar on most dark crown feathers
        if (glint) c.lerp(GLINT, smoothstep(0.35, 0.9, s) * (1 - Math.abs(q) * 0.6) * 0.75);
        return c;
      }, crown || head ? 3 : 4, rnd);
    }
    z += L * 0.36; row++;
  }
  // long coverts that run from the rump out over the root of the tail and end in a point
  for (let i = 0; i < 46; i++) { const k = rng() * 2 - 1, an = k * 1.0, rnd = rng(), L = lerp(0.075, 0.042, Math.abs(k)) * (0.85 + rnd * 0.3), t2 = AZURE.clone().lerp(COBALT, 0.12 + Math.abs(k) * 0.6), r2 = t2.clone().multiplyScalar(0.45); body.add(onSkin(an, -0.128 - rng() * 0.040, L, 0.013, 0.003 + rnd * 0.0015, -k * 0.10, 0.004), (s, q) => { c.copy(r2).lerp(t2, smoothstep(0.05, 0.5, s)); if (rnd > 0.6) c.lerp(GLINT, smoothstep(0.3, 0.9, s) * (1 - Math.abs(q)) * 0.6); return c; }, 5, rnd); }
  // shoulder feathers, dark, closing the gap between back and wing
  for (const side of [1, -1]) for (let i = 0; i < 34; i++) { const rnd = rng(), t2 = TEAL.clone().lerp(MANTLE, rng() * 0.8).multiplyScalar(0.8 + rnd * 0.4), z = lerp(0.092, -0.005, rng()), an = side * lerp(0.42, 1.12, rng()); body.add(onSkin(an, z, 0.052 * (0.8 + rnd * 0.4), 0.021, 0.0045 + rnd * 0.002, side * 0.24, 0.005), (s) => c.copy(t2).multiplyScalar(0.5 + 0.5 * smoothstep(0, 0.6, s)), 4, rnd); }
  return [body.build(true), head0.build(true)];
}
// the skin under the feathers: same colours, darker, so no gap ever shows through
function underBody(from, to) {
  const pos = [], color = [], idx = [], c = new THREE.Color(), R = Math.round(70 * (to - from) / (Z1 - Z0)), S = 40, nor = [];
  for (let i = 0; i <= R; i++) for (let j = 0; j <= S; j++) {
    const z = lerp(from, to, i / R), an = j / S * TAU - Math.PI, { p, n } = skin(an, z, -0.0008); pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); paint(an, z, 0.5, c).multiplyScalar(0.45); color.push(c.r, c.g, c.b);
    if (i < R && j < S) { const q = i * (S + 1) + j; idx.push(q, q + 1, q + S + 1, q + 1, q + S + 2, q + S + 1); }
  }
  const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', pos], ['normal', nor], ['color', color]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.setIndex(idx); return withSit(g);
}

// ---------------------------------------------------------------- wings
// An open wing hangs on three bones: upper arm, forearm, hand. u runs along its front edge, 0 at the shoulder, WRIST at
// the wrist, 1 at the tip of the hand. Every feather is rooted at some u and keeps its own bearing, so when the
// bones fold the feathers slide shut over each other like a fan, and when they open the tips part like fingers.
const SPAN = 0.46, WRIST = 0.55, BONE = [0.078, 0.112, 0.080];
const web = (lead, trail, dark) => { const c = new THREE.Color(); return (s, q) => c.copy(lead).lerp(trail, smoothstep(-0.7, 0.5, q)).lerp(dark, smoothstep(0.55, 1, s) * 0.6); };
const thinner = (u) => 1 - 0.42 * smoothstep(0.35, 1, u); // everything is smaller out on the hand
// The bones at a given opening (1 = stretched, 0 = shut) and fan (feathers of the hand spread wider)
function bones(open, fan, out) {
  const h = lerp(-2.15, -0.30, open), f = lerp(0.72, 0.46, open), m = lerp(-1.62, -0.14, open), ex = Math.cos(h) * BONE[0], ez = Math.sin(h) * BONE[0], wx = ex + Math.cos(f) * BONE[1], wz = ez + Math.sin(f) * BONE[1];
  return Object.assign(out, { wx, wz, hx: wx + Math.cos(m) * BONE[2], hz: wz + Math.sin(m) * BONE[2], a: [lerp(-1.62, -1.80, open), lerp(-1.56, -1.42, open), lerp(-1.60, -0.26, open)], fan: fan * open });
}
// where the front edge is at u, and which way a feather rooted there points
function along(K, u, o) {
  if (u < WRIST) { const t = u / WRIST, b = 0.010 * Math.sin(t * Math.PI); o[0] = K.wx * t; o[1] = K.wz * t - b; o[2] = lerp(K.a[0], K.a[1], t); }
  else { const t = (u - WRIST) / (1 - WRIST), r = 0.007 * Math.sin(t * Math.PI); o[0] = lerp(K.wx, K.hx, t) + r * 0.3; o[1] = lerp(K.wz, K.hz, t) + r; o[2] = lerp(K.a[1], K.a[2], Math.pow(t, 0.92)) + K.fan * (t - 0.35) * 0.30; }
}
class Wing {
  constructor() { Object.assign(this, { l: [], w: [], h: [], s: [], n: [], uv: [], col: [], plume: [], idx: [], parts: [] }); }
  // u: root on the front edge; d: how far behind it; L, W: size; y: height in the stack; o: lean off the common bearing, bow, camber, taper, slot (0..1, how freely it turns), alula
  add(u, d, L, W, y, shade, rows, seed, o = {}) {
    const from = this.l.length, cl = Math.cos(o.lean || 0), sl = Math.sin(o.lean || 0), bow = o.bow ?? 0.05, taper = o.taper || 0;
    for (let i = 0; i <= rows; i++) for (let q = -1; q <= 1; q++) {
      const s = i / rows, a = L * s, b = -q * W * 0.5 * (1 - taper * s * s) - bow * L * s * s, c = shade(s, q); this.l.push(d + a * cl - b * sl); this.w.push(a * sl + b * cl); this.h.push(y + (o.camber || 0) * Math.sin(Math.min(s * 1.2, 1) * Math.PI) - q * 0.0012 - (o.droop || 0) * s * s); this.s.push(s); this.n.push(-q * 0.22, 1, 0.10);
      this.uv.push((q + 1) / 2, s); this.col.push(c.r, c.g, c.b); this.plume.push(u, seed); if (i < rows && q < 1) { const k = from + i * 3 + q + 1; this.idx.push(k, k + 1, k + 3, k + 1, k + 4, k + 3); }
    }
    this.parts.push({ u, from, to: this.l.length, slot: o.slot || 0, flex: o.flex || 0, alula: o.alula || 0 });
  }
  // the arm itself: skin and muscle under the small feathers, thick at the shoulder, a blade at the hand
  arm(top, under) {
    const R = 20, S = 10, base = this.l.length; for (let i = 0; i <= R; i++) {
      const u = i / R, from = this.l.length, k = thinner(u), chord = lerp(0.036, 0.016, u), thick = lerp(0.0125, 0.0028, smoothstep(0, 0.9, u)); for (let j = 0; j <= S; j++) { const a = j / S * TAU, x = Math.cos(a), y = Math.sin(a), c = y > -0.1 ? top : under; this.l.push(chord * 0.5 - x * chord * 0.62 - 0.002); this.w.push(0); this.h.push(y * thick * (0.7 + 0.3 * x) * k + 0.001); this.s.push(0); this.n.push(0, y, -x); this.uv.push(0.62, 0.4); this.col.push(c.r, c.g, c.b); this.plume.push(u, 0.5); if (i < R && j < S) { const q = base + i * (S + 1) + j; this.idx.push(q, q + S + 1, q + 1, q + 1, q + S + 1, q + S + 2); } }
      this.parts.push({ u, from, to: this.l.length, slot: 0, flex: 0, alula: 0 });
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n), n = this.l.length; g.setAttribute('position', f(new Array(n * 3).fill(0), 3)); g.setAttribute('normal', f(new Array(n * 3).fill(0), 3)); g.setAttribute('uv', f(this.uv, 2)); g.setAttribute('color', f(this.col, 3)); g.setAttribute('plume', f(this.plume, 2)); g.setIndex(this.idx);
    for (const k of ['l', 'w', 'h', 's', 'n']) this[k] = new Float32Array(this[k]); return g;
  }
}
function openWing(rng) {
  const F = new Wing(), tealEdge = col(0x10a0a8), blueEdge = col(0x17a6d8), brown = col(0x7a6157), ink = col(0x2f2622), rosy = col(0x8a675c); F.arm(TEAL.clone().multiplyScalar(0.55), RUST.clone().lerp(PALE, 0.25).multiplyScalar(0.6));
  // ten primaries, the outermost a little shorter, so the wing ends in a point that opens into fingers
  const LONG = [0.128, 0.134, 0.142, 0.151, 0.161, 0.172, 0.182, 0.190, 0.190, 0.176];
  for (let i = 0; i < 10; i++) { const t = i / 9, r = rng(); F.add(lerp(WRIST + 0.045, 1, t), 0.010 * (1 - t * 0.6), LONG[i], lerp(0.028, 0.0235, t), 0.0004 * (9 - i), web(tealEdge.clone().lerp(SMOKE, 0.35 + 0.45 * t), brown.clone().lerp(rosy, r), ink), 8, r, { bow: lerp(0.05, 0.09, t), taper: lerp(0.25, 0.58, t), camber: 0.004, slot: 0.4 + 0.6 * t, flex: 0.5 + 0.5 * t }); }
  // fourteen secondaries: blue on the front web, rosy brown behind it, so the open wing is striped
  for (let i = 0; i < 14; i++) { const t = i / 13, r = rng(); F.add(lerp(0.015, WRIST + 0.01, t), 0.014, lerp(0.110, 0.122, Math.sin(t * Math.PI * 0.8)), 0.029, 0.0040 + 0.0004 * (13 - i), web(blueEdge.clone().lerp(tealEdge, r * 0.8), brown.clone().lerp(TEAL, 0.18 + r * 0.15), ink), 7, r, { bow: 0.05, taper: 0.12, camber: 0.006, droop: 0.007, slot: 0.25, flex: 0.35 }); }
  // coverts in five rows, each shorter, higher and closer to the front edge than the last; the small ones carry the spots
  for (const [n, L, W, d, y, to] of [[27, 0.062, 0.021, 0.016, 0.0082, 0.95], [31, 0.043, 0.018, 0.010, 0.0100, 0.92], [35, 0.030, 0.0145, 0.005, 0.0112, 0.94], [39, 0.021, 0.012, 0.000, 0.0112, 0.97], [44, 0.015, 0.010, -0.005, 0.0090, 1]]) for (let i = 0; i < n; i++) {
    const u = to * (i + rng() * 0.35) / n, k = thinner(u), rnd = rng(), c = new THREE.Color(), big = L > 0.05, base = TEAL.clone().lerp(big ? blueEdge : tealEdge, 0.18 + rnd * 0.40).lerp(MANTLE, big ? 0.1 : 0.25 + 0.35 * u).lerp(SMOKE, 0.55 * smoothstep(0.62, 1, u)).multiplyScalar(0.85 + rnd * 0.3), spot = !big && L > 0.018 && u < 0.72 && rng() < 0.8;
    F.add(u, d * k, L * k * (0.9 + rnd * 0.2), W * lerp(1, 0.8, u), y * lerp(1, 0.40, smoothstep(0.1, 1, u)), (s, q) => { c.copy(base).multiplyScalar(0.55 + 0.45 * smoothstep(0, 0.5, s)); if (spot) c.lerp(GLINT, smoothstep(0.62, 0.8, s) * (1 - Math.abs(q)) * 0.9); return c; }, 3, rnd, { lean: (rng() - 0.5) * 0.12, bow: 0.02, camber: 0.002, droop: 0.0015 });
  }
  // the thumb: three stiff feathers at the wrist that lift when the bird flies slowly
  for (let i = 0; i < 3; i++) F.add(WRIST + 0.015 + i * 0.012, 0.000, 0.050 - i * 0.008, 0.012, 0.0085 + i * 0.0006, web(tealEdge.clone().lerp(SMOKE, 0.3), MANTLE, SMOKE), 3, rng(), { lean: 0.42, alula: 1, taper: 0.3 });
  // the lining: rusty, pale toward the hand
  for (const [n, L, d, y] of [[22, 0.054, 0.012, -0.0050], [26, 0.034, 0.003, -0.0062], [30, 0.020, -0.004, -0.0050]]) for (let i = 0; i < n; i++) { const u = (i + rng() * 0.3) / n, rnd = rng(), k = thinner(u), c = RUST.clone().lerp(PALE, 0.10 + rnd * 0.16 + 0.25 * u).multiplyScalar(0.8); F.add(u * 0.96, d * k, L * k, 0.021, y * lerp(1, 0.4, u), () => c, 3, rnd, { bow: 0.02 }); }
  return F;
}
// The closed wing, laid along the flank.
function wingClosed(rng, side) {
  const F = new Feathers(), tealEdge = col(0x118a98), brown = col(0x5d4e46), ink = col(0x1f1b1a), put = (an, z, L, W, lift, turn, shade, rows) => F.add(onSkin(side * an, z, L, W, lift, side * turn, 0.002), shade, rows, rng());
  for (let i = 0; i < 7; i++) put(1.36 - i * 0.05, -0.012 - i * 0.004, 0.185 - i * 0.012, 0.024, 0.007 + i * 0.0006, -0.17, web(brown, ink, ink), 7);
  for (let i = 0; i < 9; i++) put(1.42 - i * 0.095, 0.022 - i * 0.004, 0.128 - i * 0.004, 0.026, 0.0115 + i * 0.0005, -0.08, web(tealEdge.clone().lerp(COBALT, rng() * 0.5), brown.clone().lerp(TEAL, 0.4), ink), 6);
  for (const [z, L, n, lift] of [[0.036, 0.052, 10, 0.0165], [0.050, 0.038, 11, 0.0185], [0.064, 0.028, 12, 0.0195], [0.077, 0.021, 13, 0.0185], [0.088, 0.016, 13, 0.0150], [0.097, 0.013, 12, 0.0095]]) for (let i = 0; i < n; i++) {
    const rnd = rng(), c = new THREE.Color(), base = TEAL.clone().lerp(tealEdge, 0.2 + rnd * 0.5), an = lerp(0.50, 1.80, (i + 0.2 + rng() * 0.4) / n), spot = L < 0.045 && rng() < 0.8;
    put(an, z + (rng() - 0.5) * 0.006 - Math.abs(an - 1.05) * 0.018, L * (0.9 + rnd * 0.25), L * 0.5, lift * (1 - Math.pow(Math.abs(an - 1.05) / 0.75, 3) * 0.75), -0.06, (s, q) => { c.copy(base).multiplyScalar(0.55 + 0.45 * smoothstep(0, 0.5, s)); if (spot) c.lerp(GLINT, smoothstep(0.62, 0.82, s) * (1 - Math.abs(q)) * 0.95); return c; }, 3);
  }
  return F.build(true);
}

// bill: a dagger, higher than wide, closing to one point
function mandible(y0, y1, w, h, len, c0, c1, belly) {
  const R = 14, S = 16, pos = [], cl = [], idx = [], c = new THREE.Color();
  for (let i = 0; i <= R; i++) for (let j = 0; j <= S; j++) {
    const u = i / R, a = j / S * TAU, k = Math.pow(1 - u, 0.74) * 0.985 + 0.015, sy = Math.sin(a), flat = sy * belly < 0 ? 0.25 : 1; pos.push(Math.cos(a) * w * k, lerp(y0, y1, u) + sy * h * k * flat, 0.212 + len * u);
    c.copy(c0).lerp(c1, smoothstep(0, 0.35, u)); cl.push(c.r, c.g, c.b); if (i < R && j < S) { const q = i * (S + 1) + j; idx.push(q, q + S + 1, q + 1, q + 1, q + S + 1, q + S + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

const REST = { lift: 0.1, hand: 0, twist: 0, sweep: 0, reach: 1, fan: 0, flex: 0, slot: 0, thumb: 0 };
export class Plumage {
  constructor(group) {
    const rng = mulberry32(77), cast = (m, to = group) => { m.castShadow = m.receiveShadow = true; to.add(m); return m; };
    const soft = contourFeather(), stiff = flightFeather(), cloth = (map, extra = {}) => surface({ mode: 'feather', map, vertexColors: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.5, detail: 0.1, bump: 0, envMapIntensity: 1, ...extra });
    this.coatMat = cloth(soft, { envMapIntensity: 0.7, roughness: 0.56 }); this.stiffMat = cloth(stiff);
    // The head hangs on its own hinge at the neck, so it can stay level and look ahead while the body banks.
    this.head = new THREE.Group(); this.head.position.set(0, NECK[0], NECK[1]); group.add(this.head); const top = new THREE.Group(); top.position.set(0, -NECK[0], -NECK[1]); this.head.add(top);
    const hide = surface({ vertexColors: true, roughness: 0.9, detail: 0.2, scale: 60, bump: 0 }), [torso, face] = coat(rng); this.sitting = [cast(new THREE.Mesh(underBody(Z0, 0.150), hide)), cast(new THREE.Mesh(torso, this.coatMat)), cast(new THREE.Mesh(underBody(0.112, Z1), hide), top), cast(new THREE.Mesh(face, this.coatMat), top)];
    this.closed = [1, -1].map((s) => cast(new THREE.Mesh(wingClosed(rng, s), this.stiffMat))); this.sitting.push(...this.closed);

    // open wings: one sharp copy, and four see-through ones that smear a fast wing beat (drawn after the water)
    this.plan = openWing(rng); const flat = this.plan.geometry(); this.wings = [];
    for (const side of [1, -1]) for (let g = 0; g < 5; g++) {
      const geo = flat.clone(), mat = cloth(stiff, g ? { veil: 1, transparent: true, depthWrite: false, alphaTest: 0 } : { veil: 0 }), m = new THREE.Mesh(geo, mat); m.scale.x = side; m.position.set(side * 0.040, 0.030, 0.070); m.frustumCulled = false; m.castShadow = g === 0; m.receiveShadow = true; if (g) { m.layers.set(1); m.renderOrder = 12; } group.add(m); this.wings.push({ m, geo, mat, side, g });
    }
    this.curve = new Float64Array(33 * 4); this.K = {}; this.at3 = [0, 0, 0];

    // tail: twelve blue feathers on one hinge, stacked from the middle outward
    const F = new Feathers(), tc = web(col(0x0f82c4), col(0x0a4f8e), col(0x083058)); F.add((s, q) => ({ p: V(q * lerp(0.006, 0.0135, Math.pow(s, 0.6)), 0.0025 * (1 - q * q) - 0.006 * s * s, -0.138 * s), n: V(q * 0.3, 1, 0).normalize() }), tc, 7, 0.5);
    this.tail = new THREE.Group(); group.add(this.tail); this.rect = new THREE.InstancedMesh(F.build(), cloth(stiff, { envMapIntensity: 0.35, roughness: 0.72 }), 12); this.rect.castShadow = this.rect.receiveShadow = true; this.rect.frustumCulled = false; this.tail.add(this.rect);

    const horn = surface({ vertexColors: true, roughness: 0.32, detail: 0.12, scale: 70, bump: 0.0004, side: THREE.DoubleSide }), black = col(0x14110f);
    this.upper = cast(new THREE.Mesh(mandible(0.0535, 0.0465, 0.0124, 0.0146, 0.196, col(0x231a16), black, 1), horn), top);
    this.jaw = new THREE.Group(); this.jaw.position.set(0, 0.0485, 0.212); top.add(this.jaw); const lower = mandible(-0.0008, -0.0026, 0.0114, 0.0120, 0.187, col(0x8a3a1c), col(0x2a1712), -1); lower.translate(0, 0, -0.212); this.lower = cast(new THREE.Mesh(lower, horn), this.jaw);
    const eye = surface({ color: 0x070403, roughness: 0.04, detail: 0, bump: 0, envMapIntensity: 2.2 }), lid = surface({ color: 0x1a1512, roughness: 0.6, detail: 0.2, scale: 90, bump: 0 });
    for (const s of [-1, 1]) {
      const { p, n } = skin(s * 1.27, 0.189, -0.0042), e = new THREE.Mesh(new THREE.SphereGeometry(0.0098, 24, 18), eye), r = new THREE.Mesh(new THREE.TorusGeometry(0.0092, 0.0016, 8, 26), lid);
      e.position.copy(p); r.position.copy(p).addScaledVector(n, 0.0034); r.quaternion.setFromUnitVectors(V(0, 0, 1), n); top.add(e, r);
    }
    this.feet = new THREE.Group(); const red = surface({ color: 0xc83a14, roughness: 0.45, detail: 0.3, scale: 90, bump: 0.0006 });
    for (const s of [-1, 1]) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0048, 0.024, 10), red); l.position.set(s * 0.02, 0.008, 0); this.feet.add(l);
      for (let t = -1; t <= 2; t++) { const back = t === 2, toe = new THREE.Mesh(new THREE.CapsuleGeometry(0.0038, 0.022, 4, 8), red), a = back ? Math.PI : t * 0.34; toe.rotation.set(Math.PI / 2 + 0.25, a, 0, 'YXZ'); toe.position.set(s * 0.02 + Math.sin(a) * 0.013, -0.006, Math.cos(a) * 0.013); this.feet.add(toe); }
    }
    group.add(this.feet);
    this.beakSlot = new THREE.Group(); this.beakSlot.position.set(0, 0.0465, 0.325); top.add(this.beakSlot);
    this.pose({ wings: [REST, REST], fold: 1, smear: 0, spread: 0.2, tip: 0, sit: 1, open: 0 });
  }

  // One wing in one moment. reach opens the bones, fan parts the feathers of the hand; lift turns the arm and hand the outer
  // half; twist pitches the whole wing; flex bends the feather tips with the air; slot turns each feather on its shaft.
  bend(w, o, size) {
    const C = this.curve, n = 32, ds = SPAN / n, F = this.plan, K = bones(o.reach, o.fan, this.K), A = this.at3; let x = 0, y = 0;
    for (let i = 0; i <= n; i++) { const s = i / n, a = o.lift + o.hand * smoothstep(0.25, 0.95, s), c = Math.cos(a), t = Math.sin(a), j = i * 4; C[j] = x; C[j + 1] = y; C[j + 2] = c; C[j + 3] = t; x += c * ds; y += t * ds; }
    const p = w.geo.attributes.position.array, m = w.geo.attributes.normal.array, cs = Math.cos(o.sweep), sn = Math.sin(o.sweep), { l, w: wd, h, s: along1, n: N } = F, twist = Math.sin(o.twist), per = n / SPAN, bit = 0.75 / n;
    for (const q of F.parts) {
      along(K, q.u, A); const x0 = A[0] * cs + A[1] * sn, z0 = A[1] * cs - A[0] * sn, a = A[2] - o.sweep + q.alula * o.thumb * 0.25, dx = Math.cos(a), dz = Math.sin(a), turn = Math.sin(o.slot * q.slot), rise = o.flex * q.flex, th = q.alula * o.thumb * 0.03;
      for (let v = q.from; v < q.to; v++) {
        const L = l[v], W = wd[v], sv = along1[v], X = x0 + dx * L - dz * W, Z = z0 + dz * L + dx * W, f = X <= 0 ? 0 : X >= SPAN ? n : X * per, k = f >= n - 1 ? n - 1 : f | 0, t = f - k, j = k * 4, c = C[j + 2] + (C[j + 6] - C[j + 2]) * t, s = C[j + 3] + (C[j + 7] - C[j + 3]) * t; // between two places so close, the straight line will do
        const q2 = h[v] + W * turn + rise * sv * sv * 0.05 + th * sv + twist * (0.02 - Z) * (0.45 + bit * f), over = X < 0 ? X * 0.25 : 0, i = v * 3; // nothing reaches in over the back
        p[i] = (C[j] + (C[j + 4] - C[j]) * t - s * q2 + over) * size; p[i + 1] = (C[j + 1] + (C[j + 5] - C[j + 1]) * t + c * q2) * size; p[i + 2] = Z * size;
        const na = N[i], ny = N[i + 1], nl = N[i + 2], nx = dx * nl - dz * na; m[i] = nx * c - ny * s; m[i + 1] = nx * s + ny * c; m[i + 2] = dz * nl + dx * na + twist * 0.8;
      }
    }
    w.geo.attributes.position.needsUpdate = w.geo.attributes.normal.needsUpdate = true;
  }
  // o: { wings: [left, right] each { lift, hand, twist, sweep, reach, fan, flex, slot, thumb }, was: [[left, right], …] earlier moments, fold, smear, spread, tip, tilt, sway, look: [pitch, yaw, roll] of the head, sit, open }
  pose(o) {
    const openW = o.fold < 0.80, shut = smoothstep(0.05, 0.8, o.fold), size = 1 - 0.25 * smoothstep(0.3, 0.8, o.fold);
    for (const m of this.closed) m.visible = o.fold > 0.62;
    for (const w of this.wings) {
      const on = openW && (w.g === 0 || o.smear > 0.05); w.m.visible = on; if (!on) continue; const k = w.side > 0 ? 0 : 1, q = w.g && o.was ? o.was[w.g - 1][k] : o.wings[k];
      this.bend(w, shut > 0 ? { ...q, reach: q.reach * (1 - shut), lift: lerp(q.lift, -0.35, shut), hand: lerp(q.hand, -0.5, shut) } : q, size); w.mat.userData.keep.value = o.smear;
    }
    const lk = o.look, free = 1 - o.sit; if (lk) this.head.rotation.set(lk[0] * free, lk[1] * free, lk[2] * free, 'YXZ'); else this.head.rotation.set(0, 0, 0);
    for (const m of this.sitting) m.morphTargetInfluences[0] = o.sit;
    const p = V(0, 0.021, -0.150), t = sit(p, o.sit), d = new THREE.Object3D(); this.tail.position.copy(p); this.tail.rotation.set(o.tip - t, (o.sway || 0) * (1 - o.sit), (o.tilt || 0) * (1 - o.sit), 'YXZ'); this.tail.scale.z = 1 - 0.32 * o.sit;
    for (let i = 0; i < 12; i++) { const k = (i - 5.5) / 5.5, a = Math.abs(k); d.position.set(k * (0.010 + o.spread * 0.004), -a * 0.005, 0); d.rotation.set(0, -k * (0.05 + o.spread * 0.78), -k * 0.18); d.scale.set(1 + o.spread * 0.12, 1, 1 - a * a * 0.10); d.updateMatrix(); this.rect.setMatrixAt(i, d.matrix); }
    this.rect.instanceMatrix.needsUpdate = true;
    const f = V(0, -0.056, -0.075); sit(f, o.sit); this.feet.position.copy(f).add(V(0, -0.012, 0)); this.foot = f; this.jaw.rotation.x = o.open;
  }
}

// silvery fish: dark back, bright flank, forked tail. bend > 0 droops both ends, for one held in a bill.
export function fishGeometry(len, tall, back, flank, belly, bend = 0) {
  const pos = [], color = [], idx = [], R = 16, S = 10, c = new THREE.Color(), A = col(back), B = col(flank), D = col(belly);
  for (let i = 0; i <= R; i++) {
    const u = i / R, z = (0.5 - u) * len, r = Math.pow(Math.sin(Math.PI * Math.pow(Math.min(u * 0.93 + 0.015, 1), 0.72)), 0.85) * (1 - u * 0.12) + (u > 0.8 ? 0.05 : 0);
    for (let j = 0; j <= S; j++) { const a = j / S * Math.PI * 2, y = Math.cos(a), k = -bend * z * z / len; pos.push(Math.sin(a) * r * tall * 0.42, y * r * tall + k, z); c.copy(D).lerp(B, smoothstep(-0.8, -0.2, y)).lerp(A, smoothstep(0.15, 0.65, y)); if (u < 0.13 && u > 0.07 && Math.abs(y) < 0.35) c.setRGB(0.01, 0.01, 0.01); color.push(c.r, c.g, c.b); if (i < R && j < S) { const q = i * (S + 1) + j; idx.push(q, q + S + 1, q + 1, q + 1, q + S + 1, q + S + 2); } }
  }
  const at = pos.length / 3, e = -len * 0.44, y0 = -bend * e * e / len, y1 = -bend * (len * 0.66) ** 2 / len;
  for (const s of [1, -1]) { const n = pos.length / 3; pos.push(0, y0 + s * 0.02 * len, e, 0, y1 + s * tall * 0.95, -len * 0.68, 0, y1 + s * tall * 0.12, -len * 0.58); for (let i = 0; i < 3; i++) color.push(A.r * 1.4 + 0.05, A.g * 1.4 + 0.05, A.b * 1.4 + 0.05); idx.push(n, n + 1, n + 2, n, n + 2, n + 1); }
  { const n = pos.length / 3; pos.push(0, tall * 0.9, len * 0.12, 0, tall * 1.25, -len * 0.06, 0, tall * 0.75, -len * 0.2); for (let i = 0; i < 3; i++) color.push(A.r + 0.04, A.g + 0.04, A.b + 0.04); idx.push(n, n + 1, n + 2, n, n + 2, n + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// ---------------------------------------------------------------- nestlings: grey down, blue pins on the wing
export function chickDown(rng) {
  const F = new Feathers(), H = new Feathers(), up = V(0, 1, 0), c = new THREE.Color();
  const ball = (to, n, c0, r, L, W, sweep, shade) => { for (let i = 0; i < n; i++) {
    const y = 1 - 2 * (i + 0.5) / n, a = i * 2.39996 + rng() * 0.3, k = Math.sqrt(1 - y * y), n0 = V(Math.cos(a) * k, y, Math.sin(a) * k), p0 = V(c0.x + n0.x * r.x, c0.y + n0.y * r.y, c0.z + n0.z * r.z), dir = sweep.clone().addScaledVector(n0, 0.55).add(V((rng() - 0.5) * 0.7, (rng() - 0.5) * 0.7, (rng() - 0.5) * 0.7)); dir.addScaledVector(n0, -dir.dot(n0) + 0.45).normalize();
    const sd = new THREE.Vector3().crossVectors(dir, n0).normalize(), l = L * (0.7 + rng() * 0.6), rnd = rng(), tip = shade(n0, rnd);
    to.add((s, q) => ({ p: p0.clone().addScaledVector(dir, l * s).addScaledVector(sd, q * W * 0.5).addScaledVector(n0, -l * 0.3 * s * s), n: n0.clone().lerp(up, 0.15).normalize() }), (s) => c.copy(tip).multiplyScalar(0.35 + 0.65 * smoothstep(0, 0.8, s)), 3, rnd);
  } };
  const grey = (n0, r) => col(0x6f6a66).lerp(col(0xb8b0a4), r * 0.7);
  ball(F, 2100, V(0, 0, 0), V(0.080, 0.096, 0.084), 0.030, 0.0065, V(0, -1, -0.3), (n0, r) => (n0.y > -0.2 && Math.abs(n0.x) > 0.62 && r > 0.3 ? col(0x1f4d5c).lerp(col(0x3a8fa2), r * 0.6) : n0.z > 0.45 && r > 0.35 ? col(0x8a6650).lerp(col(0xb59c88), r * 0.6) : grey(n0, r)));
  ball(F, 620, V(0, 0.095, 0.03), V(0.044, 0.05, 0.044), 0.024, 0.0055, V(0, -1, -0.2), grey);
  ball(H, 900, V(0, 0, 0), V(0.045, 0.041, 0.046), 0.017, 0.0042, V(0, 0.15, -1), (n0, r) => (n0.y > 0.3 ? col(0x24505c).lerp(col(0x4aa6b6), r * r) : grey(n0, r)));
  return { body: F.build(), head: H.build(), map: contourFeather() };
}
