// Kerala set dressing: cheena vala, bananas and mangroves.
// Each function adds itself to world.scene and, where it makes sense, to world.perches.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { TAU, noise2, mulberry32 } from './util.js';
import { RIVER, channelCenter, channelHalf, gorge } from './river.js';
import { simpler } from './simpler.js';
import { surface } from './materials.js';
import { terrainH, merge } from './world.js';
import { limb } from './flora.js';
import { T, M } from './assets.js';
import { rail, railLimb, grove } from './perches.js';

const W = CONFIG.world;
const UP = new THREE.Vector3(0, 1, 0);
const wood = (extra = {}) => surface({ vertexColors: true, detail: 0.5, scale: 5, ...extra });
const show = (world, mesh) => { mesh.castShadow = mesh.receiveShadow = true; world.scene.add(mesh); return mesh; };

// A pole between two points, ready for merge().
function pole(a, b, r0, r1, color) {
  const dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
  const geo = new THREE.CylinderGeometry(r1, r0, len, 6);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  return { geo, color: new THREE.Color(color), matrix: new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)) };
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- Chinese fishing nets (cheena vala)
export function buildNets(world) {
  world.nets = [];
  for (const [z, ph] of [[-118, 0], [-142, 2.1], [172, 4]]) {
    const x = channelCenter(z) + channelHalf(z) - 3;
    const g = new THREE.Group(); g.position.set(x, 1.2, z);
    const brown = 0x5a4632;
    const frame = [pole(V(-1, 0, -2.6), V(3, 0, -2.6), 0.12, 0.12, brown), pole(V(-1, 0, 2.6), V(3, 0, 2.6), 0.12, 0.12, brown), pole(V(-1, 0, -2.8), V(-1, 0, 2.8), 0.12, 0.12, brown)];
    for (const px of [-1, 3]) for (const pz of [-2.6, 2.6]) frame.push(pole(V(px, -4, pz), V(px, 0.2, pz), 0.13, 0.11, brown));
    world.solid.parts(frame, 'net', g.position); g.add(new THREE.Mesh(merge(frame), wood()));

    // everything that tips: two booms, the back-stay, four bowed ribs and the net
    const arm = new THREE.Group(); arm.position.set(-1, 0.1, 0);
    const tip = V(-7, 8, 0), back = V(5, 6.5, 0), parts = [
      pole(V(0, 0, -2.4), tip, 0.14, 0.08, brown), pole(V(0, 0, 2.4), tip, 0.14, 0.08, brown),
      pole(V(0, 0, -1.6), back, 0.1, 0.06, brown), pole(V(0, 0, 1.6), back, 0.1, 0.06, brown), pole(back, tip, 0.03, 0.03, 0x9a8a68)];
    const corners = [V(-12, 1.6, -5), V(-12, 1.6, 5), V(-2.5, 1.6, 5), V(-2.5, 1.6, -5)];
    for (const c of corners) {
      const knee = V((tip.x + c.x) / 2 + (c.x - tip.x) * 0.22, 6.4, c.z * 0.72);
      parts.push(pole(tip, knee, 0.07, 0.05, brown), pole(knee, c, 0.05, 0.03, brown));
    }
    for (let i = 0; i < 3; i++) { // stone counterweights
      const y = 4.6 - i * 1.1;
      parts.push(pole(V(back.x, back.y, 0), V(back.x, y, 0), 0.02, 0.02, 0x9a8a68));
      parts.push({ geo: new THREE.SphereGeometry(0.32, 7, 5), color: new THREE.Color(0x77736a), matrix: new THREE.Matrix4().makeTranslation(back.x, y, 0) });
    }
    arm.add(new THREE.Mesh(merge(parts), wood()));
    const net = new THREE.PlaneGeometry(9.5, 10, 16, 16); net.rotateX(-Math.PI / 2);
    const p = net.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / 4.75, v = p.getZ(i) / 5;
      p.setY(i, -1.9 * (1 - u * u) * (1 - v * v));
    }
    for (const s of [-1, 1]) { rail(world, [V(0, 0, s * 2.4), V(tip.x / 2, tip.y / 2, s * 1.2), tip], 0.1, { frame: arm }); rail(world, [V(0, 0, s * 1.6), back], 0.08, { frame: arm }); } rail(world, [back, tip], 0.03, { frame: arm });
    for (const c of corners) { const knee = V((tip.x + c.x) / 2 + (c.x - tip.x) * 0.22, 6.4, c.z * 0.72); rail(world, [tip, knee], 0.06, { frame: arm }); }
    for (const s of [-1, 1]) rail(world, [V(x - 1, 1.2, z + s * 2.6), V(x + 3, 1.2, z + s * 2.6)], 0.12); rail(world, [V(x - 1, 1.2, z - 2.8), V(x - 1, 1.2, z + 2.8)], 0.12);
    const mesh = new THREE.Mesh(net, new THREE.MeshBasicMaterial({ color: 0x5f6d66, wireframe: true, transparent: true, opacity: 0.45 }));
    mesh.position.set(-7.25, 1.6, 0); arm.add(mesh);
    g.add(arm); world.scene.add(g); world.solid.mover(arm, 'net', true);
    world.nets.push({ arm, ph });
    world.perches.push({ pos: V(x + 3, 1.42, z - 2.6), r: 1.2, kind: 'branch' });
  }
}
// dip, wait, haul up, wait
export function updateNets(world) {
  for (const n of world.nets) {
    const s = Math.sin(world.time * 0.16 + n.ph);
    n.arm.rotation.z = 0.02 + 0.2 * Math.max(-1, Math.min(1, s * 1.8));
  }
}

// ---------------------------------------------------------------- bananas
export function buildBananas(world) {
  const rng = world.rng, parts = [pole(V(0, 0, 0), V(0, 2.2, 0), 0.17, 0.12, 0x8a9a4a)];
  for (let i = 0; i < 8; i++) {
    const L = 2 + rng() * 0.7, segs = 5, pos = [];
    const at = (u) => [u * L, 1.0 * u - 1.35 * u * u, 0.34 * Math.sin(Math.PI * Math.min(1, u * 0.93 + 0.06))];
    for (let s = 0; s < segs; s++) {
      const [x0, y0, w0] = at(s / segs), [x1, y1, w1] = at((s + 1) / segs);
      pos.push(x0, y0, -w0, x0, y0, w0, x1, y1, -w1, x0, y0, w0, x1, y1, w1, x1, y1, -w1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
    const matrix = new THREE.Matrix4().makeTranslation(0, 2.1, 0).multiply(new THREE.Matrix4().makeRotationY(i / 8 * TAU + rng() * 0.4)).multiply(new THREE.Matrix4().makeRotationZ(rng() * 0.6));
    parts.push({ geo, color: new THREE.Color(i % 2 ? 0x4d7f22 : 0x6a9a30), matrix });
  }
  const spots = [];
  for (let i = 0; i < 16; i++) spots.push([W.wallX - 7 - rng() * 14, (rng() - 0.5) * 50]);
  for (let i = 0; i < 14; i++) spots.push([channelCenter(90) + channelHalf(90) + 24 + rng() * 22, 78 + rng() * 26]);
  const mesh = new THREE.InstancedMesh(merge(parts), surface({ mode: 'leaf', vertexColors: true, side: THREE.DoubleSide, roughness: 0.45, wind: 0.004 }), spots.length); mesh.castShadow = mesh.receiveShadow = true;
  const d = new THREE.Object3D();
  spots.forEach(([x, z], i) => {
    d.position.set(x, terrainH(x, z) - 0.1, z); d.rotation.set(0, rng() * TAU, 0); d.scale.setScalar(0.8 + rng() * 0.6);
    d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
  });
  world.solid.stand(spots.map(([x, z], i) => { mesh.getMatrixAt(i, d.matrix); d.matrix.decompose(d.position, d.quaternion, d.scale); return { x, z, y: d.position.y, s: d.scale.x }; }), { limbs: [{ p: [V(0, 0, 0), V(0, 2.2, 0)], r0: 0.17, r1: 0.12 }], name: 'palm' }); world.scene.add(mesh);
}

// ---------------------------------------------------------------- mangroves: prop roots and a branch over the water
export const MANGROVES = [[44, -1], [-46, -1], [-190, -1], [215, -1], [75, 1], [-230, 1], [265, 1], [-520, -1]];
export function buildMangroves(world) {
  const rng = world.rng, parts = [];
  for (const [z, side] of MANGROVES) {
    const x = channelCenter(z) + side * (channelHalf(z) - 2.5);
    const add = (pts, r0, r1, seg = 8) => parts.push({ geo: limb(pts, r0, r1, seg, 7), color: new THREE.Color(1, 1, 1) });
    for (let i = 0; i < 13; i++) {
      const a = i / 13 * TAU + rng() * 0.4, r = 1.2 + rng() * 1.4, fx = x + Math.cos(a) * r, fz = z + Math.sin(a) * r;
      add([V(x, 1.4 + rng() * 0.9, z), V(x + Math.cos(a) * r * 0.6, 1.3 + rng() * 0.3, z + Math.sin(a) * r * 0.6), V(fx, terrainH(fx, fz) - 0.3, fz)], 0.08, 0.045);
    }
    add([V(x, 1.2, z), V(x + side * 0.3, 3, z + 0.2), V(x + side * 1.2, 5.4, z + 0.3)], 0.24, 0.09);
    add([V(x, 2.6, z), V(x - side * 1.6, 3.3, z + 0.2), V(x - side * 3.4, 3.5, z + 0.48), V(x - side * 4.6, 3.9, z + 0.7)], 0.13, 0.03, 10);
    railLimb(world, [V(x, 2.6, z), V(x - side * 1.6, 3.3, z + 0.2), V(x - side * 3.4, 3.5, z + 0.48), V(x - side * 4.6, 3.9, z + 0.7)], 0.13, 0.03, 12);
    world.perches.push({ pos: V(x - side * 3.4, 3.5, z + 0.48), r: 1.6, kind: 'branch' });
  }
  world.solid.parts(parts, 'tree'); show(world, new THREE.Mesh(merge(parts), surface({ mode: 'bark', color: 0xb09a86, detail: 0.35, scale: 2, bump: 0.02 })));
}

// ---------------------------------------------------------------- nests of the baya weaver (thookkanam kuruvi), hung from the mangrove branches over the water
export function buildWeavers(world) {
  const rng = mulberry32(4417), parts = [], tone = (v) => new THREE.Color(0xf4ead2).lerp(new THREE.Color(0xb4c088), v * 0.7);
  // the weave: thin strips, looped and crossed, mostly running down
  const c = document.createElement('canvas'); c.width = c.height = 512; { const x = c.getContext('2d'); x.fillStyle = '#4a3c22'; x.fillRect(0, 0, 512, 512); x.lineCap = 'round'; for (let i = 0; i < 5200; i++) { const k = i / 5200, a = (rng() < 0.72 ? Math.PI / 2 + (rng() - 0.5) * 0.9 : (rng() - 0.5) * 1.3), l = 26 + rng() * 70, px = rng() * 512, py = rng() * 512, t = 70 + k * 95 + rng() * 45, g = rng() < 0.25 ? 14 : 0; x.lineWidth = 1.1 + rng() * 2.1; x.strokeStyle = `rgb(${t - g},${t * 0.86 | 0},${t * 0.62 | 0})`; for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { if (px + ox < -110 || px + ox > 622 || py + oy < -110 || py + oy > 622) continue; x.beginPath(); x.moveTo(px + ox, py + oy); x.quadraticCurveTo(px + ox + Math.cos(a) * l / 2 + (rng() - 0.5) * 12, py + oy + Math.sin(a) * l / 2, px + ox + Math.cos(a) * l, py + oy + Math.sin(a) * l); x.stroke(); } } }
  const weave = new THREE.CanvasTexture(c); weave.colorSpace = THREE.SRGBColorSpace; weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.anisotropy = 8;
  const woven = (len) => { // a flask of grass strips: neck, round belly, and the long entrance tube hanging to one side
    const body = new THREE.LatheGeometry([[0.012, 0], [0.05, -0.05], [0.10, -0.16], [0.19, -0.32], [0.235, -0.47], [0.21, -0.62], [0.12, -0.72], [0.02, -0.745]].map(([r, y]) => new THREE.Vector2(r, y)), 18), tube = new THREE.CylinderGeometry(0.095, 0.072, len, 12, 5, true).translate(0.10, -0.62 - len / 2, 0); for (const [g, u, v] of [[body, 3, 1.7], [tube, 1.2, len * 2]]) { const q = g.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, q.getX(i) * u, q.getY(i) * v); }
    for (const g of [body, tube]) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const n = noise2(p.getX(i) * 31 + p.getZ(i) * 17, p.getY(i) * 26) * 0.022, l = Math.hypot(p.getX(i), p.getZ(i)) || 1; p.setX(i, p.getX(i) + p.getX(i) / l * n); p.setZ(i, p.getZ(i) + p.getZ(i) / l * n); } g.computeVertexNormals(); }
    const loose = []; for (let i = 0; i < 110; i++) { const a = rng() * TAU, y = -0.12 - rng() * (0.6 + len), r = y < -0.7 ? 0.08 : 0.2 * Math.sin(Math.min(1, (-y - 0.02) / 0.47) * 1.5), x = (y < -0.7 ? 0.10 : 0) + Math.cos(a) * r, z = Math.sin(a) * r; loose.push(pole(V(x, y, z), V(x + Math.cos(a) * (0.015 + rng() * 0.05), y - 0.05 - rng() * 0.12, z + Math.sin(a) * (0.015 + rng() * 0.05)), 0.0028, 0.0008, 0xffffff)); } return [body, tube, loose];
  };
  for (const [z, side] of MANGROVES) {
    const x = channelCenter(z) + side * (channelHalf(z) - 2.5), branch = new THREE.CatmullRomCurve3([V(x, 2.6, z), V(x - side * 1.6, 3.3, z + 0.2), V(x - side * 3.4, 3.5, z + 0.48), V(x - side * 4.6, 3.9, z + 0.7)]);
    for (const u of [0.55, 0.72, 0.84, 0.965]) {
      const at = branch.getPointAt(u), hang = 0.45 + rng() * 1.15, s = 0.95 + rng() * 0.35, len = 0.22 + rng() * 0.38, c = tone(rng()), [body, tube, loose] = woven(len), m = new THREE.Matrix4().makeTranslation(at.x, at.y - hang, at.z).multiply(new THREE.Matrix4().makeRotationY(rng() * TAU)).multiply(new THREE.Matrix4().makeScale(s, s, s));
      parts.push(pole(at, V(at.x, at.y - hang - 0.02, at.z), 0.008, 0.013, 0xd8cdb0)); const nest = [{ geo: body, color: c, matrix: m }, { geo: tube, color: c.clone().multiplyScalar(0.88), matrix: m }]; world.solid.parts(nest, 'nests'); parts.push(...nest); for (const l of loose) parts.push({ ...l, matrix: m.clone().multiply(l.matrix) });
    }
  }
  show(world, new THREE.Mesh(merge(parts), surface({ map: weave, bumpMap: weave, bumpScale: 1.4, vertexColors: true, side: THREE.DoubleSide, detail: 0.3, scale: 42, bump: 0.002, roughness: 0.95 })));
}

// ---------------------------------------------------------------- fallen giants, root plate and all
export function buildLogs(world) {
  const rng = world.rng, parts = [];
  for (const [z, side, reach] of [[395, -1, 19], [262, 1, 13], [-330, -1, 17], [-34, 1, 12], [560, 1, 15]]) {
    const h = channelHalf(z), c = channelCenter(z), x0 = c + side * (h + 3.5), x1 = c + side * (h - reach), y0 = Math.max(terrainH(x0, z), 0.5) + 0.7, y1 = z === 395 ? 2.5 : 0.75;
    const g = limb([V(x0, y0, z), V((x0 * 2 + x1) / 3, y0 * 0.6 + y1 * 0.4 + 0.2, z + 0.7), V((x0 + x1 * 2) / 3, y1 + 0.25, z + 1.3), V(x1, y1 - 0.2, z + 2.6)], 0.72, 0.42, 60, 26), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = noise2(p.getX(i) * 9, p.getY(i) * 60 + p.getZ(i) * 60) * 0.09; p.setY(i, p.getY(i) + k); p.setZ(i, p.getZ(i) + k * 0.6); }
    g.computeVertexNormals(); parts.push({ geo: g, color: new THREE.Color(1, 1, 1) });
    for (let i = 0; i < 34; i++) { // the torn-up roots
      const a = rng() * TAU, L = 0.9 + rng() * 1.4, dx = side * (0.1 + rng() * 0.8);
      parts.push({ geo: limb([V(x0 - side * 0.3, y0, z), V(x0 + dx * 0.6, y0 + Math.sin(a) * L * 0.55, z + Math.cos(a) * L * 0.55), V(x0 + dx + (rng() - 0.5) * 0.6, y0 + Math.sin(a + 0.4) * L, z + Math.cos(a + 0.4) * L)], 0.12, 0.015, 6, 5), color: new THREE.Color(0.75, 0.65, 0.55) });
    }
    for (let i = 0; i < 5; i++) { const t = 0.35 + rng() * 0.6, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, a = rng() * 2 - 1; parts.push({ geo: limb([V(x, y + 0.2, z + t * 2), V(x + a, y + 1.1, z + t * 2 + a), V(x + a * 1.3, y + 1.9 + rng(), z + t * 2 + a * 1.8)], 0.08, 0.015, 5, 5), color: new THREE.Color(0.9, 0.9, 0.9) }); }
    railLimb(world, [V(x0, y0, z), V((x0 * 2 + x1) / 3, y0 * 0.6 + y1 * 0.4 + 0.2, z + 0.7), V((x0 + x1 * 2) / 3, y1 + 0.25, z + 1.3), V(x1, y1 - 0.2, z + 2.6)], 0.72, 0.42, 20);
    world.perches.push({ pos: V(x0 + (x1 - x0) * 0.72, y1 + 0.62, z + 1.6), r: 1.5, kind: 'branch' });
  }
  world.solid.parts(parts, 'log'); show(world, new THREE.Mesh(merge(parts), surface({ mode: 'bark', color: 0xc0a78c, detail: 0.4, scale: 1.4, bump: 0.05 })));
}

// ---------------------------------------------------------------- scanned stone and dead wood: boulders on every shore, big stones in the gorges
export function buildRocks(world, scatter, Field, up = false) { // up: a stretch above the home river, see upper.js
  const rng = up ? mulberry32(5519 + up.seed) : world.rng, half = up ? (up.to - up.from) / 2 : RIVER.length / 2, mid = up ? (up.from + up.to) / 2 : 0, S = world.stoneSkins = world.stoneSkins || {}, lists = [[], [], [], [], [], []], skin = (n, extra = {}) => S[n] = S[n] || surface({ mode: 'rock', map: T[n], normalMap: T[`${n}_n`], detail: 0.12, scale: 1.4, bump: 0.01, ...extra });
  const bank = (z, side) => side < 0 && Math.abs(z) < W.wallZ + 3;
  for (let i = 0; i < 4200; i++) {
    const z = mid + (rng() * 2 - 1) * half, g = gorge(z), side = rng() < 0.5 ? -1 : 1; if (rng() > 0.16 + g * 0.25 || bank(z, side)) continue;
    const d = g > 0.3 ? -3.4 + rng() * 2.8 : -2.6 + rng() * 4, x = channelCenter(z) + side * (channelHalf(z) + d), s = (0.25 + Math.pow(rng(), 2.6) * 1.5) * (1 + g * 0.6);
    lists[i % 6].push({ x, z, y: terrainH(x, z) - s * 0.12, s: s / M[`rock${i % 6}`].size, rot: rng() * TAU, tilt: (rng() - 0.5) * 0.5 });
  }
  const far = (g, mat, l, near, parts, to) => new Field(world, l, [{ to: near, parts: [{ geo: g, mat, shadow: true }] }, { to, parts: [{ geo: simpler(g, parts), mat, shadow: true }] }]); // far ones, and all of them in the mirror, in a simpler form
  const m = skin('rocks', { color: 0xe6e0d4 }); lists.forEach((l, i) => far(M[`rock${i}`], m, l, 20, 11, 130));
  // Big stones at the foot of the gorge walls. The walls themselves are terrain.
  const ledge = [[], [], [], [], [], []];
  for (let z = up ? up.ledge[0] : -470; z < (up ? up.ledge[1] : 420); z += 4.5) { const g = gorge(z); if (g < 0.35) continue; for (const side of [-1, 1]) { if (rng() < 0.35) continue; const k = Math.floor(rng() * 6), s = 1.6 + rng() * 2.2, d = -2.6 + rng() * 2, x = channelCenter(z) + side * (channelHalf(z) + d); if (terrainH(x, z) > 0.5) continue; ledge[k].push({ x, z: z + rng() * 3, y: terrainH(x, z) - s * 0.3, s: s / M[`rock${k}`].size, rot: rng() * TAU, tilt: (rng() - 0.5) * 0.3 }); } }
  ledge.forEach((l, k) => far(M[`rock${k}`], m, l, 45, 14, 200));
  for (const set of [lists, ledge]) set.forEach((l, k) => world.solid.stand(l, { geo: M[`rock${k}`], name: 'rock', keep: (it) => it.s * M[`rock${k}`].size > 0.5 }));
  for (const set of [lists, ledge]) set.forEach((l, k) => { const g = M[`rock${k}`], p = g.attributes.position; let top = 0; for (let i = 1; i < p.count; i++) if (p.getY(i) > p.getY(top)) top = i; grove(world, l, [[V(p.getX(top), p.getY(top), p.getZ(top))]], (it) => it.s * g.size > 0.7); }); // on top of the bigger stones
  const drift = [], roots = [];
  for (let i = 0; i < 150; i++) { const z = mid + (rng() * 2 - 1) * half, side = rng() < 0.5 ? -1 : 1; if (bank(z, side) || gorge(z) > 0.4) continue; const x = channelCenter(z) + side * (channelHalf(z) + rng() * 2.4 - 1.2); drift.push({ x, z, y: terrainH(x, z) + 0.05, s: 0.5 + rng() * 0.8, rot: rng() * TAU, tilt: (rng() - 0.5) * 0.2 }); }
  for (let i = 0; i < 130; i++) { const z = mid + (rng() * 2 - 1) * half, side = rng() < 0.5 ? -1 : 1; if (bank(z, side)) continue; const x = channelCenter(z) + side * (channelHalf(z) + 0.8 + rng() * 5); roots.push({ x, z, y: terrainH(x, z) - 0.15, s: (1.4 + rng() * 1.6) / M.roots.size, rot: rng() * TAU }); }
  world.solid.stand(roots, { geo: M.roots, name: 'log' }); world.solid.stand(drift, { geo: M.driftwood, name: 'log' });
  far(M.driftwood, skin('driftwood'), drift, 14, 48, 90); far(M.roots, skin('roots'), roots, 16, 30, 70);
}

// ---------------------------------------------------------------- a tiled-roof house behind the paddy
export function buildHouse(world) {
  const z = 90, x = channelCenter(z) + channelHalf(z) + 34, y = terrainH(x, z), parts = [], box = (w, h, d, px, py, pz, c) => parts.push({ geo: new THREE.BoxGeometry(w, h, d), color: new THREE.Color(c), matrix: new THREE.Matrix4().makeTranslation(px, py, pz) });
  box(9, 3.4, 6.5, 0, 1.6, 0, 0xd8cdb2); box(9.8, 0.5, 9.4, 0, 0.1, 0, 0x7a4a38);
  for (let i = 0; i < 5; i++) box(0.22, 2.8, 0.22, -4.5, 1.6, -4 + i * 2, 0x5a3a26);
  for (const pz of [-2, 0.2, 2.1]) box(0.1, pz === 0.2 ? 2.2 : 1.1, 1, -4.52, pz === 0.2 ? 1.3 : 1.8, pz, 0x2e2018);
  world.solid.parts(parts, 'house', V(x, y, z)); show(world, new THREE.Mesh(merge(parts), surface({ vertexColors: true, detail: 0.2, scale: 1.5 }))).position.set(x, y, z);
  const roof = [];
  for (const s of [-1, 1]) for (let r = 0; r < 11; r++) { const u = r / 11, g = new THREE.BoxGeometry(0.62, 0.1, 10.6 - u * 1.2); roof.push({ geo: g, color: new THREE.Color(r % 2 ? 0x8a4028 : 0x9a4a30), matrix: new THREE.Matrix4().makeTranslation(s * (5.6 - u * 5.5), 3.1 + u * 2.7 + 0.05 * (r % 2), 0).multiply(new THREE.Matrix4().makeRotationZ(-s * 0.42)) }); }
  world.solid.parts(roof, 'house', V(x, y, z)); show(world, new THREE.Mesh(merge(roof), surface({ vertexColors: true, detail: 0.6, scale: 7, bump: 0.05 }))).position.set(x, y, z);
  rail(world, [V(x, y + 5.86, z - 4.6), V(x, y + 5.86, z + 4.6)]); world.houseLight = new THREE.PointLight(0xffb060, 0, 30, 1.6); world.houseLight.position.set(x - 5.5, y + 2.2, z); world.scene.add(world.houseLight);
}
