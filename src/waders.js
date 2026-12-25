// The tall birds of the shallows: grey heron, great egret, woolly-necked stork and, once in a while,
// a crane that has lost its way. Each is a lofted body tiled with feathers, a neck that bends along a
// curve, jointed legs and wings of separate flight feathers. They fish, and they steal.
// Model space: bill points +z, y is up, the origin is where the legs meet the body.
import * as THREE from 'three';
import { TAU, clamp, lerp, smoothstep, approach, rand, sign, mulberry32 } from './util.js';
import { surface, contourFeather, flightFeather, U } from './materials.js';
import { Feathers } from './plumage.js';
import { terrainH, merge } from './world.js';
import { channelCenter, channelHalf } from './river.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), col = (h) => new THREE.Color(h);
const SPECIES = {
  heron: {
    name: 'Grey heron', legs: 0.50, legCol: 0x7d6f45, bill: 0.135, billCol: [0xc58a2c, 0xb8a04a], girth: 1, neckLen: 1, stretched: false, span: 1,
    body: (up, z, r) => (up < 1.15 ? col(0x6f7b86).lerp(col(0x93a0aa), r) : up < 1.5 ? col(0x9aa3a8).lerp(col(0xc4c9c8), r) : col(0xd9dad4)), shoulder: 0x14171b,
    neck: (up, t, r) => (up > 2.35 && r < 0.55 && t < 0.8 ? col(0x23262a) : col(0xb9b8b2).lerp(col(0xe2e0d8), clamp(up / 3 + r * 0.3, 0, 1))),
    head: 0xf0eee8, crest: 0x0f1114, wing: [0x8a96a1, 0x1d2127, 0x79858f], plume: 0xc9cfd1, tail: 0x7b8791 },
  egret: {
    name: 'Great egret', legs: 0.54, legCol: 0x15140f, bill: 0.115, billCol: [0xe0a020, 0xe8b83a], girth: 0.84, neckLen: 1.08, stretched: false, span: 0.96,
    body: (up, z, r) => col(0xeef0ec).lerp(col(0xffffff), r), shoulder: 0xf6f7f4, neck: (up, t, r) => col(0xe9ebe6).lerp(col(0xffffff), r), head: 0xfafaf7, crest: null, wing: [0xffffff, 0xf4f5f2, 0xfafbf9], plume: 0xffffff, tail: 0xf8f9f6 },
  stork: {
    name: 'Woolly-necked stork', legs: 0.46, legCol: 0x8c3a28, bill: 0.165, billCol: [0x1c1716, 0x7a2f22], girth: 1.16, neckLen: 0.86, stretched: true, span: 1.02,
    body: (up, z, r) => (up > 2.1 && z < -0.05 ? col(0xf1f0ea) : col(0x0b0d14).lerp(r > 0.6 ? col(0x1a2f4a) : col(0x2b1630), r * 0.8)), shoulder: 0x10231f,
    neck: (up, t, r) => col(0xe9e6dc).lerp(col(0xffffff), r), head: 0xe9e6dc, cap: 0x0d0e12, crest: null, wool: true, wing: [0x101826, 0x0a0b10, 0x16203a], plume: 0x14182a, tail: 0xf0efe8 },
  crane: {
    name: 'Demoiselle crane', legs: 0.50, legCol: 0x16150f, bill: 0.065, billCol: [0x8a8a5a, 0xc87a4a], girth: 1.02, neckLen: 0.92, stretched: true, span: 1.02,
    body: (up, z, r) => col(0x8b97a3).lerp(col(0xb4bec8), r), shoulder: 0x8f9ba7, neck: (up, t, r) => (up > 1.35 ? col(0x111318) : col(0x9aa5b0).lerp(col(0xb9c2ca), r)), head: 0x15171c, cap: 0xaab4bd, crest: 0xf6f6f2, wing: [0x98a4b0, 0x2a2e35, 0x8a96a2], plume: 0x6f7b88, tail: 0x59636e },
  cormorant: { // it lives in cormorant.js: it swims and dives, and only borrows its body here
    name: 'Little cormorant', legs: 0.10, legCol: 0x16140f, bill: 0.062, billCol: [0x4a4236, 0x2a251f], hook: 0.007, girth: 0.92, neckLen: 1, stretched: true, span: 0.8, tailLong: 0.25, eye: 0x1f6a58,
    body: (up, z, r) => col(0x1b2122).lerp(col(0x2c4a43), r * 0.8), shoulder: 0x3a423e, neck: (up, t, r) => col(0x1d2324).lerp(col(0x33443f), r), head: 0x242b2a, crest: null, wing: [0x454d49, 0x1c2021, 0x343c3b], plume: 0x26302e, tail: 0x1b1f20 },
};

// ---------------------------------------------------------------- a smooth body from cross-sections
class Loft {
  constructor(rows) { this.rows = rows; this.z0 = rows[0][0]; this.z1 = rows[rows.length - 1][0]; }
  at(z) { const R = this.rows; let k = 0; while (k < R.length - 2 && R[k + 1][0] < z) k++; const a = R[k], b = R[k + 1], t = smoothstep(0, 1, clamp((z - a[0]) / (b[0] - a[0]), 0, 1)); return [1, 2, 3].map((q) => lerp(a[q], b[q], t)); }
  skin(an, z, lift = 0) {
    const zc = clamp(z, this.z0, this.z1), [w, h, y] = this.at(zc), [w2, h2, y2] = this.at(Math.min(zc + 0.01, this.z1)), s = Math.sin(an), c = Math.cos(an), n = V(s / Math.max(w, 0.01), c / Math.max(h, 0.01), 0).normalize();
    n.z = -clamp(((w2 - w) * Math.abs(s) + (h2 - h) * Math.abs(c) + (y2 - y) * c) / 0.01, -1.5, 1.5); n.normalize(); return { p: V(s * w, y + c * h, z).addScaledVector(n, lift), n };
  }
  on(an, z, L, W, lift, turn = 0, rise = 0.008) { return (s, q) => { const zz = z - L * s * Math.cos(turn), [w, h] = this.at(clamp(zz, this.z0, this.z1)); return this.skin(an + (L * s * Math.sin(turn) + q * W * 0.5) / Math.max((w + h) / 2, 0.04), zz, lift + rise * s + (1 - q * q) * W * 0.09); }; }
  hull(shade) {
    const pos = [], nor = [], cl = [], idx = [], R = 26, S = 20; for (let i = 0; i <= R; i++) for (let j = 0; j <= S; j++) { const { p, n } = this.skin(j / S * TAU - Math.PI, lerp(this.z0, this.z1, i / R), -0.002), c = shade(Math.abs(j / S * TAU - Math.PI), p.z, 0.4).multiplyScalar(0.5); pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); cl.push(c.r, c.g, c.b); if (i < R && j < S) { const q = i * (S + 1) + j; idx.push(q, q + 1, q + S + 1, q + 1, q + S + 2, q + S + 1); } }
    return geom({ position: pos, normal: nor, color: cl }, idx);
  }
}
function geom(a, idx) { const g = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(a)) g.setAttribute(k, new THREE.Float32BufferAttribute(v, v.size || 3)); g.setIndex(idx); if (!a.normal) g.computeVertexNormals(); return g; }
const fade = (c, dark = 0.55) => { const o = new THREE.Color(); return (s) => o.copy(c).multiplyScalar(lerp(dark, 1, smoothstep(0, 0.6, s))); };
const flat = (x, z, dir, L, W, y) => (s, q) => { const a = dir - 0.12 * s * s, dx = Math.cos(a), dz = Math.sin(a); return { p: V(x + dx * L * s + dz * q * W * 0.5, y - 0.05 * L * s * s + (q < 0 ? 0.0025 : 0), z + dz * L * s - dx * q * W * 0.5), n: V(q * 0.2, 1, 0.1).normalize() }; };

// neck shapes, as points from the breast to the head, and how far the head tips down
const POSE = {
  up: { p: [[0.02, 0.17], [0.13, 0.27], [0.31, 0.21], [0.50, 0.20], [0.62, 0.25]], head: 0.05 },
  rest: { p: [[0.02, 0.17], [0.07, 0.29], [0.20, 0.23], [0.25, 0.14], [0.31, 0.22]], head: 0.12 },
  look: { p: [[0.02, 0.17], [0.09, 0.31], [0.24, 0.36], [0.34, 0.42], [0.35, 0.52]], head: 0.75 },
  strike: { p: [[0.01, 0.17], [0.03, 0.33], [-0.12, 0.47], [-0.32, 0.55], [-0.47, 0.60]], head: 1.45 },
  tucked: { p: [[0.01, 0.17], [0.00, 0.31], [0.10, 0.34], [0.13, 0.22], [0.12, 0.31]], head: 0.02 },
  reach: { p: [[0.02, 0.17], [0.05, 0.31], [0.07, 0.44], [0.07, 0.57], [0.07, 0.69]], head: 0.0 },
  upright: { p: [[0.02, 0.17], [0.055, 0.24], [0.11, 0.305], [0.175, 0.335], [0.205, 0.395]], head: 0.85 }, // the cormorant: on its stake, on the water, and drawn out to fly or dive
  afloat: { p: [[0.02, 0.17], [0.06, 0.245], [0.14, 0.25], [0.215, 0.24], [0.25, 0.28]], head: -0.12 },
  dart: { p: [[0.02, 0.17], [0.03, 0.25], [0.04, 0.32], [0.045, 0.39], [0.05, 0.45]], head: 0.0 },
};
const CACHE = {};
function build(kind) {
  if (CACHE[kind]) return CACHE[kind]; const S = SPECIES[kind], rng = mulberry32(kind.length * 97 + 5), k = S.girth, soft = CACHE.soft || (CACHE.soft = contourFeather()), stiff = CACHE.stiff || (CACHE.stiff = flightFeather());
  const cloth = (map, extra = {}) => surface({ mode: 'feather', map, vertexColors: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.75, detail: 0.08, bump: 0, envMapIntensity: 0.7, ...extra }), L = new Loft([[-0.30, 0.012, 0.012, -0.045], [-0.22, 0.050 * k, 0.045 * k, -0.02], [-0.10, 0.086 * k, 0.088 * k, 0.005], [0.03, 0.094 * k, 0.108 * k, 0.018], [0.12, 0.078 * k, 0.100 * k, 0.026], [0.19, 0.046 * k, 0.062 * k, 0.024], [0.225, 0.016, 0.022, 0.022]]);
  const F = new Feathers(); let row = 0;
  for (let z = -0.29; z < 0.22; z += 0.019, row++) { const [w, h] = L.at(z), n = Math.max(6, Math.round(TAU * (w + h) / 2 / 0.021)); for (let i = 0; i < n; i++) { const an = ((i + (row % 2) * 0.5 + (rng() - 0.5) * 0.35) / n) * TAU - Math.PI, r = rng(), up = Math.abs(an), Lf = 0.055 * (0.85 + r * 0.4); F.add(L.on(an, z + Lf * 0.6, Lf, 0.034, 0.001 + r * 0.0015, (rng() - 0.5) * 0.35, 0.006), fade(S.body(up, z, r)), 3, r); } }
  for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { const u = i / 15; F.add(L.on(s * lerp(1.0, 1.9, u), 0.17 - u * 0.03, 0.10, 0.022, 0.006, 0, 0.004), fade(col(S.shoulder)), 3, rng()); } // dark shoulder
  for (let i = 0; i < 26; i++) { const an = Math.PI + (rng() - 0.5) * 1.1, r = rng(); F.add((s, q) => { const b = L.skin(an, 0.17 + (i % 5) * 0.008, 0.004); return { p: b.p.addScaledVector(V(0, -0.75, -0.62), s * (0.055 + r * 0.05)).add(V(q * 0.005, 0, 0)), n: V(q * 0.3, 0.1, 1).normalize() }; }, fade(col(S.plume), 0.7), 3, r); } // breast plumes
  for (let i = 0; i < 12; i++) { const q0 = (i - 5.5) / 5.5; F.add((s, q) => ({ p: V(q0 * 0.03 * (1 + s) + q * 0.016, -0.036 - s * 0.05 - Math.abs(q0) * 0.008 + (1 - q * q) * 0.003, -0.24 - s * (S.tailLong || 0.16)), n: V(q * 0.2, 1, -0.2).normalize() }), fade(col(S.tail)), 3, rng()); }
  // the folded wing: long feathers down each flank
  const K = new Feathers(), [cov, prim, sec] = S.wing.map(col);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) K.add(L.on(s * (1.25 - i * 0.04), -0.03 - i * 0.006, 0.30 - i * 0.012, 0.045, 0.014 + i * 0.001, -s * 0.10, 0.004), fade(prim), 6, rng());
    for (let i = 0; i < 11; i++) K.add(L.on(s * (1.55 - i * 0.11), 0.05 - i * 0.007, 0.23, 0.045, 0.020 + i * 0.0008, -s * 0.06, 0.003), fade(sec.clone().multiplyScalar(0.85 + rng() * 0.3)), 5, rng());
    for (const [z, Lf, n] of [[0.075, 0.10, 11], [0.105, 0.075, 12], [0.13, 0.055, 12], [0.15, 0.04, 11]]) for (let i = 0; i < n; i++) { const an = lerp(0.42, 1.75, (i + rng() * 0.5) / n); K.add(L.on(s * an, z - Math.abs(an - 1.1) * 0.03, Lf, Lf * 0.5, 0.026, -s * 0.05, 0.004), fade(cov.clone().multiplyScalar(0.8 + rng() * 0.35)), 3, rng()); }
  }
  // open wing in two pieces, so the wrist can bend
  const A = new Feathers(), H = new Feathers(), arm = 0.40 * S.span, hand = 0.16;
  for (let i = 0; i < 15; i++) { const u = i / 14; A.add(flat(lerp(arm, 0.02, u), 0.01, lerp(-1.42, -1.62, u), 0.25, 0.05, -0.003 - i * 0.0006), fade(kind === 'heron' ? col(0x3a4149) : prim.clone().lerp(sec, 0.4)), 5, rng()); }
  for (const [z, Lf, n, y] of [[0.012, 0.13, 18, 0.004], [0.03, 0.09, 20, 0.008], [0.048, 0.06, 22, 0.011], [0.060, 0.035, 24, 0.012]]) for (let i = 0; i < n; i++) A.add(flat(arm * (i + rng() * 0.4) / n, z, -1.55, Lf, Lf * 0.42, y), fade(cov.clone().multiplyScalar(0.82 + rng() * 0.3)), 3, rng());
  for (let i = 0; i < 10; i++) { const u = i / 9; H.add(flat(lerp(hand, 0.02, u), lerp(0.018, 0.0, u), lerp(-0.22, -1.32, Math.pow(u, 0.85)), lerp(0.36, 0.28, u) * S.span, 0.042, -0.001 - i * 0.0008), fade(prim), 6, rng()); }
  for (const [z, Lf, n, y] of [[0.014, 0.10, 9, 0.004], [0.03, 0.06, 10, 0.007]]) for (let i = 0; i < n; i++) H.add(flat(hand * (i + rng() * 0.4) / n, z, lerp(-1.4, -0.9, i / n), Lf, Lf * 0.42, y), fade((kind === 'heron' ? prim.clone().lerp(cov, 0.4) : cov.clone()).multiplyScalar(0.85 + rng() * 0.3)), 3, rng());
  // neck: a list of (t along, angle around, lift) turned into points every frame
  const N = { t: [], an: [], lift: [], col: [], uv: [], idx: [], plume: [] }, ring = 22, sides = 12;
  const put = (t, an, lift, c, u, v) => { N.t.push(t); N.an.push(an); N.lift.push(lift); N.col.push(c.r, c.g, c.b); N.uv.push(u, v); N.plume.push(0, 0); return N.t.length - 1; };
  for (let i = 0; i <= ring; i++) for (let j = 0; j <= sides; j++) { const an = j / sides * TAU - Math.PI, b = put(i / ring, an, -0.001, S.neck(Math.abs(an), i / ring, 0.5).multiplyScalar(0.7), 0.5, 0.35); if (i < ring && j < sides) N.idx.push(b, b + 1, b + sides + 1, b + 1, b + sides + 2, b + sides + 1); }
  for (let r = 0; r < 56; r++) for (let i = 0; i < 13; i++) { const t = r / 56, an = ((i + (r % 2) * 0.5 + (rng() - 0.5) * 0.7) / 13) * TAU - Math.PI, rn = rng(), c = S.neck(Math.abs(an), t, rn), len = 0.075, base = N.t.length; for (let s = 0; s <= 2; s++) for (let q = -1; q <= 1; q++) put(Math.max(t + 0.03 - len * s / 2, 0), an + q * 0.27, 0.001 + s * (S.wool ? 0.006 : 0.0022) + (1 - q * q) * 0.002, c.clone().multiplyScalar(0.88 + 0.06 * s), (q + 1) / 2, s / 2); for (let s = 0; s < 2; s++) for (let q = 0; q < 2; q++) { const b = base + s * 3 + q; N.idx.push(b, b + 1, b + 3, b + 1, b + 4, b + 3); } }
  // head
  const hp = [], put2 = (g, c) => hp.push({ geo: g, color: col(c) }), sk = new THREE.SphereGeometry(0.030, 20, 14); sk.scale(0.82, 0.86, 1.45); sk.translate(0, 0.004, 0.026); put2(sk, S.head);
  if (S.cap) { const c = new THREE.SphereGeometry(0.0305, 18, 9, 0, TAU, 0, 1.2); c.scale(0.84, 0.90, 1.46); c.translate(0, 0.005, 0.026); put2(c, S.cap); }
  const bill = (up) => { const pos = [], cl = [], idx = [], R = 10, Q = 8, a = col(S.billCol[0]), b = col(S.billCol[1]), c = new THREE.Color(); for (let i = 0; i <= R; i++) for (let j = 0; j <= Q; j++) { const u = i / R, an = j / Q * TAU, w = 0.0125 * Math.pow(1 - u, 0.8) + 0.0008, y = Math.sin(an); pos.push(Math.cos(an) * w * 0.8, (y * up < 0 ? 0 : y * w * 1.05) + up * 0.0006 - u * 0.004 - (S.hook || 0) * smoothstep(0.78, 1, u), 0.058 + S.bill * u); c.copy(a).lerp(b, u); cl.push(c.r, c.g, c.b); if (i < R && j < Q) { const q = i * (Q + 1) + j; idx.push(q, q + Q + 1, q + 1, q + 1, q + Q + 1, q + Q + 2); } } return geom({ position: pos, color: cl }, idx); };
  const headG = merge(hp), billU = bill(1), billL = bill(-1), HF = new Feathers();
  for (let i = 0; i < 150; i++) { const y = 1 - 2 * (i + 0.5) / 150, a = i * 2.39996, q0 = Math.sqrt(1 - y * y), n = V(Math.cos(a) * q0, y, Math.sin(a) * q0), p = V(n.x * 0.0246, n.y * 0.0258 + 0.004, n.z * 0.0435 + 0.026), d = V(0, 0.1, -1).addScaledVector(n, n.z).normalize(), sd = V(0, 0, 0).crossVectors(d, n).normalize(), c = col(S.cap && y > 0.32 ? S.cap : S.head).multiplyScalar(0.85 + rng() * 0.25); if (n.z > 0.72) continue; HF.add((s, q) => ({ p: p.clone().addScaledVector(d, s * 0.020).addScaledVector(sd, q * 0.005).addScaledVector(n, 0.001 + s * 0.0015), n }), fade(c, 0.75), 2, rng()); }
  if (S.crest) for (let i = 0; i < 9; i++) { const sx = (i % 2 ? 1 : -1) * (kind === 'crane' ? 0.022 : 0.014), l = kind === 'crane' ? 0.10 : 0.085 + rng() * 0.07; HF.add((s, q) => ({ p: V(sx + q * 0.0045 * (1 - s * 0.6), 0.018 - s * s * 0.045 + (kind === 'crane' ? -0.012 : 0) + i * 0.0006, 0.012 - s * l), n: V(sx * 20, 0.9, 0).normalize() }), fade(col(S.crest), 0.9), 4, rng()); }
  // legs: thigh to ankle, ankle to foot
  const legU = new THREE.CylinderGeometry(0.0095, 0.0075, S.legs * 0.42, 8), legL = [], tone = col(S.legCol); legU.translate(0, -S.legs * 0.21, 0); { const g = new THREE.CylinderGeometry(0.0078, 0.0068, S.legs * 0.58, 8); g.translate(0, -S.legs * 0.29, 0); legL.push({ geo: g, color: tone }); const kn = new THREE.SphereGeometry(0.012, 10, 8); legL.push({ geo: kn, color: tone }); for (const [a, l] of [[0, 0.085], [0.55, 0.075], [-0.55, 0.075], [Math.PI, 0.05]]) { const t = new THREE.ConeGeometry(0.0062, l, 6); t.rotateX(Math.PI / 2); t.translate(0, 0, l / 2); t.rotateY(a); t.translate(0, -S.legs * 0.58, 0); legL.push({ geo: t, color: tone }); } }
  return (CACHE[kind] = { S, hull: L.hull(S.body), coat: F.build(), closed: K.build(), arm: A.build(), hand: H.build(), armLen: arm, neck: N, head: headG, face: HF.build(), billU, billL, legU: merge([{ geo: legU, color: tone }]), legL: merge(legL),
    soft: cloth(soft), stiff: cloth(stiff), skin: surface({ vertexColors: true, roughness: 0.8, detail: 0.1, bump: 0, side: THREE.DoubleSide }), horn: surface({ vertexColors: true, roughness: 0.4, detail: 0.18, scale: 40, bump: 0.0008, side: THREE.DoubleSide }), eye: surface({ color: S.eye ? S.eye : kind === 'stork' ? 0x6a1c10 : kind === 'crane' ? 0xc82a18 : 0xf0c21c, roughness: 0.1, detail: 0, bump: 0 }), dark: surface({ color: 0x050505, roughness: 0.05, detail: 0, bump: 0, envMapIntensity: 2 }) });
}

// the visible bird: pose({ neck, legs, wings }) moves it
export class WaderModel {
  constructor(kind) {
    const B = this.B = build(kind), g = this.group = new THREE.Group(), add = (geo, mat, to = g) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
    add(B.hull, B.skin); add(B.coat, B.soft); this.closed = add(B.closed, B.stiff);
    const N = B.neck, ng = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', new Float32Array(N.t.length * 3), 3], ['normal', new Float32Array(N.t.length * 3), 3], ['color', N.col, 3], ['uv', N.uv, 2], ['plume', N.plume, 2]]) ng.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n)); ng.setIndex(N.idx); this.neck = add(ng, B.soft); this.neck.frustumCulled = false;
    this.head = new THREE.Group(); g.add(this.head); add(B.head, B.skin, this.head); add(B.face, B.soft, this.head); add(B.billU, B.horn, this.head); this.jaw = add(B.billL, B.horn, this.head);
    for (const s of [-1, 1]) { const e = add(new THREE.SphereGeometry(0.0068, 12, 10), B.eye, this.head), p = add(new THREE.SphereGeometry(0.0042, 10, 8), B.dark, this.head); e.position.set(s * 0.0205, 0.009, 0.043); p.position.set(s * 0.0245, 0.0095, 0.0445); }
    this.legs = [-1, 1].map((s) => { const a = new THREE.Group(), b = new THREE.Group(); a.position.set(s * 0.032, -0.05, -0.03); add(B.legU, B.horn, a); b.position.y = -B.S.legs * 0.42; add(B.legL, B.horn, b); a.add(b); g.add(a); return { a, b }; });
    this.wings = [-1, 1].map((s) => { const a = new THREE.Group(), b = new THREE.Group(); a.scale.x = s; a.position.set(s * 0.055, 0.075, 0.075); add(B.arm, B.stiff, a); b.position.x = B.armLen; add(B.hand, B.stiff, b); a.add(b); g.add(a); return { a, b, s }; });
    this.pts = POSE.rest.p.map((p) => [...p]); this.tip = 0.1; this.setNeck();
  }
  // slide the neck toward a named shape
  neckTo(name, rate, dt) { const P = POSE[name], k = 1 - Math.exp(-rate * dt), L = this.B.S.neckLen; P.p.forEach((q, i) => { const a = (q[0] * (i > 1 ? L : 1) - this.pts[i][0]) * k, b = (q[1] - this.pts[i][1]) * k; this.pts[i][0] += a; this.pts[i][1] += b; this.moved = (this.moved || 0) + Math.abs(a) + Math.abs(b); }); this.tip += (P.head - this.tip) * k; }
  setNeck() {
    const P = this.pts, n = 24, C = this.curve || (this.curve = Array.from({ length: n + 1 }, () => [0, 0, 0, 0])), N = this.B.neck, S = this.B.S, pos = this.neck.geometry.attributes.position.array, nor = this.neck.geometry.attributes.normal.array;
    const at = (f, c) => { const i = Math.min(Math.floor(f), 3), t = f - i, a = P[Math.max(i - 1, 0)][c], b = P[i][c], d = P[i + 1][c], e = P[Math.min(i + 2, 4)][c]; return b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a))); };
    for (let i = 0; i <= n; i++) { const f = i / n * 4, y = at(f, 0), z = at(f, 1), y2 = at(Math.min(f + 0.05, 4), 0) - at(Math.max(f - 0.05, 0), 0), z2 = at(Math.min(f + 0.05, 4), 1) - at(Math.max(f - 0.05, 0), 1), l = Math.hypot(y2, z2) || 1; C[i][0] = y; C[i][1] = z; C[i][2] = y2 / l; C[i][3] = z2 / l; }
    for (let i = 0; i < N.t.length; i++) {
      const f = clamp(N.t[i], 0, 1) * n, k = Math.min(Math.floor(f), n - 1), u = f - k, a = C[k], b = C[k + 1], y = lerp(a[0], b[0], u), z = lerp(a[1], b[1], u), ty = lerp(a[2], b[2], u), tz = lerp(a[3], b[3], u), r = lerp(0.056 * S.girth, S.wool ? 0.027 : 0.0205, Math.pow(N.t[i], 0.55)) + N.lift[i], s = Math.sin(N.an[i]), c = Math.cos(N.an[i]);
      pos[i * 3] = s * r; pos[i * 3 + 1] = y + tz * c * r; pos[i * 3 + 2] = z - ty * c * r; nor[i * 3] = s; nor[i * 3 + 1] = tz * c; nor[i * 3 + 2] = -ty * c; // the back of the neck is 0
    }
    this.neck.geometry.attributes.position.needsUpdate = this.neck.geometry.attributes.normal.needsUpdate = true; this.head.position.set(0, C[n][0], C[n][1]); this.head.rotation.x = this.tip;
  }
  wingsAt(open, beat, bend) { this.closed.visible = open < 0.5; for (const w of this.wings) { w.a.visible = open > 0.02; w.a.rotation.set(0, w.s * (1 - open) * 1.2, w.s * beat, 'ZYX'); w.b.rotation.set(0, (1 - open) * 1.4, bend); w.a.scale.set(w.s * lerp(0.4, 1, open), 1, lerp(0.6, 1, open)); } }
}

// ---------------------------------------------------------------- how they live
const STATES = ['stand', 'stalk', 'watch', 'strike', 'fly'], NECKS = Object.keys(POSE);
export class Wader {
  constructor(scene, kind, z, side, { size = 1.35, visitor = false } = {}) {
    this.kind = kind; this.name = SPECIES[kind].name; this.model = new WaderModel(kind); this.group = this.model.group; this.group.scale.setScalar(size); this.size = size; scene.add(this.group); this.visitor = visitor;
    this.home = { z, side }; this.pos = V(0, 0, 0); this.vel = V(0, 0, 0); this.yaw = rand(TAU); this.aim = this.yaw; this.t = rand(20); this.timer = rand(2, 6); this.state = 'stand'; this.neck = 'rest'; this.stepT = 0; this.open = 0; this.beat = 0; this.greed = 0; this.fish = null; this.settle();
  }
  get leg() { return (SPECIES[this.kind].legs + 0.05) * this.size; }
  spot(z, side) { // knee-deep water nearest to the bank
    const c = channelCenter(z), h = channelHalf(z), L = U.uLevel.value; for (let d = -14; d < 8; d += 0.35) { const x = c + side * (h + d), y = terrainH(x, z) - L; if (y > -0.34 * this.size) return { x, z }; } return { x: c + side * (h + 3), z };
  }
  settle() { const s = this.spot(this.home.z, this.home.side); this.pos.set(s.x, Math.max(terrainH(s.x, s.z), U.uLevel.value - 0.4) + this.leg, s.z); this.state = 'stand'; this.open = 0; this.aim = this.yaw = Math.atan2(-this.home.side, rand(-0.8, 0.8)); }
  leave(from, game) { this.state = 'fly'; this.timer = 0; const d = sign(this.pos.z - from.z); this.vel.set(-this.home.side * 1.6, 2.6, d * 3); const tries = [0, 1, 2, 3].map(() => clamp(this.pos.z + (Math.random() < 0.75 ? d : -d) * rand(70, 170), this.home.z > 700 ? 740 : -640, this.home.z > 700 ? 2050 : 640)), good = (z) => (game ? game.litter.clean(z) : 0) + rand(0.15); /* they go where the river is alive */ this.home = { z: tries.reduce((a, b) => (good(b) > good(a) ? b : a)), side: Math.random() < 0.5 ? -1 : 1 }; if (game) { game.water.splash(this.pos.x, this.pos.z, 0.4); game.particles.spray(this.pos.x, U.uLevel.value, this.pos.z, 2.2, 10); game.fx.heron(); } }
  tell(r) { return [r(this.pos.x), r(this.pos.y), r(this.pos.z), r(this.aim), STATES.indexOf(this.state), NECKS.indexOf(this.neck), r(this.vel.y)]; }
  hear(h) { this.to = h; }
  update(dt, birds, game) {
    const guest = game.net && game.net.guest && this.to; if (guest) this.obey(dt, birds, game); else this.live(dt, birds, game); if (this.group.visible) this.show(dt, birds, game);
  }
  obey(dt, birds) { // on a friend's screen: do what the host says
    const h = this.to, p = this.pos, me = birds[0], k = Math.hypot(h[0] - p.x, h[2] - p.z) > 12 ? 1 : 1 - Math.exp(-5 * dt); this.t += dt; this.group.visible = Math.abs(p.z - me.pos.z) < 220; p.set(p.x + (h[0] - p.x) * k, p.y + (h[1] - p.y) * k, p.z + (h[2] - p.z) * k); this.aim = h[3]; this.state = STATES[h[4]] || 'stand'; this.neck = NECKS[h[5]] || 'rest'; this.vel.y = h[6]; this.walking = this.state === 'stalk' ? 0.32 : 0;
  }
  live(dt, birds, game) {
    this.t += dt; this.timer -= dt; this.greed -= dt; const p = this.pos, me = birds[0], far = birds.every((b) => Math.abs(p.z - b.pos.z) > 220); this.group.visible = Math.abs(p.z - me.pos.z) < 220; if (far && this.state !== 'fly') return;
    const near = birds.reduce((a, b) => (b.pos.distanceToSquared(p) < a.pos.distanceToSquared(p) ? b : a), me), d = near.pos.distanceTo(p); let walk = 0;
    if (this.state === 'fly') {
      const s = this.spot(this.home.z, this.home.side), dx = s.x - p.x, dz = s.z - p.z, D = Math.hypot(dx, dz), y = Math.max(terrainH(s.x, s.z), U.uLevel.value - 0.4) + this.leg, high = Math.min(3.2 + D * 0.05, 9) + U.uLevel.value;
      const mid = channelCenter(p.z + sign(dz) * 12), gx = Math.abs(dz) > 26 ? mid + this.home.side * channelHalf(p.z) * 0.3 - p.x : dx, sp = D > 14 ? 7.5 : 2.2 + D * 0.38, l = Math.hypot(gx, dz) || 1;
      this.vel.x = approach(this.vel.x, gx / l * sp, 1.6, dt); this.vel.z = approach(this.vel.z, dz / l * sp, 1.6, dt); this.vel.y = approach(this.vel.y, clamp((D > 14 ? high : lerp(y, high, D / 14)) - p.y, -2.4, 2.6), 2.2, dt); p.addScaledVector(this.vel, dt);
      this.aim = Math.atan2(this.vel.x, this.vel.z); this.neck = SPECIES[this.kind].stretched ? 'reach' : 'tucked'; if (D < 0.5 && p.y < y + 0.25) { this.state = 'stand'; this.timer = rand(2, 5); p.set(s.x, y, s.z); game.water.splash(p.x, p.z, 0.25); }
    } else {
      const deep = U.uLevel.value - terrainH(p.x, p.z); p.y = approach(p.y, Math.max(terrainH(p.x, p.z), U.uLevel.value - 0.62 * this.size) + this.leg, 5, dt);
      if (deep > 0.55 * this.size && this.state !== 'strike') this.leave({ z: p.z - this.home.side }, null);
      // a kingfisher carrying a fish past a hungry wader is an invitation
      if (near.carrying && !near.carrying.litter && d < 1.5 * this.size && this.greed <= 0 && near.speed > 0.5 && !near.perched) { this.state = 'strike'; this.timer = 0.55; this.victim = near; this.aim = Math.atan2(near.pos.x - p.x, near.pos.z - p.z); this.greed = 25; }
      else if (this.state !== 'strike' && ((d < 4.2 * this.size && near.speed > 5) || (d < 2 * this.size && !near.perched) || d < 1.1)) { this.leave(near.pos, game); if (near === me) game.seen(this.kind); }
      else if (this.state === 'stand') { this.neck = this.timer > 3 ? 'rest' : 'up'; if (this.timer <= 0) { this.state = Math.random() < 0.6 ? 'stalk' : 'watch'; this.timer = rand(3, 7); this.aim = Math.atan2(-this.home.side * 0.25, Math.random() < 0.5 ? 1 : -1); } }
      else if (this.state === 'stalk') { walk = 0.32; this.neck = 'look'; const nx = p.x + Math.sin(this.yaw) * walk * dt, nz = p.z + Math.cos(this.yaw) * walk * dt, w = U.uLevel.value - terrainH(nx, nz); if (w < 0.4 * this.size && w > -0.5) { p.x = nx; p.z = nz; } else this.aim += dt * 1.2; if (this.timer <= 0) { this.state = 'watch'; this.timer = rand(1.5, 4); } }
      else if (this.state === 'watch') { this.neck = 'look'; if (this.timer <= 0) { this.state = 'strike'; this.timer = 0.6; this.victim = null; } }
      else if (this.state === 'strike') {
        this.neck = this.timer > 0.2 ? 'strike' : 'up';
        if (this.timer < 0.3 && !this.hit) { this.hit = true; const fx = p.x + Math.sin(this.yaw) * 0.6 * this.size, fz = p.z + Math.cos(this.yaw) * 0.6 * this.size;
          if (this.victim) { if (this.victim.carrying && this.victim.pos.distanceTo(p) < 2.2 * this.size) game.robbed(this, this.victim); } else { game.water.splash(fx, fz, 0.35); game.particles.spray(fx, U.uLevel.value, fz, 1.8, 7); } }
        if (this.timer <= 0) { this.state = 'stand'; this.timer = rand(4, 9); this.hit = false; }
      }
    }
    this.walking = walk;
  }
  show(dt, birds, game) {
    const p = this.pos, M = this.model, walk = this.walking || 0, d = birds[0].pos.distanceTo(p); if (d < 16) game.seen(this.kind);
    const fly = this.state === 'fly'; let da = this.aim - this.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); this.yaw += da * (1 - Math.exp(-(fly ? 3 : this.state === 'strike' ? 14 : 1.6) * dt)); this.open = approach(this.open, fly ? 1 : 0, 5, dt); this.beat += dt * (fly ? (this.vel.y > 0.4 ? 7.5 : 5) : 0);
    M.wingsAt(this.open, (Math.sin(this.beat) * 0.52 + 0.10) * this.open, (Math.sin(this.beat - 0.9) * 0.42 - 0.08) * this.open); M.neckTo(this.neck, this.state === 'strike' ? 16 : 2.6, dt); if (d < 60 && M.moved > 0.0012 && (d < 12 || (this.odd = !this.odd))) { M.moved = 0; M.setNeck(); } // a bird that stands still costs nothing
    const tilt = fly ? -0.05 : this.neck === 'look' || this.state === 'strike' ? -0.10 : -0.42; this.tilt = approach(this.tilt || -0.4, tilt, 3, dt); this.group.position.copy(p); this.group.rotation.set(this.tilt, this.yaw, 0, 'YXZ');
    this.stepT += dt * walk * 7; M.legs.forEach((l, i) => { // legs hang straight down whatever the body does
      const s = this.stepT + i * Math.PI, lift = walk ? Math.max(0, Math.sin(s)) : 0; l.hip = approach(l.hip || 0, fly ? 1.42 : (walk ? -Math.cos(s) * 0.28 : 0) - lift * 0.5, 7, dt); l.a.rotation.x = l.hip - (fly ? 0 : this.tilt); l.b.rotation.x = approach(l.b.rotation.x, fly ? 0.10 : lift, 7, dt);
    });
  }
}
