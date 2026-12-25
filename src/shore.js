// What people have built along the river: bridges, bathing steps, canoes, a temple, a mosque and a
// football ground, all where the map has them; fishing posts to wait on; the teams' board; the rain.
import * as THREE from 'three';
import { lerp, mulberry32 } from './util.js';
import { channelCenter, channelHalf, gorge } from './river.js';
import { surface, U } from './materials.js';
import { CONFIG } from './config.js';
import { terrainH, merge } from './world.js';
import { rail, Rail } from './perches.js';
import { PLACES } from './places.js';
import { factory, drain } from './factory.js';
import { home, buildIslet } from './kerala.js';
import { farm, stream } from './pond.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h), W = CONFIG.world, UP = V(0, 1, 0);
const at = (x, y, z, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1));
class Kit { // collects parts, then becomes one mesh
  constructor(world) { this.world = world; this.parts = []; }
  add(geo, color, m) { this.parts.push({ geo, color: C(color), matrix: m }); return this; }
  box(w, h, d, x, y, z, color, ry = 0) { return this.add(new THREE.BoxGeometry(w, h, d), color, at(x, y, z, ry)); }
  rod(a, b, r0, r1, color, n = 7) { const d = V(0, 0, 0).subVectors(b, a), L = d.length(); return this.add(new THREE.CylinderGeometry(r1, r0, L, n), color, new THREE.Matrix4().compose(V(0, 0, 0).addVectors(a, b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), V(1, 1, 1))); }
  done(extra = {}) { this.world.solid.parts(this.parts); for (const p of this.parts) p.geo.deleteAttribute('uv'); const m = new THREE.Mesh(merge(this.parts), surface({ vertexColors: true, detail: 0.35, scale: 2.4, bump: 0.012, ...extra })); m.castShadow = m.receiveShadow = true; this.world.scene.add(m); return m; }
}
const perch = (w, x, y, z, r = 0.8, more = {}) => w.perches.push({ pos: V(x, y, z), r, kind: 'branch', ...more });

function roadBridge(world, z, { deck = 9.2, paint = 0xc9c4b2 }) {
  const k = new Kit(world), c = channelCenter(z), h = channelHalf(z), x0 = c - h - 24, x1 = c + h + 24, conc = 0x9a978c, dark = 0x77746a, n = Math.max(3, Math.round((x1 - x0) / 15));
  k.box(x1 - x0, 0.55, 8, (x0 + x1) / 2, deck - 0.28, z, conc); for (const s of [-1, 1]) { k.box(x1 - x0, 0.9, 0.5, (x0 + x1) / 2, deck - 0.95, z + s * 2.4, dark); k.box(x1 - x0, 0.22, 0.42, (x0 + x1) / 2, deck + 0.1, z + s * 3.8, conc); }
  k.box(x1 - x0, 0.03, 6.8, (x0 + x1) / 2, deck + 0.012, z, 0x3a3936);
  for (const s of [-1, 1]) { for (let x = x0 + 1; x < x1; x += 2) k.box(0.16, 0.95, 0.16, x, deck + 0.6, z + s * 3.82, paint); for (const y of [0.55, 1.05]) k.box(x1 - x0, 0.1, 0.12, (x0 + x1) / 2, deck + y, z + s * 3.82, paint); rail(world, Array.from({ length: 9 }, (_, i) => V(lerp(x0, x1, i / 8), deck + 1.1, z + s * 3.82))); }
  for (let i = 0; i <= n; i++) { const x = lerp(x0 + 4, x1 - 4, i / n), y = terrainH(x, z) - 1; if (y > deck - 2.2) continue; for (const s of [-1, 1]) k.rod(V(x, y, z + s * 2.2), V(x, deck - 1.9, z + s * 2.2), 0.62, 0.58, conc, 16); k.box(1.3, 0.75, 7.2, x, deck - 1.65, z, conc); k.box(0.12, 0.5, 5, x + 0.66, 0.3, z, 0x6d6a5e); perch(world, x, deck - 1.27, z + 3.3, 0.9, { shade: true }); if (y < -1) for (const s of [-1, 1]) k.add(new THREE.CylinderGeometry(0.95, 1.05, 0.5, 16), 0x6b695c, at(x, 0.05, z + s * 2.2)); }
  for (let x = x0 + 12; x < x1; x += 22) { k.rod(V(x, deck, z - 3.9), V(x, deck + 5.4, z - 3.9), 0.09, 0.06, 0x8a8f90); k.rod(V(x, deck + 5.35, z - 3.9), V(x, deck + 5.7, z - 2.4), 0.05, 0.04, 0x8a8f90); k.box(0.24, 0.1, 0.7, x, deck + 5.72, z - 2.2, 0xd8dcd8); }
  for (const f of [0.38, 0.5, 0.62]) perch(world, lerp(x0, x1, f), deck + 1.1, z + 3.82, 1.1);
  k.done({ roughness: 0.92 });
}

function hangingBridge(world, z) {
  const k = new Kit(world), c = channelCenter(z), h = channelHalf(z), x0 = c - h - 4, x1 = c + h + 4, top = 9.6, deck = (u) => 5.4 - 1.5 * 4 * u * (1 - u), sag = (u) => top - (top - 4.9) * 4 * u * (1 - u), N = 96, steel = 0x5c6668;
  for (const x of [x0, x1]) { const y = terrainH(x, z) - 1; for (const s of [-1, 1]) k.box(0.42, top + 0.3 - y, 0.42, x, (top + 0.3 + y) / 2, z + s * 1.05, 0xa9a598); k.box(0.42, 0.4, 2.5, x, top + 0.3, z, 0xa9a598); k.box(0.36, 0.3, 2.2, x, 7.6, z, 0xa9a598); perch(world, x, top + 0.5, z, 1.1); const o = x === x0 ? -1 : 1, g = terrainH(x + o * 13, z); for (const s of [-1, 1]) k.rod(V(x, top + 0.2, z + s * 1.05), V(x + o * 13, g + 0.2, z + s * 1.3), 0.045, 0.045, steel, 6); k.box(1.4, 0.9, 3.4, x + o * 13, g + 0.2, z, 0x8f8b7e); const y5 = terrainH(x + o * 5, z); k.rod(V(x, 5.35, z), V(x + o * 9, Math.max(terrainH(x + o * 9, z), y5) + 0.1, z), 0.7, 0.7, 0x6d5a42, 4); }
  for (let i = 0; i < N; i++) { const u = i / N, v = (i + 1) / N, a = lerp(x0, x1, u), b = lerp(x0, x1, v), roll = Math.sin(i * 1.7) * 0.03; for (const s of [-1, 1]) { k.rod(V(a, sag(u), z + s * 1.05), V(b, sag(v), z + s * 1.05), 0.05, 0.05, steel, 6); k.rod(V(a, deck(u) - 0.06, z + s * 0.75), V(b, deck(v) - 0.06, z + s * 0.75), 0.035, 0.035, steel, 5); if (i % 2 === 0) k.rod(V(a, sag(u), z + s * 1.05), V(a, deck(u), z + s * 0.8), 0.014, 0.014, steel, 4); k.rod(V(a, deck(u) + 0.95, z + s * 0.9), V(b, deck(v) + 0.95, z + s * 0.9), 0.018, 0.018, steel, 4); } k.add(new THREE.BoxGeometry((b - a) * 0.86, 0.05, 1.6), [0x8a7252, 0x75603f, 0x96805e][i % 3], at((a + b) / 2, (deck(u) + deck(v)) / 2, z + roll, 0, 0, Math.atan2(deck(v) - deck(u), b - a))); }
  const run = (f, dz) => rail(world, Array.from({ length: 25 }, (_, i) => V(lerp(x0, x1, i / 24), f(i / 24), z + dz))); for (const s of [-1, 1]) { run((u) => sag(u) + 0.05, s * 1.05); run((u) => deck(u) + 0.97, s * 0.9); } run((u) => deck(u) + 0.03, 0);
  for (const u of [0.3, 0.5, 0.7]) perch(world, lerp(x0, x1, u), deck(u) + 0.04, z, 1.0); k.done({ roughness: 0.7 });
}

// a country canoe (vallam), pulled up or moored
export function canoe(k, world, x, z, ry, y, L = 6.4) {
  const g = new THREE.BufferGeometry(), pos = [], idx = [], R = 26, S = 10; for (const inn of [0, 1]) for (let i = 0; i <= R; i++) for (let j = 0; j <= S; j++) { const u = i / R * 2 - 1, a = (j / S - 0.5) * Math.PI, w = 0.52 * Math.pow(1 - Math.pow(Math.abs(u), 2.4), 0.7) - inn * 0.045, rise = 0.55 * Math.pow(Math.abs(u), 5); pos.push(Math.sin(a) * Math.max(w, 0.02), -Math.cos(a) * (0.42 - inn * 0.05) * (1 - 0.35 * u * u) + 0.32 + rise, u * L / 2 * (1 - inn * 0.02)); if (i < R && j < S) { const q = inn * (R + 1) * (S + 1) + i * (S + 1) + j; inn ? idx.push(q, q + S + 1, q + 1, q + 1, q + S + 1, q + S + 2) : idx.push(q, q + 1, q + S + 1, q + 1, q + S + 2, q + S + 1); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); k.add(g, 0x3b2a1e, at(x, y, z, ry));
  for (const t of [-0.55, 0.1, 0.6]) k.add(new THREE.BoxGeometry(0.86 * (1 - Math.abs(t) * 0.35), 0.04, 0.2), 0x7a5c3a, at(x + Math.sin(ry) * t * L / 2, y + 0.3, z + Math.cos(ry) * t * L / 2, ry)); k.add(new THREE.CylinderGeometry(0.025, 0.03, L * 0.75, 6), 0xa58a5a, at(x + Math.cos(ry) * 0.33, y + 0.36, z - Math.sin(ry) * 0.33, ry, Math.PI / 2, 0));
  { const f = new THREE.BufferGeometry(), v = [], id = []; for (let i = 0; i <= 16; i++) { const u = i / 8 - 1, uu = Math.abs(u) * 0.86, w = 0.5 * Math.pow(1 - Math.pow(uu, 2.4), 0.7) * Math.sqrt(1 - (0.245 / (0.42 * (1 - 0.35 * uu * uu))) ** 2); for (const s of [-1, 1]) v.push(s * w, 0.075 + 0.55 * Math.pow(Math.abs(u) * 0.86, 5) + (i % 2) * 0.004, u * 0.86 * L / 2); if (i < 16) id.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); } f.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); f.setIndex(id); f.computeVertexNormals(); k.add(f, 0x5d4730, at(x, y, z, ry)); } // floor boards, above the river
  for (const s of [-1, 1]) rail(world, Array.from({ length: 13 }, (_, i) => { const u = i / 6 - 1, w = s * 0.52 * Math.pow(1 - Math.pow(Math.abs(u), 2.4), 0.7), l = u * L / 2; return V(x + w * Math.cos(ry) + l * Math.sin(ry), y + 0.33 + 0.55 * Math.pow(Math.abs(u), 5), z - w * Math.sin(ry) + l * Math.cos(ry)); }));
  perch(world, x + Math.sin(ry) * L * 0.46, y + 0.80, z + Math.cos(ry) * L * 0.46, 0.7);
}

// a boat that is tied up: it rises and falls with the river, and lies on the mud when the water has gone
export function moor(world, x, z, ry, parts, rails, mat, draught = 0.1) {
  const g = new THREE.Group(), m = new THREE.Mesh(merge(parts), mat); m.castShadow = m.receiveShadow = true; g.add(m); g.position.set(x, 0, z); g.rotation.y = ry; world.scene.add(g); world.solid.mover(g, 'boat'); for (const r of rails) world.rails.push(new Rail(r.p, { frame: g })); (world.afloat = world.afloat || []).push({ g, bed: terrainH(x, z) + draught }); return g;
}
let hullM = null;

// kadavu: laterite steps where a village bathes, washes and ties up its boats
function ghat(world, z, { side }) {
  const k = new Kit(world), rng = mulberry32(z + 999), c = channelCenter(z), h = channelHalf(z); for (let i = 0; i < 13; i++) { const d = 4.2 - i * 0.55, x = c + side * (h + d), y = 1.35 - i * 0.22; for (let j = 0; j < 7; j++) k.box(0.60, 0.9, 0.92, x, y - 0.45 + (rng() - 0.5) * 0.02, z - 2.8 + j * 0.935, [0x9a5a3a, 0x8a4e34, 0xa56a48][Math.floor(rng() * 3)]); }
  for (const s of [-1, 1]) { k.box(7.4, 0.5, 0.5, c + side * (h + 1.2), 0.75, z + s * 3.6, 0x8c8474); rail(world, [V(c + side * (h + 4.2), 1.0, z + s * 3.6), V(c + side * (h - 2.4), 1.0, z + s * 3.6)]); k.box(0.7, 1.5, 0.7, c + side * (h + 4.6), 1.6, z + s * 3.6, 0xb7ad98); k.box(0.86, 0.12, 0.86, c + side * (h + 4.6), 2.4, z + s * 3.6, 0xb7ad98); perch(world, c + side * (h + 4.6), 2.46, z + s * 3.6, 0.8); }
  k.box(1.1, 0.5, 0.8, c + side * (h - 0.6), 0.1, z - 1.9, 0x807a70); for (const [dz, d, r] of [[5.4, -1.8, 0.35], [-5.8, -2.1, -0.2], [7.2, -2.4, 0.15]]) { const parts = [], w = { rails: [], perches: [] }; canoe({ add: (geo, color, matrix) => { geo.deleteAttribute('uv'); parts.push({ geo, color: C(color), matrix }); } }, w, 0, 0, 0, 0.02); hullM = hullM || surface({ vertexColors: true, detail: 0.35, scale: 2.4, bump: 0.012 }); moor(world, c + side * (h + d), z + dz, r, parts, w.rails, hullM); } for (const dz of [4.0, -4.4]) { const x = c + side * (h - 2.9); k.rod(V(x, -2.5, z + dz), V(x + 0.05, 1.5, z + dz), 0.06, 0.05, 0x7d6a4c); perch(world, x + 0.05, 1.5, z + dz, 0.7); } k.done({ detail: 0.5, bump: 0.02 });
}

const tiles = (k, w, d, h, x, y, z, ry, tone) => { const N = 9; for (let i = 0; i < N; i++) { const u = i / N, v = 1 - u * 0.94; k.add(new THREE.BoxGeometry(w * v, h / N * 0.55, d * v), i % 2 ? tone : 0x7c3a26, at(x, y + h * u, z, ry)); } };
function temple(world, z, { side }) { // a small riverside shrine in the Kerala manner: stone base, lamp, low tiled roofs
  const k = new Kit(world), d = 15, x = channelCenter(z) + side * (channelHalf(z) + d), y = Math.max(terrainH(x, z), 1.6); k.box(12, 2.2, 11, x, y - 0.7, z, 0x8d877a); k.box(6.4, 2.6, 6.4, x, y + 1.7, z, 0xe7dfcc); for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) k.rod(V(x + a * 4, y + 0.4, z + b * 4), V(x + a * 4, y + 2.9, z + b * 4), 0.14, 0.12, 0x5a3a24, 10);
  tiles(k, 10.4, 10.4, 2.5, x, y + 2.95, z, 0, 0x94482e); k.box(4.2, 1.1, 4.2, x, y + 5.6, z, 0x6a4226); tiles(k, 6.4, 6.4, 2.3, x, y + 6.1, z, 0, 0x94482e); k.add(new THREE.SphereGeometry(0.22, 12, 10), 0xc9a04a, at(x, y + 8.6, z)); k.rod(V(x, y + 8.6, z), V(x, y + 9.3, z), 0.09, 0.01, 0xc9a04a);
  const lx = x - side * 8.4; k.rod(V(lx, y - 0.4, z), V(lx, y + 3.1, z), 0.26, 0.12, 0x6d6a62, 12); for (let i = 0; i < 5; i++) k.add(new THREE.CylinderGeometry(0.62 - i * 0.09, 0.5 - i * 0.09, 0.09, 18), 0x7a766c, at(lx, y + 0.4 + i * 0.6, z)); perch(world, lx, y + 3.1, z, 0.7);
  for (let i = 0; i < 9; i++) { const dd = 6.6 - i * 0.9, xx = channelCenter(z) + side * (channelHalf(z) + dd); k.box(0.95, 0.7, 4, xx, Math.min(terrainH(xx, z) + 0.12, y - 0.3), z, 0x8a8478); } k.done({ detail: 0.4 });
}
function mosque(world, z, { side }) { // whitewashed, tiled roof, two slim minarets
  const k = new Kit(world), x = channelCenter(z) + side * (channelHalf(z) + 18), y = Math.max(terrainH(x, z), 1.6), w = 0xeceadf, g = 0x4e8a68; k.box(12, 0.9, 13, x, y, z, 0xb9b2a0); k.box(9, 4.4, 10, x, y + 2.6, z, w); k.box(9.5, 0.3, 10.5, x, y + 4.9, z, w); tiles(k, 9.6, 10.6, 2.2, x, y + 5.05, z, 0, 0x8c422a);
  const f = x - side * 4.55; for (let i = -2; i <= 2; i++) { k.box(0.12, 2.3, 1.1, f, y + 2.0, z + i * 1.9, 0x2c3a34); k.add(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 18, 1, false, 0, Math.PI), 0x2c3a34, at(f, y + 3.15, z + i * 1.9, 0, 0, Math.PI / 2)); k.box(0.2, 0.12, 1.4, f, y + 3.95, z + i * 1.9, g); }
  for (const s of [-1, 1]) { const mz = z + s * 5.2, mx = x - side * 4.6; k.add(new THREE.CylinderGeometry(0.62, 0.72, 8.6, 12), w, at(mx, y + 4.3, mz)); k.add(new THREE.CylinderGeometry(0.95, 0.75, 0.35, 12), g, at(mx, y + 8.6, mz)); k.add(new THREE.CylinderGeometry(0.42, 0.42, 1.5, 8), w, at(mx, y + 9.5, mz)); k.add(new THREE.SphereGeometry(0.52, 14, 10), g, at(mx, y + 10.4, mz)); k.rod(V(mx, y + 10.8, mz), V(mx, y + 11.6, mz), 0.04, 0.01, 0xc9a04a); perch(world, mx, y + 8.8, mz - side * 0.8, 0.8); } k.done({ detail: 0.15 });
}
function football(world, z, { side }) { // sevens on the river ground, with the ball left out
  const k = new Kit(world), c = channelCenter(z) + side * (channelHalf(z) + 22), y = (x, zz) => terrainH(x, zz); for (const s of [-1, 1]) { const gz = z + s * 14, b = y(c, gz); for (const q of [-1, 1]) k.rod(V(c + q * 2.4, b - 0.4, gz), V(c + q * 2.4, b + 2.3, gz), 0.06, 0.06, 0xf2f2ea); k.rod(V(c - 2.4, b + 2.3, gz), V(c + 2.4, b + 2.3, gz), 0.06, 0.06, 0xf2f2ea); perch(world, c, b + 2.36, gz, 1.4); rail(world, [V(c - 2.4, b + 2.36, gz), V(c + 2.4, b + 2.36, gz)]); for (let i = 0; i < 13; i++) k.rod(V(c - 2.4 + i * 0.4, b + 2.3, gz), V(c - 2.4 + i * 0.4, b, gz + s * 1.1), 0.009, 0.009, 0xd8dad4, 3); for (let i = 0; i < 7; i++) k.rod(V(c - 2.4, b + 2.3 - i * 0.36, gz + s * i * 0.17), V(c + 2.4, b + 2.3 - i * 0.36, gz + s * i * 0.17), 0.009, 0.009, 0xd8dad4, 3); }
  world.goalX = c; world.goalZ = z; k.done({ detail: 0.1 }); const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 3), surface({ color: 0xf2efe6, detail: 0.6, scale: 9, roughness: 0.5 })); ball.castShadow = true; world.scene.add(ball); world.ball = { mesh: ball, p: V(c - side * 2, y(c - side * 2, z + 3) + 0.16, z + 3), v: V(0, 0, 0), home: V(c - side * 2, 0, z + 3), n: 0 };
}

// places to sit and wait: bamboo posts driven into the shallows, some with a cross-bar
function posts(world, up = false) {
  const k = new Kit(world), rng = mulberry32(up ? 78 + up.seed : 77); for (let z = up ? up.from + 16 : -660, i = 0; z < (up ? up.to - 40 : 670); z += 27 + rng() * 14, i++) {
    if (gorge(z) > 0.4) continue; const side = i % 2 ? 1 : -1, c = channelCenter(z), h = channelHalf(z), d = 3.5 + rng() * 5, x = c + side * (h - d), y = terrainH(x, z), t = 1.5 + rng() * 1.1, lx = (rng() - 0.5) * 0.35, lz = (rng() - 0.5) * 0.35, tone = [0x9a8450, 0x7d6c46, 0x8c7f58][i % 3];
    k.rod(V(x, y - 0.6, z), V(x + lx, t, z + lz), 0.055, 0.045, tone, 8); for (let q = 0; q < 5; q++) { const u = q / 5; k.add(new THREE.TorusGeometry(0.053, 0.008, 5, 10), 0x5e5030, at(x + lx * u, lerp(y - 0.6, t, u), z + lz * u, 0, Math.PI / 2, 0)); }
    if (i % 3 === 0) { k.rod(V(x + lx - 0.9, t - 0.12, z + lz), V(x + lx + 0.9, t - 0.06, z + lz), 0.035, 0.03, tone, 7); rail(world, [V(x + lx - 0.88, t - 0.09, z + lz), V(x + lx + 0.88, t - 0.03, z + lz)]); perch(world, x + lx + 0.55, t - 0.03, z + lz, 0.8, { post: true }); } else perch(world, x + lx, t, z + lz, 0.75, { post: true });
  }
  k.done({ roughness: 0.6, detail: 0.4 });
}

// ---------------------------------------------------------------- the teams' board, by the nest
export class TeamBoard {
  constructor(world) {
    const x = W.wallX + 4.6, z = -12.5, ry = Math.PI / 2 + 0.28, k = new Kit(world), side = (s) => [x + Math.cos(ry) * s, z - Math.sin(ry) * s], w = 3.9, y0 = 0.75, y1 = 3.2;
    for (const s of [-1, 1]) { const [px, pz] = side(s * w / 2); k.rod(V(px, terrainH(px, pz) - 0.6, pz), V(px, y1 + 0.3, pz), 0.1, 0.085, 0x5b4630, 10); } for (let i = 0; i < 8; i++) { const [px, pz] = side(0); k.add(new THREE.BoxGeometry(w, (y1 - y0) / 8 * 0.97, 0.07), [0x6b5236, 0x614a30, 0x75593a][i % 3], at(px, y0 + (i + 0.5) * (y1 - y0) / 8, pz, ry)); }
    const [cx, cz] = side(0), n = V(Math.sin(ry), 0, Math.cos(ry)); for (const s of [-1, 1]) k.add(new THREE.BoxGeometry(w + 0.8, 0.06, 0.62), s > 0 ? 0x8c4a30 : 0x7a3e28, new THREE.Matrix4().multiplyMatrices(at(cx, y1 + 0.42, cz, ry), at(0, 0, s * 0.24, 0, s * 0.55, 0))); k.rod(V(...[side(-w / 2 - 0.4)[0], y1 + 0.58, side(-w / 2 - 0.4)[1]]), V(...[side(w / 2 + 0.4)[0], y1 + 0.58, side(w / 2 + 0.4)[1]]), 0.05, 0.05, 0x6d3522); k.done({ detail: 0.5, scale: 6 });
    this.canvas = document.createElement('canvas'); this.canvas.width = 1536; this.canvas.height = 960; this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.3, y1 - y0 - 0.12), surface({ map: this.tex, detail: 0.12, scale: 5, bump: 0.002, roughness: 0.85 })); m.position.set(cx + n.x * 0.045, (y0 + y1) / 2, cz + n.z * 0.045); m.rotation.y = ry; m.receiveShadow = true; world.scene.add(m);
    rail(world, [-1, 1].map((s) => { const [px, pz] = side(s * (w / 2 + 0.35)); return V(px, y1 + 0.63, pz); })); perch(world, cx, y1 + 0.63, cz, 1.3); const [ax, az] = [cx + n.x * 3.7, cz + n.z * 3.7], p = new Kit(world); p.rod(V(ax, terrainH(ax, az) - 0.5, az), V(ax, 1.75, az), 0.055, 0.05, 0x8c7f58); p.done(); perch(world, ax, 1.75, az, 0.9, { reads: Math.atan2(-n.x, -n.z) }); this.at = V(cx, 2, cz); this.draw({ teams: [] });
  }
  draw(d) {
    const c = this.canvas.getContext('2d'), w = 1536, h = 960; c.fillStyle = '#ece0c2'; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(110,80,40,${0.02 + (i % 5) * 0.008})`; c.fillRect((i * 397) % w, (i * 211) % h, 90 + (i * 53) % 260, 2); }
    const t = (s, x, y, size, col, weight = 700, align = 'left', max) => { c.font = `${weight} ${size}px "Noto Sans Malayalam", system-ui, sans-serif`; c.fillStyle = col; c.textAlign = align; c.fillText(s, x, y, max); };
    t('PONMAN REALMS', 56, 92, 64, '#16414e', 800); t(d.offline ? 'on this device' : 'this week on the Chaliyar', w - 56, 88, 38, '#7a5a34', 600, 'right'); c.fillStyle = '#b4532c'; c.fillRect(56, 116, w - 112, 6);
    const list = d.teams.slice(0, 12); if (!list.length) { t('No fish on the board yet.', w / 2, 460, 60, '#5a4630', 700, 'center'); t('Bring the first one home.', w / 2, 540, 46, '#7a5a34', 500, 'center'); }
    list.forEach((q, i) => { const x = 56 + (i % 3) * 480, y = 146 + Math.floor(i / 3) * 196, mine = d.mine ? d.mine.id === q.id : d.offline; c.fillStyle = mine ? '#cfe8e4' : i < 3 ? '#f8edcf' : '#f3e8cc'; c.fillRect(x, y, 464, 180); c.fillStyle = mine ? '#1e7a86' : i === 0 ? '#c8922c' : '#a08a62'; c.fillRect(x, y, 8, 180); t(`${i + 1}`, x + 28, y + 58, 48, '#b4532c', 800); t(q.name, x + 92, y + 54, 36, '#22343a', 700, 'left', 220); t(`Lv ${q.level || 1}`, x + 352, y + 80, 24, '#7a5a34', 700, 'right'); t(`${q.score}`, x + 446, y + 58, 46, '#16414e', 800, 'right', 110); { const k = (q.river || 0) / 100; c.fillStyle = 'rgba(60,50,30,0.18)'; c.fillRect(x + 92, y + 66, 200, 9); c.fillStyle = k < 0.35 ? '#b9783a' : k < 0.65 ? '#a8a03a' : '#3a9a62'; c.fillRect(x + 92, y + 66, 200 * k, 9); } const m = q.members.slice(0, 4); m.forEach((p, j) => { t(p[0], x + 28 + (j % 2) * 216, y + 108 + Math.floor(j / 2) * 44, 28, '#4e4030', 500, 'left', 140); t(`${p[1]}`, x + 226 + (j % 2) * 216, y + 108 + Math.floor(j / 2) * 44, 28, '#8a6a3a', 700, 'right', 50); }); });
    if (d.mine && d.mine.rank > 12) t(`Your Realm: ${d.mine.name}, place ${d.mine.rank}, ${d.mine.score} points`, w / 2, h - 18, 34, '#1e7a86', 700, 'center', w - 120); this.tex.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- rain: streaks in a box that travels with the camera
export class Rain {
  constructor(scene) {
    const n = 5200, p = new Float32Array(n * 6), e = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const a = [Math.random(), Math.random(), Math.random()], s = Math.random(); for (let k = 0; k < 2; k++) { p.set(a, i * 6 + k * 3); e.set([k, s], i * 4 + k * 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 2));
    this.mesh = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U }, vertexShader: `attribute vec2 e; uniform float uTime, uRain, uLevel; varying float vA; void main(){ vec3 box = vec3(26.0, 17.0, 26.0), fall = vec3(1.6, -17.0 - 5.0 * e.y, 0.9), p = position * box + fall * uTime; p = mod(p - cameraPosition, box) - box * 0.5 + cameraPosition - fall * e.x * 0.026; vec4 m = viewMatrix * vec4(p, 1.0); vA = step(e.y, uRain) * smoothstep(0.6, 2.5, -m.z) * (1.0 - smoothstep(8.0, 13.0, -m.z)) * step(uLevel, p.y) * (0.35 + 0.65 * e.x); gl_Position = projectionMatrix * m; }`, fragmentShader: 'uniform vec3 uSkyBot; varying float vA; void main(){ gl_FragColor = vec4(uSkyBot * 1.15 + 0.03, vA * 0.34); }' }));
    this.mesh.frustumCulled = false; this.mesh.layers.set(1); this.mesh.renderOrder = 12; scene.add(this.mesh);
  }
  update() { this.mesh.visible = U.uRain.value > 0.03 && U.uUnder.value < 0.5; }
}

// A far, thin fork of lightning behind the trees, drawn anew each time. Most of it is only a glow in the clouds.
export class Bolt {
  constructor(scene) {
    this.n = 96; this.p = new Float32Array(this.n * 18); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xcfdcff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 2; scene.add(this.mesh); this.last = 9;
  }
  draw(camera) {
    this.p.fill(0); let k = 0; const f = camera.getWorldDirection(V(0, 0, 0)), a = Math.atan2(f.x, f.z) + (Math.random() - 0.5) * 1.5, piece = (x, y, x2, y2, w) => { if (k < this.n) this.p.set([x - w, y, 0, x + w, y, 0, x2 + w, y2, 0, x - w, y, 0, x2 + w, y2, 0, x2 - w, y2, 0], k++ * 18); };
    const run = (x, y, end, step, lean, w) => { while (y > end) { const x2 = x + (Math.random() - 0.5) * step * 1.5 + lean * step, y2 = y - step * (0.5 + Math.random() * 0.8); piece(x, y, x2, y2, w); x = x2; y = y2; if (w > 0.6 && Math.random() < 0.13) run(x, y, y - 40 - Math.random() * 70, step * 0.7, (Math.random() < 0.5 ? -1 : 1) * 0.9, w * 0.45); } };
    run(0, 330, 0, 9, (Math.random() - 0.5) * 0.5, 0.9); this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.position.set(camera.position.x + Math.sin(a) * 640, 0, camera.position.z + Math.cos(a) * 640); this.mesh.rotation.y = a + Math.PI;
  }
  update(t, light, camera) { if (t < this.last && light >= 0) this.draw(camera); this.last = t; this.mesh.visible = light > 0.02 && t > 0.4; this.mesh.material.opacity = Math.min(1, light * 1.3); }
}

const CALLED = { roadBridge: 'bridge', hangingBridge: 'hanging', football: 'goal', drain: 'factory', ghat: 'boat', stream: 'posts' }, MAKE = { roadBridge, hangingBridge, ghat, temple, mosque, football, factory, drain, home, farm, stream };
// what stands on the banks, one thing at a time
export function* buildPlaces(world, list, up = false) { const S = world.solid; for (const p of list) if (p.build) { S.name = CALLED[p.build] || p.build; MAKE[p.build](world, p.z, p); yield; } S.name = 'posts'; posts(world, up); S.name = 'house'; }
export function* buildShore(world) {
  yield* buildPlaces(world, PLACES); buildIslet(world); yield;
  world.mateAt = V(world.nest.x + 0.62, 2.336, 0.1); world.perches.push({ pos: V(world.nest.x + 0.61, 2.29, 0.64), r: 0.95, kind: 'branch', mate: true }); world.board = new TeamBoard(world); world.rain = new Rain(world.scene); world.bolt = new Bolt(world.scene);
}
