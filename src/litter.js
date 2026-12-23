// What people throw away. It floats, sinks and catches in the reeds; it tangles a diving bird and
// ends up inside the fish. Pick a piece up, take it back to a house, a road or a landing, and that
// stretch of the river heals a little.
import * as THREE from 'three';
import { TAU, lerp, mulberry32, clamp, smoothstep } from './util.js';
import { channelCenter, channelHalf } from './river.js';
import { surface, U } from './materials.js';
import { CONFIG } from './config.js';
import { terrainH, merge } from './world.js';
import { ZONES, zoneOf, zoneMid } from './rules.js';
import { UPPER } from './places.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h), W = CONFIG.world, PER = 18;
const lathe = (pts, n = 16) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
function crumple(g, k, f = 40) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x + Math.sin(y * f + z * f * 1.3) * k, y + Math.sin(x * f * 1.1 + z * f) * k, z + Math.sin(x * f + y * f * 0.8) * k); } g.computeVertexNormals(); return g; }
const plain = (g) => { g.deleteAttribute('uv'); return g; };
const SHAPES = {
  bottle: () => merge([{ geo: plain(crumple(lathe([[0, 0], [0.036, 0.002], [0.04, 0.012], [0.038, 0.06], [0.041, 0.075], [0.041, 0.13], [0.037, 0.145], [0.04, 0.165], [0.018, 0.215], [0.0155, 0.232]]), 0.0022)), color: C(0x86a4a6) }, { geo: plain(lathe([[0, 0.25], [0.018, 0.25], [0.018, 0.23]])), color: C(0x2a6fc0) }, { geo: plain(lathe([[0.0425, 0.078], [0.0425, 0.128]])), color: C(0xc83a2c) }]).rotateX(Math.PI / 2).translate(0, 0, -0.12),
  can: () => merge([{ geo: plain(crumple(lathe([[0, 0], [0.027, 0.001], [0.033, 0.012], [0.033, 0.108], [0.026, 0.12], [0, 0.119]]), 0.003, 60)), color: C(0xd08a1c) }]).rotateX(Math.PI / 2).translate(0, 0, -0.06),
  packet: () => merge([{ geo: plain(crumple(new THREE.PlaneGeometry(0.15, 0.2, 9, 12).rotateX(-Math.PI / 2), 0.011, 34)), color: C(0xc9442e) }, { geo: plain(crumple(new THREE.PlaneGeometry(0.10, 0.07, 6, 5).rotateX(-Math.PI / 2).translate(0, 0.004, 0.01), 0.011, 34)), color: C(0xf0d23c) }]),
  bag: () => { const g = new THREE.SphereGeometry(0.17, 26, 20, 0, TAU, 0.35, 2.35), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), f = 1 + 0.16 * Math.sin(a * 7 + y * 18) + 0.08 * Math.sin(a * 13 - y * 31); p.setXYZ(i, x * f * 0.8 + Math.sin(y * 24) * 0.012, y * 1.45, z * f * 0.62); } g.computeVertexNormals(); const h = [-1, 1].map((s) => ({ geo: plain(new THREE.TorusGeometry(0.045, 0.006, 5, 14, Math.PI).translate(s * 0.05, 0.2, 0)), color: C(0x9fb0b2) })); return merge([{ geo: plain(g), color: C(0x9fb0b2) }, ...h]); },
};
export const KINDS = Object.keys(SHAPES), NAMES = { bottle: 'bottle', can: 'can', packet: 'packet', bag: 'plastic bag' };

export class Litter {
  constructor(world) {
    this.world = world; const rng = mulberry32(4242), thin = { vertexColors: true, side: THREE.DoubleSide, detail: 0.08 }; this.items = []; this.picked = new Map(); this.river = null; this.time = 0;
    this.mats = { bottle: surface({ ...thin, roughness: 0.18, transparent: true, opacity: 0.62, envMapIntensity: 0.7 }), can: surface({ ...thin, roughness: 0.35, metalness: 0.5 }), packet: surface({ ...thin, roughness: 0.28 }), bag: surface({ ...thin, roughness: 0.35, transparent: true, opacity: 0.55, depthWrite: false, envMapIntensity: 0.35 }) };
    this.geo = {}; this.mesh = {}; for (const k of KINDS) { this.geo[k] = SHAPES[k](); const m = this.mesh[k] = new THREE.InstancedMesh(this.geo[k], this.mats[k], ZONES * PER); m.count = 0; m.frustumCulled = false; m.castShadow = k !== 'bag'; m.receiveShadow = true; world.scene.add(m); }
    for (let zone = 0; zone < ZONES; zone++) for (let i = 0; i < PER; i++) {
      const r = rng(), kind = r < 0.36 ? 'bottle' : r < 0.5 ? 'can' : r < 0.72 ? 'packet' : 'bag', side = rng() < 0.5 ? -1 : 1; let z = clamp(zoneMid(zone) + (rng() - 0.5) * 98, -688, 688); const h = channelHalf(z), c = channelCenter(z), wall = side < 0 && Math.abs(z) < W.wallZ + 4;
      const d = kind === 'packet' && !wall ? 0.2 + rng() * 1.6 : kind === 'bag' ? -3 - rng() * h * 0.55 : -1.2 - Math.pow(rng(), 1.6) * h * 0.7; this.items.push({ id: zone * PER + i, zone, i, kind, x: c + side * (h + d), z, deep: 0.35 + rng() * 1.1, rot: rng() * TAU, ph: rng() * TAU, s: 1.25 + rng() * 0.5, p: V(0, -99, 0), on: false });
    }
    // where it can be handed back to people: name, place, how near
    const at = (z, side, d, y) => { const x = channelCenter(z) + side * (channelHalf(z) + d); return V(x, y ?? Math.max(terrainH(x, z), 0.8) + 0.4, z); };
    this.bins = [['The house by the paddy', at(90, 1, 27)], ['Karipathichal landing', at(98, 1, 6.2)], ['Areekode landing', at(-286, -1, 6.2)], ['The road bridge', at(-166, -1, 7, 9.75)], ['The road bridge', at(-166, 1, 7, 9.75)], ['The Edavanna road', at(-418, -1, 7, 10.95)], ['The Edavanna road', at(-418, 1, 7, 10.95)], ['The football ground', at(-466, 1, 9)], ['The hanging bridge', at(494, -1, 7)], ['Aathadi path', at(220, -1, 5)], ['Nechikund path', at(400, 1, 9)], ['Chelerikunn path', at(-600, -1, 5)]].map(([name, p]) => ({ name, p }));
    const parts = []; for (const b of this.bins) { const y = b.p.y > 9 ? b.p.y - 0.55 : terrainH(b.p.x, b.p.z); b.p.y = y + 1.0; parts.push({ geo: plain(new THREE.CylinderGeometry(0.42, 0.34, 0.95, 18, 1, true)), color: C(0x2f7a4a), matrix: new THREE.Matrix4().makeTranslation(b.p.x, y + 0.48, b.p.z) }, { geo: plain(new THREE.TorusGeometry(0.42, 0.03, 6, 20).rotateX(Math.PI / 2)), color: C(0x24603a), matrix: new THREE.Matrix4().makeTranslation(b.p.x, y + 0.95, b.p.z) }, { geo: plain(new THREE.CylinderGeometry(0.33, 0.33, 0.02, 18)), color: C(0x14301f), matrix: new THREE.Matrix4().makeTranslation(b.p.x, y + 0.3, b.p.z) }); }
    const bm = new THREE.Mesh(merge(parts), surface({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5, detail: 0.2 })); bm.castShadow = bm.receiveShadow = true; world.scene.add(bm); this.o = new THREE.Object3D();
  }
  clean(z) { return z > UPPER.from ? UPPER.clean : this.river ? this.river.clean[zoneOf(z)] : 0.4; } // nobody has fouled the upper river yet
  held(kind) { const m = new THREE.Mesh(this.geo[kind], this.mats[kind]); m.scale.setScalar(kind === 'bag' ? 1.1 : 1.3); return m; }
  pick(id) { this.picked.set(id, this.time + 600); }
  nearestBin(p) { return this.bins.reduce((a, b) => (b.p.distanceToSquared(p) < a.p.distanceToSquared(p) ? b : a)); }

  update(dt, game) {
    this.time += dt; if (!this.river) return; const me = game.bird, t = this.time, n = {}; for (const k of KINDS) n[k] = 0; const o = this.o, water = game.water;
    for (const [id, until] of this.picked) if (until < t) this.picked.delete(id);
    for (const q of this.items) {
      q.on = q.i < Math.round(PER * (1 - this.river.clean[q.zone])) && !this.picked.has(q.id); if (!q.on || Math.abs(q.z - me.pos.z) > 130) continue; const x = q.x + Math.sin(t * 0.07 + q.ph) * 0.8, z = q.z + Math.cos(t * 0.05 + q.ph) * 0.8, wet = water.over(x, z), surf = wet ? water.heightAt(x, z) : 0, bed = terrainH(x, z);
      if (q.kind === 'packet' && !wet) { q.p.set(q.x, terrainH(q.x, q.z) + 0.03, q.z); o.rotation.set(0.1, q.rot, 0.1); } else if (q.kind === 'bag') { q.p.set(x, Math.max(surf - q.deep + Math.sin(t * 0.5 + q.ph) * 0.12, bed + 0.25), z); o.rotation.set(Math.sin(t * 0.4 + q.ph) * 0.6, q.rot + t * 0.1, Math.cos(t * 0.33 + q.ph) * 0.6); } else { q.p.set(x, wet ? surf + 0.01 : bed + 0.05, z); o.rotation.set(Math.sin(t * 1.3 + q.ph) * 0.14, q.rot + Math.sin(t * 0.2 + q.ph), Math.sin(t * 0.9 + q.ph) * 0.3); }
      o.position.copy(q.p); o.scale.setScalar(q.s); o.updateMatrix(); this.mesh[q.kind].setMatrixAt(n[q.kind]++, o.matrix);
    }
    for (const k of KINDS) { this.mesh[k].count = n[k]; this.mesh[k].instanceMatrix.needsUpdate = true; }
    // the colour of the water follows the stretch the camera is over
    const z = game.camera.position.z, f = clamp((700 - z) / 100 - 0.5, 0, ZONES - 1.001), i = Math.floor(f), foul = 1 - lerp(lerp(this.river.clean[i], this.river.clean[Math.min(i + 1, ZONES - 1)], f - i), UPPER.clean, smoothstep(UPPER.from - 40, UPPER.from + 60, z)); U.uFoul.value += (clamp((foul - 0.25) / 0.65, 0, 1) - U.uFoul.value) * Math.min(1, dt * 1.5);
    this.touch(dt, me, game);
  }
  touch(dt, b, game) {
    if (b.carrying && b.carrying.stuff) return; const held = b.carrying && b.carrying.litter; if (held) { const bin = this.nearestBin(b.pos); if (bin.p.distanceTo(b.pos) < 2.6) game.binned(bin); return; } if (game.state !== 'play' || b.blackout > 0) return;
    for (const q of this.items) {
      if (!q.on || Math.abs(q.p.z - b.pos.z) > 1.5) continue; const d = q.p.distanceTo(b.pos); if (d > (q.kind === 'bag' ? 0.62 : 0.8)) continue;
      if (q.kind === 'bag' && b.inWater && b.speed > 6 && !(b.tangleCool > 0)) { game.tangled(q); return; }
      if (!b.carrying && !b.tucked && !b.inWater && b.time - b.lastTransition > 1.5 && b.speed < 11 && !(b.tangleCool > 1)) { this.pick(q.id); game.pickedUp(q); return; }
    }
  }
}
