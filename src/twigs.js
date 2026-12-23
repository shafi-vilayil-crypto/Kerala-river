// What the nest is made of: dry twigs and leaves, lying under the trees and drifting past. They matter only while
// the Realm builds its nest. Fly slowly through one to take it, and bring it home.
import * as THREE from 'three';
import { TAU, mulberry32 } from './util.js';
import { channelCenter, channelHalf } from './river.js';
import { surface } from './materials.js';
import { terrainH, merge } from './world.js';

export const STUFF = ['twig', 'leaf', 'seed'];
const V = (x, y, z) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h), N = 44;
const plain = (g) => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
export function twigGeometry(rng) { // a crooked stem with two side shoots
  const parts = [], rod = (a, b, r0, r1, col) => { const d = b.clone().sub(a), g = plain(new THREE.CylinderGeometry(r1, r0, d.length(), 7, 1)); parts.push({ geo: g, color: C(col), matrix: new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)) }); };
  const p = [V(0, 0, -0.17), V(0.012 - rng() * 0.02, 0.012, -0.05), V(-0.006, 0.004 + rng() * 0.012, 0.07), V(0.014, 0.012, 0.18)]; for (let i = 0; i < 3; i++) rod(p[i], p[i + 1], 0.0075 - i * 0.0016, 0.006 - i * 0.0016, 0x6a4c30);
  rod(p[1], V(0.065, 0.03, 0.02), 0.004, 0.0016, 0x7a5a3a); rod(p[2], V(-0.055, 0.026, 0.13), 0.0034, 0.0014, 0x7a5a3a); return merge(parts);
}
export function leafGeometry(col = 0x8a6a2c, L = 0.2, w = 0.042) { // pointed, folded along the rib, curling at the tip
  const g = new THREE.PlaneGeometry(1, 1, 6, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, t = p.getY(i) + 0.5, k = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.8); p.setXYZ(i, u * w * k, 0.014 * Math.abs(u) * k + 0.05 * (t - 0.4) ** 2 + 0.003 * Math.sin(t * 34 + Math.abs(u) * 4), (t - 0.5) * L); }
  g.computeVertexNormals(); return merge([{ geo: plain(g), color: C(col) }]);
}

export function seedGeometry() { // the long green pod of a mangrove, already sprouting on the tree
  const pts = [[0.001, -0.15], [0.006, -0.13], [0.011, -0.06], [0.013, 0.02], [0.011, 0.07], [0.016, 0.085], [0.018, 0.105], [0.008, 0.125], [0.001, 0.13]].map(([x, y]) => new THREE.Vector2(x, y)), g = plain(new THREE.LatheGeometry(pts, 9)).rotateX(Math.PI / 2); g.computeVertexNormals(); return merge([{ geo: g, color: C(0x5f8a2c) }]);
}

export class Twigs {
  constructor(world) {
    this.world = world; this.time = 0; this.taken = new Map(); const rng = mulberry32(1807), o = this.o = new THREE.Object3D(); this.mat = surface({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8, detail: 0.35, scale: 30 });
    this.geo = { twig: twigGeometry(rng), leaf: leafGeometry(), seed: seedGeometry() }; this.mesh = {}; for (const k of ['twig', 'leaf']) { const m = this.mesh[k] = new THREE.InstancedMesh(this.geo[k], this.mat, N); m.count = 0; m.frustumCulled = false; m.castShadow = true; world.scene.add(m); }
    this.items = Array.from({ length: N }, (_, id) => { // two in three on the ground under the trees, the rest afloat
      const kind = STUFF[id % 5 < 3 ? 0 : 1], afloat = id % 3 === 2, z = (id / N - 0.5) * 230 + (rng() - 0.5) * 5, side = !afloat && id % 2 ? -1 : 1, d = afloat ? -3 - rng() * channelHalf(z) * 0.9 : 0.8 + rng() * 5, x = channelCenter(z) + side * (channelHalf(z) + d);
      return { id, kind, afloat, x, z, rot: rng() * TAU, ph: rng() * TAU, p: V(x, afloat ? 0 : terrainH(x, z) + 0.05, z), on: false };
    });
  }
  held(kind) { const m = new THREE.Mesh(this.geo[kind], this.mat); m.scale.setScalar(kind === 'leaf' ? 1.2 : kind === 'seed' ? 1.5 : 1.15); return m; }
  pick(id) { this.taken.set(id, this.time + 80); }
  update(dt, game) {
    this.time += dt; const n = { twig: 0, leaf: 0 }, me = game.bird, o = this.o; this.open = game.story.stage.id === 'nest';
    if (this.open) for (const q of this.items) {
      q.on = !(this.taken.get(q.id) > this.time); if (!q.on) continue; const t = this.time;
      if (q.afloat) { const x = q.x + Math.sin(t * 0.06 + q.ph) * 1.2, z = q.z + Math.cos(t * 0.05 + q.ph) * 1.2; q.p.set(x, game.water.heightAt(x, z) + 0.02, z); } else { const y = terrainH(q.x, q.z), lv = game.world.level(); q.p.y = Math.max(y, lv) + 0.05; }
      if (Math.abs(q.z - me.pos.z) > 90) continue; o.position.copy(q.p); o.rotation.set(q.afloat ? Math.sin(t * 1.1 + q.ph) * 0.08 : 0.06, q.rot + (q.afloat ? Math.sin(t * 0.2 + q.ph) * 0.5 : 0), 0); o.scale.setScalar(1.7); o.updateMatrix(); this.mesh[q.kind].setMatrixAt(n[q.kind]++, o.matrix);
    }
    for (const k of ['twig', 'leaf']) { this.mesh[k].count = n[k]; this.mesh[k].instanceMatrix.needsUpdate = true; }
    if (!this.open || game.state !== 'play' || me.carrying || me.inWater || me.tucked || me.floating || me.netted || me.blackout > 0 || me.speed > 12) return;
    for (const q of this.items) if (q.on && Math.abs(q.p.z - me.pos.z) < 1.2 && q.p.distanceTo(me.pos) < 1) { this.pick(q.id); return game.gathered(q); }
  }
  // the few nearest, for the markers
  near(p, n = 4) { return this.open ? this.items.filter((q) => q.on && q.p.distanceTo(p) < 60).sort((a, b) => a.p.distanceToSquared(p) - b.p.distanceToSquared(p)).slice(0, n) : []; }
}
