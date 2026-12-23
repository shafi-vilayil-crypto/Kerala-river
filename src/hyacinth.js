// Water hyacinth (kulavazha). Sewage and fertiliser feed it until it covers the river like a lawn. Under
// it there is no light, and the rot uses up the air in the water: the fish there are weak, and a bird
// that dives in has a short, dark, tangled dive. Teams pay for boats that pull it out. See rules.js.
import * as THREE from 'three';
import { TAU, clamp, smoothstep, mulberry32 } from './util.js';
import { channelCenter, channelHalf } from './river.js';
import { surface, U } from './materials.js';
import { terrainH, merge } from './world.js';
import { BLOOM, zoneOf, zoneMid } from './rules.js';

const PER = 1000, HERO = { high: 5.5, medium: 4, low: 2.2 }, NEAR = { high: 17, medium: 12, low: 8 }, FAR = 150, CELL = 1.2, C = (h) => new THREE.Color(h), key = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TINT = [0xffffff, 0xe6f5d0, 0xd2e8b8, 0xf6ffdc, 0xeaf0c0], wide = (v) => Math.pow(Math.sin(Math.PI * Math.pow(v, 0.80)), 0.60) * (1 - 0.10 * v); // how wide a leaf is, from its stalk to its tip

// Everything on the plant is painted once, on one sheet: a leaf with its curved veins, a petal, the petal
// with the violet and yellow eye, stalk, roots, and a whole flower spike for the plants further away.
function paint() {
  const W = 1024, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true }), hv = document.createElement('canvas'); hv.width = W; hv.height = H; const h = hv.getContext('2d', { willReadFrequently: true }), rng = mulberry32(42); h.fillStyle = '#808080'; h.fillRect(0, 0, W, H);
  const leaf = (q) => { q.beginPath(); for (let i = 0; i <= 60; i++) { const v = i / 60; q.lineTo(256 + wide(v) * 244, 6 + v * 500); } for (let i = 60; i >= 0; i--) { const v = i / 60; q.lineTo(256 - wide(v) * 244, 6 + v * 500); } q.closePath(); };
  g.save(); leaf(g); g.clip(); const base = g.createLinearGradient(0, 0, 0, 512); base.addColorStop(0, '#8fb552'); base.addColorStop(0.25, '#5a9234'); base.addColorStop(0.75, '#437c28'); base.addColorStop(1, '#4f8a2e'); g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) { const x = rng() * 512, y = rng() * 512, r = 14 + rng() * 60, d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, rng() < 0.5 ? 'rgba(150,190,80,0.10)' : 'rgba(20,60,14,0.11)'); d.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2); }
  const vein = (q, s, w, col) => { q.strokeStyle = col; q.lineWidth = w; q.beginPath(); for (let i = 0; i <= 50; i++) { const v = i / 50; q.lineTo(256 + s * wide(v) * 244, 6 + v * 500); } q.stroke(); }; for (let i = -23; i <= 23; i++) { const s = i / 24, big = i % 4 === 0; vein(g, s, big ? 2.2 : 1.1, big ? 'rgba(176,212,112,0.42)' : 'rgba(28,66,16,0.22)'); vein(h, s, big ? 4.5 : 2.2, big ? 'rgba(175,175,175,0.75)' : 'rgba(96,96,96,0.6)'); }
  for (let i = 0; i < 900; i++) { const x = rng() * 512, y = rng() * 512; g.fillStyle = `rgba(20,46,10,${0.05 + rng() * 0.08})`; g.fillRect(x, y, 5 + rng() * 13, 0.8); } for (let i = 0; i < 22; i++) { const x = 40 + rng() * 432, y = 60 + rng() * 440, r = 2 + rng() * 7; g.fillStyle = `rgba(${120 + rng() * 50},${84 + rng() * 30},36,0.55)`; g.beginPath(); g.ellipse(x, y, r, r * 0.6, rng() * 3, 0, 7); g.fill(); } g.lineWidth = 7; g.strokeStyle = 'rgba(190,206,120,0.45)'; leaf(g); g.stroke(); g.restore();
  // petals: base at the top of its square, tip at the bottom
  const pw = (v) => Math.pow(Math.sin(Math.PI * Math.min(0.985, 0.04 + v * 0.93)), 0.75) * (0.62 + 0.38 * v), petal = (x0, eye) => {
    const path = (q) => { q.beginPath(); for (let i = 0; i <= 40; i++) { const v = i / 40; q.lineTo(x0 + 128 + pw(v) * 118 + Math.sin(v * 25) * 2.2 * v, 4 + v * 248); } for (let i = 40; i >= 0; i--) { const v = i / 40; q.lineTo(x0 + 128 - pw(v) * 118 - Math.sin(v * 21 + 1) * 2.2 * v, 4 + v * 248); } q.closePath(); };
    g.save(); path(g); g.clip(); const c = g.createLinearGradient(0, 0, 0, 256); c.addColorStop(0, '#9474c8'); c.addColorStop(0.35, '#c3a2e4'); c.addColorStop(0.8, '#dcc4f2'); c.addColorStop(1, '#ead9f8'); g.fillStyle = c; g.fillRect(x0, 0, 256, 256);
    if (eye) { g.save(); g.translate(x0 + 128, 122); g.scale(0.62, 1); let e = g.createRadialGradient(0, 0, 14, 0, 0, 98); e.addColorStop(0, 'rgba(58,42,190,0.98)'); e.addColorStop(0.45, 'rgba(84,58,196,0.88)'); e.addColorStop(0.75, 'rgba(128,88,210,0.45)'); e.addColorStop(1, 'rgba(170,130,225,0)'); g.fillStyle = e; g.fillRect(-140, -125, 280, 250); g.restore(); }
    for (let i = -9; i <= 9; i++) { g.strokeStyle = eye ? 'rgba(74,40,160,0.42)' : 'rgba(120,84,184,0.28)'; g.lineWidth = i === 0 ? 2.6 : 1.3; g.beginPath(); for (let k = 0; k <= 24; k++) { const v = k / 24; g.lineTo(x0 + 128 + i / 9.6 * pw(v) * 118, 4 + v * 248); } g.stroke(); h.strokeStyle = 'rgba(165,165,165,0.6)'; h.lineWidth = 3; h.beginPath(); for (let k = 0; k <= 24; k++) { const v = k / 24; h.lineTo(x0 + 128 + i / 9.6 * pw(v) * 118, 4 + v * 248); } h.stroke(); }
    if (eye) { g.fillStyle = '#f6c51c'; g.beginPath(); g.moveTo(x0 + 128, 84); g.bezierCurveTo(x0 + 152, 118, x0 + 150, 152, x0 + 128, 158); g.bezierCurveTo(x0 + 106, 152, x0 + 104, 118, x0 + 128, 84); g.fill(); g.fillStyle = 'rgba(255,232,120,0.8)'; g.beginPath(); g.ellipse(x0 + 128, 134, 8, 15, 0, 0, 7); g.fill(); } g.restore();
  }; petal(512, false); petal(768, true);
  { const c = g.createLinearGradient(512, 0, 640, 0); c.addColorStop(0, '#6f9a3c'); c.addColorStop(0.5, '#a5c667'); c.addColorStop(1, '#6f9a3c'); g.fillStyle = c; g.fillRect(512, 256, 128, 256); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(50,86,24,${0.08 + rng() * 0.16})`; g.fillRect(512 + rng() * 128, 256, 1.5, 256); } g.fillStyle = 'rgba(90,60,70,0.30)'; g.fillRect(512, 256, 128, 26); }
  for (let k = 0; k < 6; k++) { g.save(); g.translate(768, 384); g.rotate(k / 6 * TAU); g.scale(k % 2 ? 0.40 : 0.46, 0.45); g.drawImage(cv, k === 3 ? 768 : 512, 0, 256, 256, -128, 6, 256, 256); g.restore(); } // one whole flower, put together from the petals above
  for (let i = 0; i < 40; i++) { // roots: dark strands, each with a beard of fine hairs that hang down along it
    const x0 = 960 + (rng() - 0.5) * 74, L = 110 + rng() * 134; let x = x0; const pts = [], hue = ['#2c1c20', '#40301f', '#54402c', '#1e1614'][i % 4]; g.strokeStyle = hue; g.lineWidth = 2.2; g.beginPath(); for (let y = 254; y < 256 + L; y += 6) { x = Math.max(904, Math.min(1016, x + (rng() - 0.5) * 2.4)); g.lineTo(x, y); pts.push([x, y]); } g.stroke();
    g.lineWidth = 1.1; for (const [a, b] of pts) for (const s of [-1, 1]) { const w = 2.5 + rng() * 5, h2 = 9 + rng() * 12; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(a + s * w, b + h2 * 0.35, Math.max(900, Math.min(1020, a + s * w * 1.15)), Math.min(508, b + h2)); g.stroke(); } }
  // the picture, with colour carried out past the edges so nothing turns dark in the distance
  const px = g.getImageData(0, 0, W, H).data, out = new Uint8Array(px.length), has = new Uint8Array(W * H); let ring = []; for (let i = 0; i < W * H; i++) { out[i * 4 + 3] = px[i * 4 + 3]; if (px[i * 4 + 3] > 200) { has[i] = 1; for (let c = 0; c < 3; c++) out[i * 4 + c] = px[i * 4 + c]; ring.push(i); } } while (ring.length) { const next = []; for (const i of ring) { const x = i % W; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * H && !has[j]) { has[j] = 1; out[j * 4] = out[i * 4]; out[j * 4 + 1] = out[i * 4 + 1]; out[j * 4 + 2] = out[i * 4 + 2]; next.push(j); } } ring = next; }
  const hp = h.getImageData(0, 0, W, H).data, nm = new Uint8Array(W * H * 4), at = (x, y) => hp[(Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))) * 4] / 255; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dx = (at(x - 1, y) - at(x + 1, y)) * 1.6, dy = (at(x, y - 1) - at(x, y + 1)) * 1.6, l = Math.hypot(dx, dy, 1), i = (y * W + x) * 4; nm[i] = (dx / l * 0.5 + 0.5) * 255; nm[i + 1] = (dy / l * 0.5 + 0.5) * 255; nm[i + 2] = (1 / l * 0.5 + 0.5) * 255; nm[i + 3] = 255; }
  const tex = (d, srgb) => { const t = new THREE.DataTexture(d, W, H); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }; return { map: tex(out, true), normalMap: tex(nm, false) };
}

// a sheet of na × nb squares; f(s, v) gives the point for s from -1 to 1 across and v from 0 to 1 along
export function sheet(na, nb, f, [u0, v0, u1, v1], w = () => 1) {
  const p = [], uv = [], id = []; for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) { const s = i / na * 2 - 1, v = j / nb; p.push(...f(s, v)); uv.push(u0 + (u1 - u0) * (0.5 + s * 0.5 * w(v)), v0 + (v1 - v0) * v); if (i < na && j < nb) { const q = j * (na + 1) + i; id.push(q, q + na + 1, q + 1, q + 1, q + na + 1, q + na + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals(); return g;
}
const LEAF = [0.0137, 0.0117, 0.4863, 0.9883], PETAL = [0.508, 0.012, 0.742, 0.496], EYE = [0.758, 0.012, 0.992, 0.496], STALK = [0.51, 0.52, 0.615, 0.98], BLOSSOM = [0.635, 0.98, 0.865, 0.52], ROOT = [0.878, 0.505, 0.996, 0.985];
// Blades stand up on swollen stalks and hold themselves like cupped hands. level 0 is what you see from the water, 2 from the air
function clump(rng, level) {
  const parts = [], M = (x, y, z, ry, rx = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(s, s, s)), add = (geo, color, matrix) => parts.push({ geo, color: C(color), matrix }), n = level === 2 ? 17 : 0;
  // the same flowers from further off: whole blooms on single cards, set round the stem and facing out
  const spike = (x, z, n, a, H) => { for (const r of [0, 1.57]) add(sheet(1, 1, (s, v) => [s * 0.006, v * (H - 0.03), 0], STALK), 0xffffff, M(x, 0, z, r)); for (let f = 0; f < n; f++) { const u = f / (n - 1), t = f * 2.4 + a, w = (0.052 - u * 0.016) * (level === 2 ? 1.45 : 1); add(sheet(1, 1, (s, v) => [s * w, (v - 0.5) * 2 * w, 0], BLOSSOM), 0xffffff, M(x + Math.sin(t) * 0.022, H - 0.125 + u * 0.14, z + Math.cos(t) * 0.022, t, -0.55 - u * 0.5)); } };
  const blade = (len, cup, bend, na, nb) => sheet(na, nb, (s, v) => { const w = level === 2 ? 1 : wide(Math.min(0.995, Math.max(0.012, v))), x = s * w * len * 0.50, edge = (s * w) ** 2; return [x * (1 - edge * cup * 0.35), edge * len * cup * 0.42 + Math.sin(v * 9 + s * 3) * len * 0.012 * Math.abs(s) - bend * len * (v - 0.35) ** 2, v * len]; }, LEAF, level === 2 ? () => 1 : (v) => wide(Math.min(0.995, Math.max(0.012, v))));
  if (level === 2) { for (let i = 0; i < n; i++) { const a = rng() * TAU, d = Math.sqrt(rng()) * 0.80; add(blade(0.25, 0.7, 0.4, 2, 1), TINT[i % 5], M(Math.cos(a) * d, 0.09 + rng() * 0.12, Math.sin(a) * d, rng() * TAU, -0.25 - rng() * 0.6)); } } else for (let p = 0; p < 7; p++) {
    const a = p / 7 * TAU + rng(), d = p ? 0.40 + rng() * 0.40 : 0, x = Math.cos(a) * d, z = Math.sin(a) * d, m = 6 + Math.floor(rng() * 3);
    for (let i = 0; i < m; i++) {
      const inner = i / m, t = i * 2.4 + rng() * 0.4, lean = 0.95 - inner * 0.72 + rng() * 0.15, h = 0.09 + inner * 0.13 + rng() * 0.05, len = 0.125 + rng() * 0.055, dir = V(Math.sin(t) * Math.sin(lean), Math.cos(lean), Math.cos(t) * Math.sin(lean)), fat = 0.017 + rng() * 0.007;
      const prof = (level ? [[0.6, 0], [1, 0.4], [0.32, 1]] : [[0.45, 0], [0.85, 0.16], [1, 0.36], [0.72, 0.58], [0.38, 0.80], [0.30, 1]]).map(([r, y]) => new THREE.Vector2(r * fat, y * h)), st = new THREE.LatheGeometry(prof, level ? 4 : 8), uv = st.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, STALK[0] + uv.getX(k) * (STALK[2] - STALK[0]), STALK[1] + uv.getY(k) * (STALK[3] - STALK[1])); add(st, TINT[i % 5], M(x, -0.02, z, t, lean));
      const old = rng() < 0.07, tilt = -(1.12 - lean * 0.75) + (rng() - 0.5) * 0.35; add(blade(len, 0.55 + rng() * 0.75, 0.25 + rng() * 0.5, level ? 2 : 6, level ? 3 : 9), old ? 0xd8a860 : TINT[Math.floor(rng() * 5)], M(x + dir.x * h * 0.97, -0.02 + dir.y * h * 0.97, z + dir.z * h * 0.97, t + (rng() - 0.5) * 0.5, tilt, (rng() - 0.5) * 0.3));
    }
    if (p % 3 === 0 && level === 0) { // a spike of eight or nine open flowers, six petals each, the top one with the eye
      const H = 0.34 + rng() * 0.07, st = new THREE.CylinderGeometry(0.0055, 0.009, H, 7, 1, true).translate(0, H / 2, 0), uv = st.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, STALK[0] + uv.getX(k) * 0.1, STALK[1] + 0.1 + uv.getY(k) * 0.3); add(st, 0xffffff, M(x, 0, z, 0, 0.05));
      for (let f = 0; f < 9; f++) { const t = f * 2.4 + p, up = f / 8, y = H - 0.105 + f * 0.0165, open = 1.18 - up * 0.45, size = 0.046 - up * 0.008, face = new THREE.Matrix4().compose(V(x + Math.sin(t) * 0.017, y, z + 0.015 + Math.cos(t) * 0.017), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.95 - up * 0.75, t, 0, 'YXZ')), V(1, 1, 1));
        for (let k = 0; k < 6; k++) { const eye = k === 3, w = eye ? 0.62 : k % 2 ? 0.52 : 0.44, g = sheet(2, 4, (s, v) => [s * size * w * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(0.9, v * 0.85 + 0.08))), size * (0.32 * v + 0.10 * Math.sin(v * 3) - 0.42 * v * v) * 0.8 + s * s * size * 0.06, size * (0.10 + v * 0.98)], eye ? EYE : PETAL); add(g, 0xffffff, face.clone().multiply(M(0, 0, 0, k / 6 * TAU, -(1.45 - open)))); }
        for (let k = 0; k < 3; k++) { const g = new THREE.CylinderGeometry(0.0005, 0.0005, 0.024, 3, 1, true).translate(0, 0.012, 0), q = g.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, 0.62, 0.05); add(g, 0xe8d8ff, face.clone().multiply(M(0, 0.004, 0, k * 2.1, 0.35))); } }
    } else if (p % 3 === 0) spike(x, z, 9, a, 0.34 + rng() * 0.07);
  }
  if (level === 2) for (let i = 0; i < 2; i++) spike(rng() - 0.5, rng() - 0.5, 5, i, 0.36);
  for (let i = 0; i < (level === 2 ? 9 : 12); i++) { const a = i * 2.4, d = 0.18 + rng() * 0.62; add(blade(0.17 + rng() * 0.06, 0.2, 0.1, 2, level === 2 ? 1 : 3), [0xb4c88a, 0xa89a5c, 0x90b070, 0x8a7440][i % 4], M(Math.cos(a) * d, 0.022 + rng() * 0.02, Math.sin(a) * d, rng() * TAU, -0.05)); } // lower leaves lie on the water
  if (level < 2) { // the side only a diver sees: beards of root, runners from plant to plant, and dead leaves matted into a dark roof
    for (let i = 0; i < (level ? 6 : 18); i++) { const L = 0.38 + rng() * rng() * 0.75, w = (level ? 0.17 : 0.13) + rng() * 0.10, q = rng() * TAU, d = Math.sqrt(rng()) * 0.74, b = (rng() - 0.5) * 0.3; add(sheet(1, level ? 1 : 3, (s, v) => [s * w * (1 - v * 0.25), -v * L, b * v * v], ROOT), [0xe0c8a0, 0xc8a878, 0xa08058][i % 3], M(Math.cos(q) * d, -0.01, Math.sin(q) * d, rng() * TAU)); }
    for (let i = 0; i < (level ? 3 : 11); i++) { const a = i * 2.4, d = i ? 0.25 + rng() * 0.5 : 0; add(sheet(level ? 1 : 2, 2, (s, v) => [s * wide(Math.min(0.99, Math.max(0.02, v))) * 0.27, Math.sin(v * 5 + s * 2) * 0.02, v * 0.52 - 0.26], LEAF, (v) => wide(Math.min(0.99, Math.max(0.02, v)))), [0x5a4a26, 0x3e3a1c, 0x6a5430, 0x33361a][i % 4], M(Math.cos(a) * d, -0.045 - rng() * 0.05, Math.sin(a) * d, rng() * TAU, (rng() - 0.5) * 0.25)); }
    if (!level) for (let i = 0; i < 5; i++) { const a = rng() * TAU, L = 0.7 + rng() * 0.5, g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-L / 2, -0.03, 0), V(-L * 0.15, -0.10, 0.05), V(L * 0.2, -0.08, -0.05), V(L / 2, -0.02, 0)]), 8, 0.011, 5), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, STALK[0] + uv.getY(k) * (STALK[2] - STALK[0]), STALK[1] + uv.getX(k) * (STALK[3] - STALK[1])); add(g, 0x8a7048, M((rng() - 0.5) * 0.8, 0, (rng() - 0.5) * 0.8, a)); }
  }
  return merge(parts);
}

export class Hyacinth {
  constructor(world) {
    this.river = null; this.at = new THREE.Vector3(1e9, 0, 0); this.was = ''; this.cells = new Map(); this.time = 0; const rng = mulberry32(515), wave = (x, z) => (Math.sin(x * 0.23 + z * 0.11) + Math.sin(z * 0.19 - x * 0.13 + 2) + Math.sin((x + z) * 0.37) * 0.5) / 5 + 0.5; this.items = [];
    for (const zone of BLOOM) {
      const all = []; for (let i = 0; i < PER * 3 && all.length < PER * 2.1; i++) { const z = zoneMid(zone) + (rng() - 0.5) * 98, h = channelHalf(z), u = rng() * 2 - 1, x = channelCenter(z) + u * h; if (terrainH(x, z) > -0.3) continue; all.push({ zone, x, z, k: 0.62 * (1 - Math.abs(u)) + 0.38 * wave(x, z) + smoothstep(38, 49, Math.abs(z - zoneMid(zone))) * 0.3, rot: rng() * TAU, s: 1.25 + rng() * 0.7 }); }
      all.sort((a, b) => a.k - b.k); const some = all.slice(0, PER); some.forEach((q, i) => { q.rank = i / some.length; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = key(q.x + a, q.z + b); this.cells.set(c, Math.min(this.cells.get(c) ?? 1, q.rank)); } }); this.items.push(...some); // from the banks inward: pulled out, the middle opens first
    }
    const mat = surface({ ...paint(), relief: 0.7, vertexColors: true, side: THREE.DoubleSide, roughness: 0.30, envMapIntensity: 0.95, detail: 0.10, scale: 9, bump: 0, thin: 0.55, alphaTest: 0.42 }), make = (level, cap, layer) => { const m = new THREE.InstancedMesh(clump(rng, level), mat, cap); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.layers.set(layer); world.scene.add(m); return m; };
    this.hero = make(0, 56, 2); this.near = make(1, 460, 2); this.far = make(2, 1500, 2); this.o = new THREE.Object3D(); // layer 2: left out of the mirror, where nobody would miss them
  }
  // 0 open water … 1 smothered
  choke(z) { const r = this.river; if (!r || !r.weed) return 0; const i = zoneOf(z), w = r.weed[i]; return w ? w * smoothstep(50, 36, Math.abs(z - zoneMid(i))) : 0; }
  covers(x, z) { const r = this.river, k = this.cells.get(key(x, z)); return !!r && !!r.weed && k !== undefined && k < r.weed[zoneOf(z)]; }
  update(dt, camera, quality = 'high') {
    this.time += dt; const r = this.river, y = U.uLevel.value + Math.sin(this.time * 0.9) * 0.012; this.hero.position.y = this.near.position.y = this.far.position.y = y; if (!r || !r.weed) return;
    U.uBloom.value += (clamp((this.choke(camera.position.z) - 0.08) / 0.6, 0, 1) - U.uBloom.value) * Math.min(1, dt * 1.8);
    const now = BLOOM.map((z) => r.weed[z].toFixed(2)).join(); if (now === this.was && this.at.distanceToSquared(camera.position) < 1.5) return; this.was = now; this.at.copy(camera.position); let n = 0, f = 0, e = 0; const reach = camera.position.y < U.uLevel.value ? Math.min(9, NEAR[quality] || 12) : NEAR[quality] || 12, close = HERO[quality] || 3; const o = this.o, p = camera.position;
    for (const q of this.items) { const dz = Math.abs(q.z - p.z); if (dz > FAR || q.rank >= r.weed[q.zone]) continue; const d = Math.hypot(q.x - p.x, p.y, dz), hero = d < close && e < 56, near = n < 460 && d < reach; if (!hero && !near && f >= 1500) continue; o.position.set(q.x, 0, q.z); o.rotation.y = q.rot; o.scale.setScalar(q.s); o.updateMatrix(); if (hero) this.hero.setMatrixAt(e++, o.matrix); else if (near) this.near.setMatrixAt(n++, o.matrix); else this.far.setMatrixAt(f++, o.matrix); }
    this.hero.count = e; this.near.count = n; this.far.count = f; this.hero.instanceMatrix.needsUpdate = this.near.instanceMatrix.needsUpdate = this.far.instanceMatrix.needsUpdate = true;
  }
}
