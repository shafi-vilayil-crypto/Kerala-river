// Terrain, sky, sun, day cycle and the nest bank. The river's shape comes from river.js.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { TAU, clamp, lerp, smoothstep, mulberry32, noise2 } from './util.js';
import { SANDBARS } from './places.js';
import { RIVER, channelCenter, channelHalf, gorge, forest } from './river.js';
import { U, NOISE, HAZE, surface } from './materials.js';
import { waveH } from './water.js';
import { plant, updateFields, scatter, Field, limb } from './flora.js';
import { chickDown } from './plumage.js';
import { twigGeometry, leafGeometry } from './twigs.js';
import { T, M } from './assets.js';
import { buildShore } from './shore.js';
import { buildHouseboat } from './kerala.js';
import { dig, covered, PATCHES } from './dug.js';
import { ISLET, LAKES } from './places.js';
import { railLimb } from './perches.js';
import { muddy, level } from './paddy.js';
import { buildRice } from './rice.js';
import { bed } from './riverbed.js';
import { Solid } from './solid.js';
import { buildNets, updateNets, buildBananas, buildMangroves, buildLogs, buildRocks, buildHouse, buildWeavers } from './scenery.js';

export { channelCenter, channelHalf };
// how far the face of the nest bank stands out at this height: slumped foot, overhanging turf
export const bankX = (y, z) => CONFIG.world.wallX + 0.05 + (noise2(z * 7, y * 16) * 0.16 + noise2(z * 23, y * 40) * 0.07 + 0.35 * smoothstep(1.3, -0.6, y) + 0.22 * smoothstep(5.0, 6.3, y)) * smoothstep(0.5, 2.2, Math.hypot(y - CONFIG.world.nest.y, z - CONFIG.world.nest.z));
const W = CONFIG.world;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Ground height at (x, z). Negative under the water.
export function terrainH(x, z) {
  const h = channelHalf(z), off = x - channelCenter(z), ax = Math.abs(off);
  if (ax < h) {
    const t = ax / h, depth = clamp(h * 0.24, 4, W.depth);
    const bed = -depth * (1 - t * t) * (1 - t * t * 0.3) + noise2(x * 6, z * 6) * 0.35 * (1 - t); if (z > 850) for (const b of SANDBARS) { const q = Math.hypot((off - b.off) / b.rx, (z - b.z) / b.rz); if (q < 1.9) return Math.max(bed, 0.55 - Math.pow(q, 2.6) * 1.5 + noise2(x * 9, z * 4) * 0.14); } // sand, dry in the middle
    if (z > 1270 && z < 1390) return lerp(bed, Math.max(bed, -1.5 + noise2(x * 8, z * 7) * 0.5), smoothstep(60, 40, Math.abs(z - 1330))); // the shoal under the boulder run
    const q = Math.hypot(off - ISLET.off, (z - ISLET.z) * 0.8) / ISLET.r; if (q > 1.9) return dig(bed, ax - h, off < 0 ? -1 : 1, x, z); // the little island rises out of it
    return Math.max(bed, 1.2 - Math.pow(q, 3.2) * 2.6 + noise2(x * 5, z * 5) * 0.12);
  }
  const d = ax - h, n = noise2(x, z), g = gorge(z);
  let y = Math.min(d * 0.26, 2.4) + (n + 0.5) * 1.3 * Math.min(1, d / 9);
  if (g > 0) y = lerp(y, Math.min(d * 4.5, 10 + 5 * noise2(x * 3 + 9, z * 3)) + (noise2(x * 14, z * 9) * 1.5 + noise2(x * 5, z * 31) * 1.3) * Math.min(1, d * 0.8), g);
  const f = smoothstep(0.42, 0.95, forest(z)); y += smoothstep(lerp(150, 55, f), 400, d) * lerp(5, 70, f) * (0.8 + 0.6 * (z > 720 ? lerp(n, noise2(x * 0.42 + 30, z * 0.34), smoothstep(720, 900, z)) : n)); // flat palm country below the nest, foothills above it, in long folds on the upper river
  if (d > 60) for (const l of LAKES) if (l.side * off > 0) { const q = Math.hypot((z - l.z) / l.rz, (d - l.d) / l.rd) + noise2(x * 2.4, z * 2.4) * 0.22; if (q < 1.25) y = lerp(-1.6, y, smoothstep(0.86, 1.14, q)); } // flooded fields and backwaters
  if (off < 0 && Math.abs(z) < W.wallZ + 9) y = Math.max(y, lerp(y, W.wallTop + 0.2 + n * 0.2, 1 - smoothstep(W.wallZ - 1, W.wallZ + 9, Math.abs(z))));
  if (off > 0) y = level(y, d, z); // the paddy
  return dig(y, d, off < 0 ? -1 : 1, x, z);
}

// ---------------------------------------------------------------- day palette (linear, brighter than 1 is fine)
const C = (h, k = 1) => new THREE.Color(h).multiplyScalar(k);
const KEYS = [
  { t: 0.00, top: C(0x5a78b0, 0.6), bot: C(0xffc890, 0.95), sun: C(0xffa050), sunI: 3.0, day: 0.7, warm: 1 },
  { t: 0.07, top: C(0x4f8fd6, 0.85), bot: C(0xf6e6c8, 1.15), sun: C(0xffd9a0), sunI: 5.2, day: 1, warm: 0.7 },
  { t: 0.18, top: C(0x3a82da, 0.86), bot: C(0xdcebf4, 1.15), sun: C(0xfff0d2), sunI: 5.6, day: 1, warm: 0.35 },
  { t: 0.33, top: C(0x3a82da, 0.86), bot: C(0xe2ecee, 1.15), sun: C(0xffeac4), sunI: 5.4, day: 1, warm: 0.45 },
  { t: 0.45, top: C(0x7a9cc4, 0.8), bot: C(0xffdca0, 1.2), sun: C(0xffb868), sunI: 5.0, day: 0.95, warm: 1 },
  { t: 0.51, top: C(0x50508c, 0.4), bot: C(0xff9458, 0.75), sun: C(0xff7a38), sunI: 2.2, day: 0.5, warm: 1 },
  { t: 0.58, top: C(0x152348, 1.0), bot: C(0x34507e, 1.0), sun: C(0xa8c0ff), sunI: 2.1, day: 0.26, warm: 0 },
  { t: 0.93, top: C(0x152348, 1.0), bot: C(0x3c5484, 1.0), sun: C(0xa8c0ff), sunI: 2.1, day: 0.26, warm: 0 },
  { t: 1.00, top: C(0x5a78b0, 0.6), bot: C(0xffc890, 0.95), sun: C(0xffa050), sunI: 3.0, day: 0.7, warm: 1 },
];
const grey = new THREE.Color();
const pal = { top: new THREE.Color(), bot: new THREE.Color(), sun: new THREE.Color(), sunI: 1, day: 1, warm: 0 };
export function palette(t) {
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].t <= t) i++;
  const a = KEYS[i], b = KEYS[i + 1], u = smoothstep(a.t, b.t, t);
  for (const k of ['top', 'bot', 'sun']) pal[k].copy(a[k]).lerp(b[k], u);
  for (const k of ['sunI', 'day', 'warm']) pal[k] = lerp(a[k], b[k], u);
  return pal;
}
export function dayLabel(t) {
  if (t < 0.05) return 'Dawn'; if (t < 0.2) return 'Morning'; if (t < 0.32) return 'Noon'; if (t < 0.42) return 'Afternoon';
  if (t < 0.5) return 'Golden hour'; if (t < 0.56) return 'Dusk'; if (t < 0.95) return 'Night'; return 'Dawn';
}

// Merge geometries into one: positions, normals, colours, and uvs when every part has them.
// Corners that are alike in everything become one, so the graphics card works each out once instead of once for every
// triangle it belongs to. Nothing moves and nothing looks different.
export function weld(g) {
  const names = Object.keys(g.attributes), n = g.attributes.position.count, from = names.map((k) => g.attributes[k]); if (g.index || from.some((a) => !(a.array instanceof Float32Array) || a.isInterleavedBufferAttribute)) return g;
  const bits = from.map((a) => new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.length)), size = from.map((a) => a.itemSize), room = 2 ** Math.ceil(Math.log2(n * 2 + 1)), table = new Int32Array(room).fill(-1), first = new Uint32Array(n), idx = new Uint32Array(n); let m = 0;
  for (let i = 0; i < n; i++) {
    let h = 17; for (let a = 0; a < bits.length; a++) for (let c = 0, o = i * size[a]; c < size[a]; c++) { h = Math.imul(h ^ bits[a][o + c], 0x9e3779b1); h ^= h >>> 15; }
    for (let at = h & (room - 1); ; at = (at + 1) & (room - 1)) {
      const k = table[at]; if (k < 0) { table[at] = m; first[m] = i; idx[i] = m++; break; }
      let same = true; for (let a = 0; same && a < bits.length; a++) for (let c = 0, o = i * size[a], q = first[k] * size[a]; c < size[a]; c++) if (bits[a][o + c] !== bits[a][q + c]) { same = false; break; }
      if (same) { idx[i] = k; break; }
    }
  }
  if (m === n) return g; names.forEach((k, a) => { const out = new Float32Array(m * size[a]); for (let i = 0; i < m; i++) for (let c = 0; c < size[a]; c++) out[i * size[a] + c] = from[a].array[first[i] * size[a] + c]; g.setAttribute(k, new THREE.BufferAttribute(out, size[a])); });
  g.setIndex(new THREE.BufferAttribute(m < 65536 ? new Uint16Array(idx) : idx, 1)); return g;
}

export function merge(list) {
  const pos = [], nor = [], col = [], uv = [], hasUv = list.every((l) => l.geo.attributes.uv);
  for (const { geo, color, matrix } of list) {
    const g = geo.index ? geo.toNonIndexed() : geo; if (matrix) g.applyMatrix4(matrix);
    const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color, t = g.attributes.uv;
    for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
    for (let i = 0; i < p.length / 3; i++) { if (color) col.push(color.r, color.g, color.b); else col.push(c.getX(i), c.getY(i), c.getZ(i)); if (hasUv) uv.push(t.getX(i), t.getY(i)); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (hasUv) out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return weld(out);
}

// A big fixed mesh is cut into 100 m lengths along the river, so whatever is out of sight, out of the
// reflection or outside the shadows is skipped. The lengths share one set of points. What lies wholly under water is
// kept apart too: the mirror never sees it, and it throws no shadow.
const DEEP = -0.6; // lower than the river ever falls
export function splitUp(mesh, step = 100) {
  const g = mesh.geometry; if (!mesh.isMesh || mesh.isInstancedMesh || !mesh.frustumCulled || !g.index && !g.attributes.position || Array.isArray(mesh.material) || mesh.children.length) return;
  const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count; if (n < 9000 || mesh.position.lengthSq() > 0) return;
  const bins = new Map(), at = (i) => (ix ? ix.getX(i) : i), v = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) { const a = at(i), b = at(i + 1), c = at(i + 2), u = p.getY(a) < DEEP && p.getY(b) < DEEP && p.getY(c) < DEEP ? 1 : 0, k = Math.floor((p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3 / step / (u ? 3 : 1)) * 2 + u; let l = bins.get(k); if (!l) bins.set(k, l = []); l.push(a, b, c); }
  if (bins.size < 2) return;
  const parts = [...bins].sort((a, b) => (a[0] & 1) - (b[0] & 1)).map(([k, l]) => {
    const q = new THREE.BufferGeometry(), box = new THREE.Box3(); for (const [name, at] of Object.entries(g.attributes)) q.setAttribute(name, at);
    q.setIndex(new THREE.BufferAttribute(new Uint32Array(l), 1)); for (const i of l) box.expandByPoint(v.fromBufferAttribute(p, i)); box.expandByScalar(0.6); q.boundingBox = box; q.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); q.under = !!(k & 1); return q;
  });
  mesh.geometry = parts[0];
  for (const q of parts.slice(1)) { const m = new THREE.Mesh(q, mesh.material); m.castShadow = mesh.castShadow; m.receiveShadow = mesh.receiveShadow; m.renderOrder = mesh.renderOrder; m.layers.mask = mesh.layers.mask; if (mesh.customDepthMaterial) m.customDepthMaterial = mesh.customDepthMaterial; m.matrixAutoUpdate = false; if (q.under) { m.castShadow = false; if (m.layers.mask === 1) m.layers.set(2); } mesh.add(m); }
  if (parts[0].under && mesh.layers.mask === 1) { mesh.castShadow = false; mesh.layers.set(2); }
}

// The ground as it is drawn. Between the corners of its big triangles it can stand almost two metres away from
// terrainH, above all in the gorge, so whatever must not end up inside the mud asks here.
const GRIDS = [];
export function groundH(x, z) {
  const G = GRIDS.find((g) => z >= g.z0 && z < g.z1); if (!G) return terrainH(x, z);
  const { pos, n, land } = G, f = (z - G.z0) / (G.z1 - G.z0) * G.rows, j = Math.min(Math.floor(f), G.rows - 1), t = f - j, A = j * n, B = A + n, at = (i) => pos[(A + i) * 3] * (1 - t) + pos[(B + i) * 3] * t;
  if (x <= at(0) || x >= at(n - 1)) return terrainH(x, z);
  let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (at(m) <= x) a = m; else b = m; }
  if (a >= land - 2 && a <= land && Math.abs(z) < W.wallZ) return terrainH(x, z); // the nest bank stands here
  const y = (k) => pos[k * 3 + 1], X = (k) => pos[k * 3], q = A + a, r = B + a, dx = X(q + 1) * (1 - t) + X(r) * t, dy = y(q + 1) * (1 - t) + y(r) * t; // the edge between the two triangles
  const left = x < dx, x0 = left ? at(a) : dx, x1 = left ? dx : at(a + 1), y0 = left ? y(q) * (1 - t) + y(r) * t : dy, y1 = left ? dy : y(q + 1) * (1 - t) + y(r + 1) * t, h = y0 + (y1 - y0) * (x - x0) / Math.max(x1 - x0, 1e-6);
  const c = channelCenter(z), s = x < c ? -1 : 1, d = Math.abs(x - c) - channelHalf(z); return PATCHES.some((p) => p.side === s && d > p.d0 && d < p.d1 && Math.abs(z - p.z) < p.hz) ? Math.max(h, terrainH(x, z)) : h; // finer ground lies on top there
}

// The turf above the nest hangs out over the river, further than the ground below it. It carries a bird all the same.
export const turfEdge = (z) => (Math.abs(z) < W.wallZ - 1 ? bankX(W.wallTop + 0.1, z) + 0.14 : -Infinity);
export const turfH = (x, y, z) => (y > W.wallTop - 0.1 && x > W.wallX - 0.6 && x < turfEdge(z) ? lerp(terrainH(Math.min(x, W.wallX - 0.1), z), W.wallTop + 0.4, smoothstep(W.wallX - 0.2, W.wallX + 0.1, x)) : null); // its rim stands up a little

export class World {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer;
    this.eggs = 3; this.hatched = false; this.grown = 0; this.time = 0; // what the nest shows; story.js decides
    this.nest = { x: W.wallX, y: W.nest.y, z: W.nest.z, r: W.nest.r, depth: W.nest.depth };
    this.solid = new Solid(); this.perches = []; this.rails = []; this.groves = []; this.fields = []; this.rng = mulberry32(11); this.sunDir = V(0.5, 0.8, 0.3);

    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    const s = this.sun.shadow; s.mapSize.set(2048, 2048); s.bias = -0.0006; s.normalBias = 0.06;
    Object.assign(s.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 320 });
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x3a3a20, 0.3);
    scene.add(this.sun, this.sun.target, this.hemi);

  }
  // Everything in it, piece by piece and always in the same order: the places of things come from one row of random numbers.
  *grow() {
    this.buildSky(); yield; this.buildTerrain(); yield; this.buildBank(); yield; this.buildHills(); yield;
    yield* plant(this); yield; this.buildLotus(); this.buildSnag(); yield; this.buildFireflies(); this.buildPlankton(); yield;
    for (const make of [buildNets, buildHouseboat, buildBananas, buildRice, buildMangroves, buildLogs, (w) => buildRocks(w, scatter, Field)]) { make(this); yield; } yield* bed(this); yield; buildHouse(this); yield; buildWeavers(this); yield; yield* buildShore(this); yield;
    for (const m of [...this.scene.children]) { const n = m.children.length; splitUp(m); if (m.children.length > n) yield; } // see splitUp
  }

  // ---------------------------------------------------------------- sky, and the light it casts
  buildSky() {
    const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vD; ${NOISE} ${HAZE}
        void main(){
          vec3 d = normalize(vD);
          if (wet(d, cameraPosition)) { gl_FragColor = vec4(waterCol(d), 1.0); return; }
          float h = max(d.y, 0.0), s = max(dot(d, uSunDir), 0.0);
          vec3 c = mix(airCol(d), uSkyTop, 1.0 - exp(-h * 3.2)); float veil = min(uMist * 34.0, 0.92) * exp(-h * 5.5) * exp(-max(cameraPosition.y, 0.0) * 0.04);
          vec2 p = d.xz / (h + 0.16) * 1.1; float n = fbm(vec3(p + uTime * 0.006, 1.0)) * 0.62 + fbm(vec3(p * 4.0 + 2.0, 3.0)) * 0.27 + fbm(vec3(p * 13.0, 5.0)) * 0.11;
          float cl = smoothstep(0.50 - 0.5 * uRain, 0.64 - 0.3 * uRain, n) * smoothstep(0.03, 0.22, h) * (1.0 - 0.15 * uRain);
          float body = smoothstep(0.55, 0.95, n); c = mix(c, uSkyBot * mix(1.15, 0.72, body) + uSunCol * (0.30 - 0.2 * body + 0.9 * pow(s, 8.0)), cl * 0.85);
          c += (1.0 - uRain) * uSunCol * (smoothstep(0.99955, 0.9998, s) * 9.0 + pow(s, 260.0) * 1.1);
          float night = 1.0 - smoothstep(0.26, 0.5, uDay);
          vec3 g = floor(d * 90.0), o = (g + 0.3 + 0.4 * vec3(hash3(g + 1.0), hash3(g + 2.0), hash3(g + 3.0))) / 90.0; float sb = hash3(g + 5.0); if (night > 0.0) c += mix(vec3(1.0, 0.86, 0.7), vec3(0.75, 0.87, 1.0), hash3(g + 7.0)) * step(0.984, hash3(g)) * smoothstep(0.0021, 0.0004, length(d - normalize(o))) * (0.35 + 1.5 * sb * sb * sb) * night * smoothstep(0.02, 0.3, h) * (1.0 - cl); { vec3 a = airCol(d); c = mix(c, mix(a, vec3(dot(a, vec3(0.3, 0.5, 0.2))) * vec3(1.0, 1.0, 1.02), 0.45), veil); } // small round points, few of them bright
          gl_FragColor = vec4(c, 1.0);
        }` });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 24), mat); this.sky.frustumCulled = false; this.sky.renderOrder = -1; this.scene.add(this.sky);
    this.envScene = new THREE.Scene(); this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), mat));
    const ground = new THREE.Mesh(new THREE.CircleGeometry(49, 24), new THREE.MeshBasicMaterial({ color: 0x2c3018 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -6; this.envScene.add(ground); this.envGround = ground.material;
    this.pmrem = new THREE.PMREMGenerator(this.renderer); this.envAt = -1;
  }
  // re-light the world from the current sky
  bakeSky(t) {
    if (Math.abs(t - this.envAt) < 0.004 && Math.abs(U.uRain.value - (this.envRain || 0)) < 0.08 && Math.abs(U.uMist.value - (this.envMist || 0)) < 0.004) return; this.envRain = U.uRain.value; this.envMist = U.uMist.value;
    this.envAt = t; const u = U.uUnder.value, lens = U.uLens.value.w, day = U.uDay.value; U.uUnder.value = U.uLens.value.w = 0; this.envGround.color.setRGB(0.055 * day, 0.07 * day, 0.03 * day);
    const rt = this.pmrem.fromScene(this.envScene, 0, 0.1, 100); U.uUnder.value = u; U.uLens.value.w = lens;
    if (this.envRT) this.envRT.dispose(); this.envRT = rt; this.scene.environment = rt.texture;
  }

  // ---------------------------------------------------------------- terrain: a grid that bends with the river
  buildTerrain(up = false) { // up: a stretch goes on from the last row of the one below it
    const cols = [], bed = 34, land = 46;
    for (let i = land; i > 0; i--) cols.push([-1, 420 * Math.pow(i / land, 2.5)]);
    for (let i = 0; i <= bed; i++) cols.push([0, i / bed * 2 - 1]);
    for (let i = 1; i <= land; i++) cols.push([1, 420 * Math.pow(i / land, 2.5)]);
    const z0 = up ? up.from + 260 : -RIVER.length / 2 - 260, z1 = up ? up.to + 260 : RIVER.length / 2 + 260, rows = Math.round((z1 - z0) / 3), n = cols.length;
    const pos = new Float32Array((rows + 1) * n * 3), col = new Float32Array((rows + 1) * n * 3), idx = [];
    for (let j = 0, k = 0; j <= rows; j++) {
      const z = lerp(z0, z1, j / rows), c = channelCenter(z), h = channelHalf(z), g = gorge(z), f = forest(z);
      for (let i = 0; i < n; i++, k += 3) {
        const [s, v] = cols[i], x = s === 0 ? c + v * h * 0.9995 : c + s * (h + v);
        pos[k] = x; pos[k + 1] = terrainH(x, z) - (covered(x < c ? -1 : 1, Math.abs(x - c) - h, z) ? 3 : 0); pos[k + 2] = z;
        col[k] = g * (s === 0 ? smoothstep(0.7, 1, Math.abs(v)) : 1); col[k + 1] = Math.max(f, s === 0 ? 0 : smoothstep(4, 12, v) * 0.6);
        col[k + 2] = s > 0 ? muddy(v, z) : s === 0 && z > 850 && SANDBARS.some((b) => Math.hypot((x - c - b.off) / b.rx, (z - b.z) / b.rz) < 1.9) ? -1 : 0;
        if (i < n - 1 && j < rows && !(i >= land - 2 && i <= land && Math.abs(z) < W.wallZ - 3)) { // (the nest bank covers this face)
          const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
      }
    }
    GRIDS.push({ pos, n, rows, z0, z1, land });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const mat = this.groundM = this.groundM || surface({ mode: 'terrain', vertexColors: true, bump: 0.09 }); mat.shadowSide = THREE.DoubleSide;
    if (up) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.renderOrder = 2; this.scene.add(m); return; }
    this.terrain = new THREE.Mesh(geo, mat); this.terrain.castShadow = this.terrain.receiveShadow = true; this.terrain.renderOrder = 2; // after the plants, so hidden ground is never shaded
    this.scene.add(this.terrain);
    for (const p of PATCHES) { // finer ground where people have dug, with its edge turned down out of sight
      const cell = p.step || 0.42, nd = Math.round((p.d1 - p.d0) / cell), nz = Math.round(p.hz * 2 / cell), P = [], K = [], I = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nd; i++) { const z = p.z - p.hz + j / nz * p.hz * 2, d = p.d0 + i / nd * (p.d1 - p.d0), x = channelCenter(z) + p.side * (channelHalf(z) + d), edge = !i || !j || i === nd || j === nz; P.push(x, terrainH(x, z) + (edge ? -0.5 : 0.015), z); K.push(gorge(z), Math.max(forest(z), d < 0 ? 0 : smoothstep(4, 12, d) * 0.6), p.side > 0 ? muddy(d, z) : 0); if (i < nd && j < nz) { const a = j * (nd + 1) + i, b = a + 1, e = a + nd + 1; if (p.side > 0) I.push(a, e, b, b, e, e + 1); else I.push(a, b, e, b, e + 1, e); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.renderOrder = 2; this.scene.add(m);
    }
  }

  // ---------------------------------------------------------------- the sandy bank with the nest
  buildBank() {
    const n = this.nest, rng = this.rng, Z = W.wallZ + 2, H = W.wallTop + 2.1;
    const geo = new THREE.PlaneGeometry(Z * 2, H, 260, 56), p = geo.attributes.position; geo.rotateY(Math.PI / 2); geo.translate(W.wallX, H / 2 - 1.7, 0);
    for (let i = 0; i < p.count; i++) {
      p.setX(i, bankX(p.getY(i), p.getZ(i)));
    }
    geo.computeVertexNormals();
    const bank = new THREE.Mesh(geo, surface({ mode: 'bank', scale: 2, bump: 0.05, roughness: 0.95, side: THREE.DoubleSide, hole: V(n.r, n.y, n.z) })); bank.castShadow = bank.receiveShadow = true; this.scene.add(bank);

    // roots hang from the turf and a dead branch crosses the bank under the hole
    const roots = [];
    for (let i = 0; i < 80; i++) {
      const z = i < 26 ? (rng() - 0.5) * 9 : (rng() - 0.5) * Z * 1.9, L = 0.7 + rng() * rng() * 3.6, x = W.wallX + 0.24 + rng() * 0.12, pts = [V(x - 0.15, 6.15, z)]; let zz = z;
      for (let k = 1; k <= 5; k++) { zz += (rng() - 0.5) * 0.45; pts.push(V(x + (rng() - 0.35) * 0.12, 6.1 - L * k / 5, zz)); }
      if (Math.abs(zz - n.z) < 0.7 && 6.1 - L < n.y + 0.8) continue;
      roots.push({ geo: limb(pts, 0.012 + rng() * 0.025, 0.004, 9, 5), color: new THREE.Color(rng() < 0.5 ? 0x5a4330 : 0x7a6248) });
    }
    const rm = new THREE.Mesh(merge(roots), surface({ vertexColors: true, detail: 0.4, scale: 9 })); rm.castShadow = true; this.scene.add(rm);
    const stick = [limb([V(n.x + 0.5, 2.55, -1.5), V(n.x + 0.62, 2.3, 0), V(n.x + 0.5, 1.95, 2.2)], 0.06, 0.045, 10), limb([V(n.x + 0.55, -0.6, -1.5), V(n.x + 0.75, 1.1, -0.9), V(n.x + 0.6, 2.35, 0.5)], 0.085, 0.045, 10)];
    const sm = new THREE.Mesh(merge(stick.map((g) => ({ geo: g, color: new THREE.Color(1, 1, 1) }))), surface({ mode: 'bark', color: 0xa08f80, detail: 0.35, scale: 3, bump: 0.01 })); sm.castShadow = true; this.scene.add(sm);

    // tunnel, then a round chamber lit by one crack in the roof
    const soil = (extra) => surface({ color: 0x7a5534, detail: 0.95, scale: 7, bump: 0.045, envMapIntensity: 0, side: THREE.BackSide, ...extra });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(n.r * 1.05, n.r * 0.95, 1.0, 72, 6, true), soil()); tube.rotation.z = Math.PI / 2; tube.position.set(n.x - 0.42, n.y, n.z); this.scene.add(tube);
    const cg = new THREE.SphereGeometry(1, 48, 32), q = cg.attributes.position;
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = 1 + noise2(x * 22 + 3, z * 22 + y * 14) * 0.05; q.setXYZ(i, x * 0.95 * k, Math.max(y * 0.72 * k, -0.40), z * 1.1 * k); }
    { const id = cg.index.array, keep = []; for (let i = 0; i < id.length; i += 3) { const t = [id[i], id[i + 1], id[i + 2]]; if (!t.every((v) => q.getX(v) > 0.6 && Math.hypot(q.getY(v) + 0.02, q.getZ(v)) < n.r * 1.08)) keep.push(...t); } cg.setIndex(keep); } // the way out
    cg.computeVertexNormals();
    this.chamber = V(n.x - 1.75, n.y + 0.02, n.z);
    const ch = new THREE.Mesh(cg, soil()); ch.position.copy(this.chamber); this.scene.add(ch); const lip = new THREE.Mesh(new THREE.TorusGeometry(n.r * 1.08, 0.085, 12, 40), soil({ side: THREE.FrontSide })); lip.rotation.y = Math.PI / 2; lip.position.set(n.x - 0.90, n.y, n.z); this.scene.add(lip);
    this.shaft = new THREE.SpotLight(0xffe2b4, 0, 4, 0.75, 0.9, 1.2); this.shaft.position.set(this.chamber.x + 0.1, this.chamber.y + 0.66, n.z + 0.1); this.shaft.castShadow = true; this.shaft.shadow.mapSize.set(1024, 1024); this.shaft.shadow.camera.near = 0.05; this.shaft.shadow.bias = -0.002; this.shaft.shadow.radius = 3; this.shaft.target.position.set(this.chamber.x - 0.12, this.chamber.y - 0.4, n.z - 0.05); this.scene.add(this.shaft, this.shaft.target);
    this.fill = new THREE.PointLight(0xffc890, 0, 2.6, 1.4); this.fill.position.set(this.chamber.x + 0.5, this.chamber.y + 0.25, n.z + 0.6); this.glow = new THREE.PointLight(0xffb070, 0, 2.4, 1.2); this.glow.position.set(this.chamber.x - 0.1, this.chamber.y + 0.4, n.z - 0.35); this.scene.add(this.fill, this.glow);
    const crack = new THREE.Mesh(new THREE.CircleGeometry(0.17, 9), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.15, 0.75) })); crack.scale.y = 0.45; crack.rotation.x = Math.PI / 2; crack.position.set(this.chamber.x + 0.05, this.chamber.y + 0.655, n.z - 0.15); this.scene.add(crack);
    const straw = [];
    for (let i = 0; i < 420; i++) { const a = rng() * TAU, r = Math.sqrt(rng()) * 0.8, g = new THREE.CylinderGeometry(0.0008, 0.0017, 0.05 + rng() * 0.15, 5); straw.push({ geo: g, color: new THREE.Color([0x9a8458, 0x6d5a3a, 0x4a3a26, 0xb9b2a2][Math.floor(rng() * 4)]), matrix: new THREE.Matrix4().compose(V(this.chamber.x - 0.15 + Math.cos(a) * r, this.chamber.y - 0.385 + rng() * 0.03, n.z + Math.sin(a) * r), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 + (rng() - 0.5) * 0.4, 0, rng() * TAU)), V(1, 1, 1)) }); }
    this.straw = new THREE.Mesh(merge(straw), surface({ vertexColors: true, envMapIntensity: 0 })); this.scene.add(this.straw);
    // the twigs and leaves the Realm brings: a ring round the eggs that grows piece by piece
    this.ring = []; for (let i = 0; i < 8; i++) {
      const parts = []; for (let k = 0; k < 9; k++) { const leaf = k % 3 === 2, a = (i * 3 % 8 + rng()) / 8 * TAU, r = leaf ? 0.24 + rng() * 0.16 : 0.36 + rng() * 0.07, g = leaf ? leafGeometry([0x6a4e22, 0x55602c, 0x77592c][Math.floor(rng() * 3)], 0.17, 0.034) : twigGeometry(rng); parts.push({ geo: g, matrix: new THREE.Matrix4().compose(V(this.chamber.x - 0.26 + Math.cos(a) * r * 0.86, this.chamber.y - 0.375 + (leaf ? 0.004 : 0.012 + rng() * 0.045), n.z + Math.sin(a) * r), new THREE.Quaternion().setFromEuler(new THREE.Euler((rng() - 0.5) * 0.3, -a + (rng() - 0.5) * 0.7, (rng() - 0.5) * 0.3)), V(1, 1, 1)) }); }
      const m = new THREE.Mesh(merge(parts), surface({ vertexColors: true, envMapIntensity: 0, side: THREE.DoubleSide, detail: 0.3, scale: 30 })); m.castShadow = m.receiveShadow = true; this.scene.add(m); this.ring.push(m);
    }

    this.eggMeshes = []; const eggMat = this.eggMat = surface({ color: 0xf6f0e4, detail: 0.05, roughness: 0.45, envMapIntensity: 0.05 });
    this.chickGroup = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const spot = V(this.chamber.x - 0.34 + (i % 2) * 0.12, this.chamber.y - 0.31, n.z - 0.2 + i * 0.19);
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.041, 24, 16), eggMat); e.scale.set(1, 1, 1.2); e.castShadow = e.receiveShadow = true; e.userData.turn = [0.4, -0.5, 1.5][i]; e.userData.spot = V(this.chamber.x + [-0.225, -0.225, -0.302][i], this.chamber.y - 0.352, n.z + [-0.046, 0.046, 0.004][i]); e.rotation.y = e.userData.turn; e.position.copy(e.userData.spot); this.scene.add(e); this.eggMeshes.push(e);
      const c = this.makeChick(rng); c.position.copy(spot).add(V(0, 0.02, 0)); c.rotation.y = Math.PI / 2 - 0.55 - (i - 1) * 0.22; c.userData.y = c.position.y; this.chickGroup.add(c);
    }
    this.scene.add(this.chickGroup);
    this.perches.push({ pos: V(W.wallX - 3, W.wallTop + 0.1, 8), r: 2.5, kind: 'bank' });
  }
  // grey down, blue wing pins, and mostly mouth
  makeChick(rng) {
    const g = new THREE.Group(), env = { envMapIntensity: 0.12 }, D = this.down || (this.down = chickDown(rng));
    const down = surface({ mode: 'feather', map: D.map, vertexColors: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.9, bump: 0, ...env }), dark = surface({ color: 0x2b2725, ...env });
    const core = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), dark); core.scale.set(0.078, 0.094, 0.082); g.add(core); g.add(new THREE.Mesh(D.body, down));
    const neck = new THREE.Mesh(new THREE.SphereGeometry(0.043, 14, 12), dark); neck.position.set(0, 0.095, 0.03); g.add(neck);
    const head = new THREE.Group(); head.position.set(0, 0.148, 0.046); g.add(head); const skull = new THREE.Mesh(new THREE.SphereGeometry(0.043, 16, 12), dark); head.add(skull, new THREE.Mesh(D.head, down));
    const horn = surface({ color: 0x2c221c, roughness: 0.4, side: THREE.DoubleSide, ...env }), gape = surface({ color: 0xff7a1c, emissive: 0x4a1600, roughness: 0.35, side: THREE.DoubleSide, ...env }), jaws = [];
    const throat = new THREE.Mesh(new THREE.SphereGeometry(0.0185, 14, 10), gape); throat.scale.set(1, 0.8, 1); throat.position.set(0, -0.004, 0.036); head.add(throat);
    const wedge = (w, L, h) => { const q = new THREE.BufferGeometry(), v = [], n = 10; for (let i = 0; i < n; i++) for (const [u, t] of [[i / n, 0], [(i + 1) / n, 0], [i / n, 1], [(i + 1) / n, 0], [(i + 1) / n, 1], [i / n, 1]]) { const k = Math.pow(1 - u, 0.75); for (const s of [1]) v.push((t * 2 - 1) * w * k * s, h * k * (1 - (t * 2 - 1) ** 2), L * u); } q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.computeVertexNormals(); return q; };
    for (const s of [1, -1]) {
      const j = new THREE.Group(); j.position.set(0, -0.004, 0.036); j.add(new THREE.Mesh(wedge(0.021, 0.082, s * 0.002), gape));
      const o = new THREE.ConeGeometry(0.0205, 0.084, 14, 1, true, 0, Math.PI); o.rotateY(-Math.PI / 2); o.rotateX(Math.PI / 2); o.scale(1, s > 0 ? -0.55 : 0.45, 1); o.translate(0, 0, 0.042); o.computeVertexNormals(); j.add(new THREE.Mesh(o, horn)); head.add(j); jaws.push({ j, s });
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 12, 10), surface({ color: 0x040303, roughness: 0.08, envMapIntensity: 0.9 })); eye.position.set(s * 0.042, 0.012, 0.024); head.add(eye);
    }
    g.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
    g.userData = { head, jaws }; return g;
  }

  // ---------------------------------------------------------------- the Western Ghats
  buildHills(up = false) { // long forested ridges, one behind the other: low toward the sea, high upstream
    const long = up ? up.to - RIVER.length / 2 : 0, A = Math.round(520 + long * 0.27), R = 46, pos = new Float32Array((A + 1) * (R + 1) * 3), idx = [], h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return lerp(lerp(h2(i, j), h2(i + 1, j), f), lerp(h2(i, j + 1), h2(i + 1, j + 1), f), g); };
    const ridge = (x, z, fine = 1) => { let s = 0, a = 0.55, w = 1, k = 1 / 330; for (let o = 0; o < 5; o++) { let r = 1 - Math.abs(vn(x * k + o * 17.3, z * k * 0.8 + o * 9.1) * 2 - 1); r = Math.pow(r, 1.35) * w; w = clamp(r * 1.4, 0, 1); s += r * a * (o > 1 ? fine : 1); a *= 0.42; k *= 2.07; } return s; };
    // the ring of hills is stretched along the river: more points where it is stretched, or the ridges turn into cones
    const turn = [0]; if (long) { const n = 6000, pull = (a) => long * smoothstep(-0.3, 0.3, Math.sin(a)), way = [0]; for (let q = 1; q <= n; q++) way.push(way[q - 1] + 1000 * TAU / n + Math.abs(pull(q / n * TAU) - pull((q - 1) / n * TAU))); for (let i = 1, q = 0; i <= A; i++) { const w = way[n] * i / A; while (q < n - 1 && way[q + 1] < w) q++; turn.push((q + (w - way[q]) / (way[q + 1] - way[q])) / n * TAU); } } else for (let i = 1; i <= A; i++) turn.push(i / A * TAU);
    for (let j = 0, k = 0; j <= R; j++) for (let i = 0; i <= A; i++, k += 3) { const an = turn[i], u = j / R, x = Math.cos(an) * lerp(410, 1150, u), z0 = Math.sin(an) * lerp(900, 1500, u), z = z0 + long * smoothstep(-0.3, 0.3, Math.sin(an)), high = smoothstep(-0.75, 0.85, Math.sin(an) + Math.abs(Math.cos(an)) * 0.25), tall = lerp(24, 165, high) * (0.35 + 0.65 * smoothstep(0.1, 0.8, u)); pos[k] = x; pos[k + 1] = -14 + smoothstep(0, 0.22, u) * tall * ridge(x + 900, z, long ? smoothstep(0.12, 0.5, u) : 1) * 1.25 + smoothstep(0, 0.3, u) * 16; pos[k + 2] = z; if (i < A && j < R) { const o = j * (A + 1) + i; idx.push(o, o + 1, o + A + 1, o + 1, o + A + 2, o + A + 1); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, surface({ mode: 'far', bump: 0.6, side: THREE.DoubleSide })); if (this.hills) { this.scene.remove(this.hills); this.hills.geometry.dispose(); m.material = this.hills.material; } splitUp(m, 420); this.hills = m; this.scene.add(m);
  }

  buildLotus() {
    const rng = this.rng, pad = new THREE.CircleGeometry(1, 28, 0.2, TAU - 0.4), p = pad.attributes.position; pad.rotateX(-Math.PI / 2);
    for (let i = 0; i < p.count; i++) p.setY(i, 0.05 * Math.pow(Math.hypot(p.getX(i), p.getZ(i)), 6)); pad.computeVertexNormals();
    this.lotusData = [];
    for (const [side, cz, r] of [[1, -160, 11], [-1, 110, 12], [1, 215, 10], [-1, -300, 13], [1, -470, 14]]) for (let i = 0; i < 60; i++) {
      const a = rng() * TAU, d = Math.sqrt(rng()) * r, z = cz + Math.sin(a) * d * 1.6, x = channelCenter(z) + side * (channelHalf(z) - r * 0.8) + Math.cos(a) * d; if (terrainH(x, z) > -0.3) continue;
      this.lotusData.push({ x, z, s: 0.3 + rng() * 0.45, rot: rng() * TAU, flower: rng() < 0.2 });
    }
    this.lotus = new THREE.InstancedMesh(pad, surface({ color: 0x4e7a2a, side: THREE.DoubleSide, roughness: 0.4, detail: 0.35, scale: 3 }), this.lotusData.length); this.lotus.frustumCulled = false; this.lotus.receiveShadow = true; this.lotus.layers.set(2);
    const petals = []; for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) { const g = new THREE.SphereGeometry(0.09, 8, 6); g.scale(0.5, 1.25, 0.16); g.translate(0, 0.1, 0); petals.push({ geo: g, color: new THREE.Color(r ? 0xf7c0d2 : 0xe98aae), matrix: new THREE.Matrix4().makeRotationY(i / 8 * TAU + r * 0.4).multiply(new THREE.Matrix4().makeTranslation(0, 0.22, 0.03)).multiply(new THREE.Matrix4().makeRotationX(1.15 - r * 0.42)) }); }
    this.flowerData = this.lotusData.filter((l) => l.flower); this.flowers = new THREE.InstancedMesh(merge(petals), surface({ vertexColors: true, roughness: 0.6 }), this.flowerData.length); this.flowers.frustumCulled = false;
    this.scene.add(this.lotus, this.flowers);
  }
  updateLotus(t, cam) {
    const d = this.lotusAt = this.lotusAt || new THREE.Object3D(), e = cam.matrixWorld.elements, seen = (l) => { const x = l.x - e[12], z = l.z - e[14], q = x * x + z * z; return q < 48400 && (q < 400 || x * e[8] + z * e[10] < 0); }; let a = 0, b = 0;
    this.lotusData.forEach((l) => { if (!seen(l)) return; d.position.set(l.x, waveH(l.x, l.z, t) + 0.025, l.z); d.rotation.set(0, l.rot, 0); d.scale.set(l.s, 1, l.s); d.updateMatrix(); this.lotus.setMatrixAt(a++, d.matrix); });
    this.flowerData.forEach((l) => { if (!seen(l)) return; d.position.set(l.x + 0.2, waveH(l.x, l.z, t), l.z); d.rotation.set(0, l.rot, 0); d.scale.setScalar(1); d.updateMatrix(); this.flowers.setMatrixAt(b++, d.matrix); }); this.lotus.count = a; this.flowers.count = b; this.lotus.visible = a > 0; this.flowers.visible = b > 0; if (!a) return;
    this.lotus.instanceMatrix.needsUpdate = this.flowers.instanceMatrix.needsUpdate = true;
  }

  // a dead tree standing in the water, with a branch to fish from
  buildSnag() {
    const z = -70, x = channelCenter(z) + 12, bed = terrainH(x, z);
    const g = [limb([V(x, bed - 0.5, z), V(x + 0.3, 1, z + 0.2), V(x - 0.1, 4, z), V(x + 0.3, 7, z - 0.2)], 0.34, 0.1, 40, 18), limb([V(x + 0.1, 3.4, z), V(x + 1.4, 3.95, z + 0.1), V(x + 2.7, 4.0, z), V(x + 3.6, 4.25, z + 0.1)], 0.085, 0.022, 36, 14), limb([V(x, 4.9, z), V(x - 0.9, 5.7, z + 0.4), V(x - 1.5, 6.8, z + 0.6)], 0.09, 0.025, 7), limb([V(x + 1.5, 3.95, z + 0.1), V(x + 2.0, 4.6, z + 0.5), V(x + 2.2, 5.3, z + 0.9)], 0.05, 0.015, 6)];
    this.solid.parts(g.map((geo) => ({ geo })), 'tree'); const m = new THREE.Mesh(merge(g.map((geo) => ({ geo, color: new THREE.Color(1, 1, 1) }))), surface({ mode: 'bark', color: 0xcfc4b4, detail: 0.3, scale: 1.2, bump: 0.01 })); m.castShadow = m.receiveShadow = true; this.scene.add(m);
    railLimb(this, [V(x + 0.1, 3.4, z), V(x + 1.4, 3.95, z + 0.1), V(x + 2.7, 4.0, z), V(x + 3.6, 4.25, z + 0.1)], 0.085, 0.022, 14); railLimb(this, [V(x, 4.9, z), V(x - 0.9, 5.7, z + 0.4), V(x - 1.5, 6.8, z + 0.6)], 0.09, 0.025, 7); railLimb(this, [V(x + 1.5, 3.95, z + 0.1), V(x + 2.0, 4.6, z + 0.5), V(x + 2.2, 5.3, z + 0.9)], 0.05, 0.015, 6);
    this.perches.push({ pos: V(x + 2.7, 4.035, z), r: 1.6, kind: 'branch', snag: true });
  }

  // Fireflies (minnaminni) keep to a few groves by the water. Each one drifts on its own, but a grove
  // flashes together in slow waves, as real ones do on the same tree; every third keeps its own time. All of it moves on the graphics card.
  buildFireflies() {
    const GROVES = [[-46, 1], [24, 1], [66, -1], [150, 1], [236, -1], [352, 1], [486, -1], [-150, -1], [-262, 1], [-392, -1], [-530, 1]], each = 60, pos = [], info = []; this.flyGroves = [];
    for (const [z0, side] of GROVES) { const beat = this.rng() * TAU, gx = channelCenter(z0) + side * (channelHalf(z0) + 4); this.flyGroves.push([gx, z0]); for (let i = 0; i < each; i++) {
      const z = z0 + (this.rng() + this.rng() - 1) * 13, x = channelCenter(z) + side * (channelHalf(z) - 1.5 + this.rng() * this.rng() * 13); pos.push(x, Math.max(terrainH(x, z), 0) + 0.35 + Math.pow(this.rng(), 1.7) * 5.2, z); info.push(i % 3 ? beat + (this.rng() - 0.5) * 1.1 : this.rng() * TAU, this.rng() * TAU, 0.6 + this.rng() * 0.8);
    } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aFly', new THREE.Float32BufferAttribute(info, 3));
    this.flyGlow = { value: 0 }; this.flyPx = { value: 800 };
    this.fireflies = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uGlow: this.flyGlow, uPx: this.flyPx, uEcho: { value: 1 } },
      vertexShader: `attribute vec3 aFly; uniform float uTime, uPx, uGlow, uLevel, uEcho; varying float vA;
        void main(){ float a = aFly.y, t = uTime; vec3 p = position + vec3(sin(t * 0.43 + a) + 0.5 * sin(t * 0.91 + a * 3.0), 0.45 * sin(t * 0.57 + a * 2.0), cos(t * 0.37 + a * 1.7) + 0.5 * cos(t * 0.83 + a * 2.3)) * 0.7; p.y = max(p.y, uLevel + 0.25);
          float w = 0.5 + 0.5 * sin(t * 1.9 + aFly.x); vA = uEcho * uGlow * (0.05 + 0.95 * w * w * w * w); vec4 m = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m;
          float s = 0.36 * aFly.z * uPx / max(-m.z, 0.3); gl_PointSize = clamp(s, 7.0, 64.0); vA *= min(1.0, 0.45 + s / 14.0) * (1.0 - smoothstep(110.0, 170.0, -m.z)); }`,
      fragmentShader: `varying float vA; void main(){ float r = length(gl_PointCoord * 2.0 - 1.0); if (r > 1.0) discard; float halo = (1.0 - r) * (1.0 - r), core = smoothstep(0.34, 0.06, r); gl_FragColor = vec4((vec3(0.55, 0.95, 0.10) * halo * 0.9 + vec3(5.0, 6.2, 1.7) * core) * vA, 1.0); }` }));
    this.fireflies.frustumCulled = false; this.fireflies.renderOrder = 12; this.fireflies.layers.set(1); this.fireflies.layers.enable(4); this.fireflies.visible = false; this.fireflies.onBeforeRender = (r, s, c) => { const m = this.fireflies.material; m.uniforms.uEcho.value = c.layers.mask & 2 ? 1 : 0.4; m.uniformsNeedUpdate = true; }; this.scene.add(this.fireflies); // layer 4: their lights shine in the water too
  }
  // drifting specks that follow the camera under water
  buildPlankton() {
    const n = 500, R = this.planktonR = 9, pos = new Float32Array(n * 3).map(() => (Math.random() - 0.5) * 2 * R), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.plankton = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xbfe8dc, size: 0.02, transparent: true, opacity: 0.55, depthWrite: false })); this.plankton.frustumCulled = false; this.plankton.visible = false; this.plankton.layers.set(1); this.scene.add(this.plankton);
  }
  updatePlankton(camera, under, dt) {
    this.plankton.visible = under; if (!under) return; const bad = Math.max(U.uFoul.value * 0.8, U.uBloom.value), m = this.plankton.material; m.color.setRGB(0.52 - 0.36 * bad, 0.80 - 0.66 * bad, 0.72 - 0.67 * bad).multiplyScalar(0.25 + 0.75 * U.uDay.value); m.size = 0.014 + 0.026 * bad; m.opacity = 0.42 + 0.4 * bad; // bright motes in clean water, flakes of rot in bad
    const R = this.planktonR, c = camera.position, p = this.plankton.geometry.attributes.position, wrap = (v, o) => (v - o > R ? v - 2 * R : v - o < -R ? v + 2 * R : v), fit = (v, o) => (Math.abs(v - o) > 3 * R ? o + (Math.random() - 0.5) * 2 * R : wrap(v, o));
    for (let i = 0; i < p.count; i++) p.setXYZ(i, fit(p.getX(i), c.x), Math.min(fit(p.getY(i) + Math.sin(this.time + i) * 0.05 * dt, c.y), -0.05), fit(p.getZ(i), c.z));
    p.needsUpdate = true;
  }

  level() { return U.uLevel.value; }
  // inside: 0 … 1, how far we are into the nest scene
  update(dt, dayT, camera, focus, share = 1, inside = 0) {
    for (const b of this.afloat || []) b.g.position.y = Math.max(U.uLevel.value, b.bed); // boats that are tied up
    this.time += dt; const P = palette(dayT), a = dayT * TAU, R = U.uRain.value;
    // far lightning: the clouds glow twice, softly, never a hard white flash
    this.boltT = (this.boltT ?? 9) + dt; const bt = this.boltT, glow = (at, up, down) => bt < at ? 0 : Math.min(1, (bt - at) / up) * Math.exp(-(bt - at) / down), bolt = bt < 3 ? (0.55 * glow(0, 0.05, 0.14) + glow(0.42, 0.06, 0.35)) * (this.boltK ?? 0.6) : 0;
    if (R > 0.01) { const g = 0.42 * P.day + 0.03; for (const c of [P.top, P.bot]) c.lerp(grey.setRGB(g * 0.86, g * 0.95, g), R * 0.88); P.sunI *= 1 - 0.86 * R; P.sun.lerp(grey.setRGB(0.8, 0.88, 0.95), R); P.warm *= 1 - R; if (bolt > 0.002) { const f = bolt * (0.24 + 0.20 * P.day); P.top.r += f * 0.8; P.top.g += f * 0.86; P.top.b += f; P.bot.r += f * 0.9; P.bot.g += f * 0.95; P.bot.b += f; } }
    this.sunDir.set(Math.cos(a) * 0.55, Math.sin(a) * 0.85 + 0.03, 0.72 * Math.cos(a) + 0.12).normalize();
    P.sunI *= smoothstep(0.0, 0.07, Math.abs(this.sunDir.y - 0.02)); // sun and moon change places in the dark between them
    const night = this.sunDir.y < 0.02, L = night ? V(-this.sunDir.x, Math.max(-this.sunDir.y, 0.25), -this.sunDir.z).normalize() : this.sunDir;
    U.uSunDir.value.copy(L); U.uSunCol.value.copy(P.sun).multiplyScalar(P.sunI * 0.22); U.uSkyTop.value.copy(P.top); U.uSkyBot.value.copy(P.bot); U.uDay.value = P.day;
    this.sun.color.copy(P.sun); this.sun.intensity = P.sunI * 1.2 * (1 - inside);
    // the shadow picture moves in whole dots, seen from the sun, and the sun itself in tiny steps: edges stay where they are
    if (!this.lit || this.lit.dot(L) < 0.999990) this.lit = L.clone(); const S = this.lit, sx = V(S.z, 0, -S.x).normalize(), sy = V(0, 0, 0).crossVectors(S, sx), dot = 96 / this.sun.shadow.mapSize.x, snap = (a) => { const q = focus.x * a.x + focus.z * a.z; return Math.round(q / dot) * dot - q; }, ax = snap(sx), ay = snap(sy);
    this.sun.target.position.set(focus.x, 0, focus.z).addScaledVector(sx, ax).addScaledVector(sy, ay); this.sun.position.copy(S).multiplyScalar(150).add(this.sun.target.position);
    this.hemi.color.copy(P.bot); this.hemi.intensity = ((P.day < 0.5 ? 0.10 + (0.5 - P.day) * 2.2 : 0.10) + bolt * R * 0.9) * (1 - inside * 0.93); this.bolt.update(this.boltT, R > 0.01 && inside < 0.5 ? bolt : 0, camera); // moonlight you can fly by
    this.shaft.intensity = 8 * inside; this.shaft.castShadow = inside > 0; this.fill.intensity = 0.42 * inside + 0.05; this.glow.intensity = 0.22 * inside;
    this.sky.position.copy(camera.position); this.bakeSky(dayT);
    this.houseLight.intensity = P.day < 0.6 ? 60 : 0;
    this.flyGlow.value = clamp((0.42 - P.day) / 0.2, 0, 1) * (1 - 0.8 * R); this.fireflies.visible = this.flyGlow.value > 0.01;
    updateFields(this, camera, share); this.updateLotus(this.time, camera); updateNets(this);

    this.ring.forEach((m, i) => { m.visible = i < (this.built ?? 8); }); this.eggMat.color.setRGB(...(this.heat ?? 1) > 0.4 ? [0.92, 0.86, 0.76] : [0.72, 0.80, 0.88]); this.eggMat.emissive.setRGB(0.055, 0.02, 0.004).multiplyScalar(clamp(this.heat ?? 1, 0, 1));
    const hatched = this.hatched, grow = lerp(0.8, 1.3, this.grown); this.rain.update();
    this.chickGroup.visible = hatched; this.eggMeshes.forEach((e, i) => { e.visible = !hatched && i < this.eggs; });
    this.chickGroup.children.forEach((c, i) => {
      c.visible = i < this.eggs; c.scale.setScalar(grow); const mad = this.mad || 0, beg = (0.5 + 0.5 * Math.sin(this.time * 7 + i * 2.1)) * (1 - mad * 0.4) + mad * (0.5 + 0.5 * Math.sin(this.time * 19 + i * 1.3)), u = c.userData;
      c.position.y = u.y + beg * 0.012; u.head.rotation.x = -0.55 - beg * 0.25; u.head.rotation.y = mad * Math.sin(this.time * 11 + i * 2) * 0.35; for (const { j, s } of u.jaws) j.rotation.x = -s * (0.18 + beg * 0.32);
    });
    return P;
  }
}
