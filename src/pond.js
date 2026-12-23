// What stands at the fish farm and at the paddy stream. Who lives there and what they do is in farm.js.
import * as THREE from 'three';
import { TAU, lerp, mulberry32 } from './util.js';
import { surface } from './materials.js';
import { terrainH } from './world.js';
import { rail } from './perches.js';
import { Yard, wall } from './factory.js';
import { cottage } from './kerala.js';
import { POND, RUN, bend, spot } from './dug.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h);
const at = (x, y, z, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1));

// "Fishing is not allowed here", painted by hand. It is meant for people.
function sign() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), rng = mulberry32(12), F = '"Noto Sans Malayalam", "Malayalam Sangam MN", "Manjari", "Nirmala UI", sans-serif'; g.fillStyle = '#e9e4d2'; g.fillRect(0, 0, 1024, 512); g.strokeStyle = '#a8281c'; g.lineWidth = 16; g.strokeRect(22, 22, 980, 468);
  const t = (s, y, px, col, w = 800) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; do { g.font = `${w} ${px}px ${F}`; px -= 4; } while (g.measureText(s).width > 900); g.fillText(s, 512, y); }; t('ഇവിടെ മീൻ', 130, 132, '#a8281c'); t('പിടിക്കാൻ പാടില്ല', 278, 132, '#a8281c'); t('No fishing here', 414, 62, '#2a2a30', 700);
  for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(${90 + rng() * 60},${70 + rng() * 40},${40 + rng() * 30},${rng() * 0.16})`; const x = rng() * 1024, y = rng() * 512; g.fillRect(x, y, 1 + rng() * 5, 2 + rng() * 46 * (y < 60 || rng() < 0.2 ? 1 : 0.15)); } for (const [x, y] of [[60, 60], [964, 60], [60, 452], [964, 452]]) { const q = g.createRadialGradient(x, y, 2, x, y, 34); q.addColorStop(0, 'rgba(70,36,16,0.95)'); q.addColorStop(0.25, 'rgba(120,64,30,0.6)'); q.addColorStop(1, 'rgba(120,64,30,0)'); g.fillStyle = q; g.fillRect(x - 40, y - 40, 80, 80); }
  const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 8; return m;
}

export function farm(world, z, P) {
  const s = P.side, k = new Yard(world), X = (d, dz = 0) => spot(P, d, dz).x, H = (d, dz) => terrainH(X(d, dz), z + dz), rng = mulberry32(417), yard = Math.max(H(32, 0), 1.5) + 0.25;
  const { L } = cottage(world, k, X(32), yard, z, s, 5311), F = X(32) - s * 2.6, step = Math.max(H(26.6, -L * 0.08), 0.9);
  for (let i = 0; i < 3; i++) k.brick.push({ geo: wall(0.42, 0.9, 1.7), color: C(0xf4e8dc), matrix: at(X(27.1 - i * 0.4), lerp(yard, step, (i + 1) / 4) - 0.45, z - L * 0.08) }); // steps up to the veranda
  // the board, on the bund, readable from the river and from the pond
  { const d = 4.2, dz = -2.4, x = X(d, dz), y = H(d, dz), w = 2.5, h = 1.25, m = surface({ map: sign(), roughness: 0.6, detail: 0.08, scale: 3 }); for (const e of [-1, 1]) k.rod(V(x, y - 0.8, z + dz + e * 0.95), V(x, y + 2.42, z + dz + e * 0.95), 0.055, 0.05, 0x6f6a62, 8); k.box(0.13, h + 0.04, w + 0.04, x, y + 1.75, z + dz, 0x8d8a80); for (const e of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.position.set(x + e * 0.068, y + 1.75, z + dz); q.rotation.y = e * Math.PI / 2; q.castShadow = q.receiveShadow = true; world.scene.add(q); } rail(world, [V(x, y + 1.75 + h / 2 + 0.03, z + dz - w / 2 + 0.05), V(x, y + 1.75 + h / 2 + 0.03, z + dz + w / 2 - 0.05)]); world.farmBoard = V(x, y + 1.75, z + dz); }
  // where he sits: four poles and a roof of plaited coconut leaves
  const sd = 21.2, sz = 4, sx = X(sd, sz), sy = H(sd, sz), R = 1.35; for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod(V(sx + a * R, sy - 0.6, z + sz + b * R), V(sx + a * R, sy + (a === s ? 2.05 : 2.45), z + sz + b * R), 0.05, 0.042, 0x8a7046, 7);
  for (let r = 0; r < 5; r++) for (let i = 0; i < 30; i++) { const u = (r - 2) * 0.66, tone = [0x9a8052, 0x86693f, 0xae9362, 0x75603c][Math.floor(rng() * 4)]; const g = new THREE.BoxGeometry(1.0, 0.018, 0.09 + rng() * 0.04); g.deleteAttribute('uv'); k.paint.push({ geo: g, color: C(tone), matrix: at(sx + s * (u + (rng() - 0.5) * 0.12), sy + 2.33 - u * 0.147 + (i % 2) * 0.016 + (4 - r) * 0.008, z + sz + (i / 29 - 0.5) * 3.5, (rng() - 0.5) * 0.16, 0, -s * 0.145) }); } rail(world, [V(sx - s * 1.6, sy + 2.62, z + sz - 1.6), V(sx - s * 1.6, sy + 2.62, z + sz + 1.6)]);
  k.box(0.36, 0.05, 0.36, sx, sy + 0.24, z + sz, 0x7d5a36); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(0.05, 0.24, 0.05, sx + a * 0.14, sy + 0.12, z + sz + b * 0.14, 0x6a4a2c); // his stool
  k.rod(V(sx + 0.2, sy, z + sz + 0.85), V(sx + 0.2, sy + 0.32, z + sz + 0.85), 0.13, 0.17, 0x3f74a0, 18, true); k.rod(V(sx + 0.2, sy + 0.2, z + sz + 0.85), V(sx + 0.2, sy + 0.22, z + sz + 0.85), 0.15, 0.15, 0x7a5c34, 18); k.box(0.42, 0.62, 0.3, sx + s * 0.6, sy + 0.3, z + sz - 0.95, 0xa89a74, 0.4); // a pail of feed, and the sack it came from
  // a pipe that keeps the water fresh, and poles with a cord along the river side
  { const a = V(X(19.6, -5), H(20.4, -5) + 0.35, z - 5), b = V(X(17.9, -5), a.y - 0.04, z - 5); k.rod(V(X(26, -5), a.y + 0.05, z - 5), b, 0.06, 0.06, 0xb9bcb8, 10); world.farmPipe = b; rail(world, [a.clone().setY(a.y + 0.07), b.clone().setY(b.y + 0.07)]); }
  { const tops = [-7.5, -4.6, 0.4, 3.6, 7.2].map((dz) => { const x = X(4.4, dz), y = H(4.4, dz); k.rod(V(x, y - 0.7, z + dz), V(x + rng() * 0.05, y + 1.05, z + dz), 0.036, 0.03, 0x9a8654, 6); return V(x, y + 0.98, z + dz); }); for (let i = 0; i + 1 < tops.length; i++) { if (i === 1) continue; k.rod(tops[i], tops[i + 1], 0.009, 0.009, 0xb8a878, 4); rail(world, [tops[i], tops[i + 1]], 0.012); } }
  k.done();
  world.farm = { side: s, z, mid: V(X(POND.d), 0, z), seat: V(sx, sy, z + sz), door: V(F, yard, z - L * 0.08), way: [V(sx, sy, z + sz), V(X(24.4, 1.6), H(24.4, 1.6), z + 1.6), V(X(26.0, -L * 0.08), H(26.0, -L * 0.08), z - L * 0.08), V(X(27.6), yard + 0.07, z - L * 0.08), V(F + s * 0.35, yard + 0.07, z - L * 0.08)] };
}

export function stream(world, z, P) {
  const s = P.side, k = new Yard(world), rng = mulberry32(88), X = (d, dz) => spot(P, d, dz).x, H = (d, dz) => terrainH(X(d, dz), z + dz);
  for (const e of [-1, 1]) for (let i = 0; i < 11; i++) { const d = lerp(RUN.end + 0.7, RUN.top + 1.0, i / 10), dz = bend(d) + e * (0.80 + rng() * 0.08), top = H(d, bend(d)) + 0.30 + rng() * 0.12, h = 0.95; k.brick.push({ geo: wall(0.56 + rng() * 0.05, h, 0.44 + rng() * 0.08), color: C(0xffffff).multiplyScalar(1.25 + rng() * 0.6), matrix: at(X(d, dz), top - h / 2, z + dz, (rng() - 0.5) * 0.16, (rng() - 0.5) * 0.05, (rng() - 0.5) * 0.05) }); } // laterite blocks laid in steps beside the fall
  { const d = 14, w = 3.6, dz = bend(d), y = Math.max(H(d, dz - w), H(d, dz + w)) + 0.12, x = X(d, dz); for (const o of [-0.16, 0.16]) k.rod(V(x + o, y, z + dz - w - 0.6), V(x + o, y + 0.04, z + dz + w + 0.6), 0.13, 0.10, o > 0 ? 0x7d6448 : 0x6d573e, 9); rail(world, [V(x, y + 0.14, z + dz - w - 0.4), V(x, y + 0.15, z + dz + w + 0.4)]); } // two palm trunks for a footbridge
  k.done(); world.stream = { side: s, z };
}
