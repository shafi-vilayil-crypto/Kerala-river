// Fish, frogs and dragonflies, and the manager that also runs the wading birds (waders.js), crabs (crabs.js) and snakes (snakes.js).
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { TAU, clamp, lerp, smoothstep, approach, rand, pick, sign } from './util.js';
import { terrainH, merge } from './world.js';
import { RIVER, reach, channelCenter, channelHalf } from './river.js';
import { surface } from './materials.js';
import { fishGeometry } from './plumage.js';
import { Wader } from './waders.js';
import { Crabs } from './crabs.js';
import { Snakes } from './snakes.js';
import { U } from './materials.js';
import { prawnGeometry } from './deep.js';
import { KINDS, VALUE, today } from './rules.js';

const LOW = 40 - RIVER.length / 2, HOMES = () => Math.round(96 * (reach.top - LOW) / (RIVER.length - 40)); // single fish, by how much water there is

const W = CONFIG.world, tmp = new THREE.Vector3();
export const FISH = { // look: back, flank, belly. shy: how far off it notices a bird. big: too heavy for one
  paral: { r: 0.06, len: 0.2, tall: 0.024, value: 1, speed: 2.2, shy: 2.6, name: 'Paral', look: [0x56645c, 0xb8c4c0, 0xe8ece6] },
  manjakoori: { r: 0.1, len: 0.3, tall: 0.04, value: 2, speed: 1.6, shy: 2.6, name: 'Manjakoori', look: [0x5a4410, 0xc89a28, 0xf0dc98] }, // yellow catfish, hugs the bed
  karimeen: { r: 0.12, len: 0.27, tall: 0.085, value: 3, speed: 1.3, shy: 3.2, name: 'Karimeen', look: [0x2e3818, 0x7d8a3c, 0xb8b06a] },
  varaal: { r: 0.12, len: 0.46, tall: 0.045, value: 5, speed: 2.0, shy: 4.6, name: 'Varaal', look: [0x23261a, 0x5c5a3a, 0xc9bf9a] }, // snakehead, rests under the reeds
  kuyil: { r: 0.18, len: 0.62, tall: 0.085, value: 10, speed: 2.4, shy: 6.0, big: true, name: 'Kuyil', look: [0x4a4a22, 0xc79a34, 0xf0e2b4] }, // mahseer, the prize of the river
  chemmeen: { r: 0.1, len: 0.3, tall: 0.05, value: 12, speed: 0, shy: 2, name: 'Chemmeen', look: [0x6d8088, 0x93a59a, 0xb8683c], prawn: true }, // the big river prawn, see deep.js
  thilapia: { r: 0.12, len: 0.29, tall: 0.078, value: 3, speed: 1.2, shy: 0, name: 'Thilapia', look: [0x3f4644, 0x8f968c, 0xcfc9b4] }, // only in the pond of the fish farm, see farm.js
};

for (const k of KINDS) FISH[k].value = VALUE[k];
let nextId = 1; const WELL = new THREE.Color(1, 1, 1), PALE = new THREE.Color(0.62, 0.55, 0.36), ROSY = new THREE.Color(1.35, 0.86, 0.58), SILVER = new THREE.Color(1.25, 1.35, 1.4);
const BREEDS = ['karimeen', 'manjakoori', 'varaal'], RIPE = 0.13, YOUNG = 0.17; // how many are full of eggs, and how many are still small

export class Fish {
  constructor(kind, x, y, z, school) {
    const s = FISH[kind];
    this.deepest = this.big ? 2.6 : rand(1.2, 2.5); this.id = nextId++; this.kind = kind; this.big = !!s.big; this.shy = s.shy; this.r = s.r; this.value = s.value; this.name = s.name; this.maxSpeed = s.speed; this.school = school;
    this.pos = new THREE.Vector3(x, y, z); this.vel = new THREE.Vector3(rand(-1, 1), 0, rand(-1, 1)).setLength(s.speed * 0.5);
    this.phase = rand(TAU); this.panic = 0; this.t = rand(10); this.lane = rand(-0.9, 0.9);
  }
  // 'ripe' full of eggs, 'young' too small to have bred, or ''. It follows from the number, so all friends see the same.
  get age() { if (!BREEDS.includes(this.kind) || this.weak) return ''; const u = (this.id * 0.569840291) % 1; return u < RIPE ? 'ripe' : u < RIPE + YOUNG ? 'young' : ''; }
  update(dt, bird, water, game) {
    this.t += dt;
    const p = this.pos, v = this.vel;
    const surf = water.heightAt(p.x, p.z), bed = terrainH(p.x, p.z);
    if (p.y > surf) { // jumping
      v.y -= 11 * dt; p.addScaledVector(v, dt);
      if (p.y <= surf) { water.splash(p.x, p.z, 0.25); game.particles.spray(p.x, surf, p.z, 2, 8); }
      return;
    }
    const a = new THREE.Vector3();
    // Fish fear splashes and shadows. A bird sitting still is part of the tree, so waiting pays.
    this.panic = approach(this.panic, 0, 1.3, dt);
    for (const b of game.flock) {
      const d = p.distanceTo(b.pos), low = b.pos.y - surf, reach = b.inWater ? this.shy * 1.25 : b.perched ? 0 : b.tucked ? this.shy * 0.42 : low < 2.4 ? this.shy : 0; if (d > reach) continue;
      if (this.panic < 0.3) { this.driver = b.id; this.drivenAt = game.time; }
      this.panic = 1; a.subVectors(p, b.pos).normalize().multiplyScalar(30);
    }
    for (const w of water.splashes) if (w.w > 0.3 && water.time - w.z < 0.35 && Math.hypot(p.x - w.x, p.z - w.y) < this.shy * 1.3) { this.panic = Math.max(this.panic, 0.8); a.x += (p.x - w.x) * 6; a.z += (p.z - w.y) * 6; }
    this.phase += dt * 0.6;
    a.x += Math.cos(this.phase * 1.3 + this.t) * 1.2; a.z += Math.sin(this.phase * 0.9) * 1.2; a.y += Math.sin(this.phase) * 0.4;
    if (this.school) { a.addScaledVector(tmp.subVectors(this.school, p), 0.55); a.addScaledVector(this.school.v, 2.2); } // stay with the shoal and point the same way
    const air = game.hyacinth.choke(p.z), gasp = air > 0.35; this.weak = (this.id * 0.754877) % 1 < clamp((air - 0.2) * 1.7, 0, 0.95); // starved fish hang under the surface, slow and pale
    const prefY = gasp && this.weak ? surf - 0.3 : this.big ? Math.max(bed + 0.9, surf - 2.6) : this.kind === 'varaal' ? Math.max(bed + 0.3, surf - 0.7) : this.kind === 'karimeen' ? bed + 0.6 : this.kind === 'manjakoori' ? bed + 0.35 : this.school ? this.school.y + this.lane : lerp(surf - 0.6, bed + 1, 0.4);
    a.y += (Math.max(prefY, surf - this.deepest) - p.y) * 0.8; // never deeper than a kingfisher can go
    if (p.y > surf - 0.25) a.y -= 6;
    if (p.y < bed + 0.3) a.y += 8;
    // stay in the channel
    const cx = channelCenter(p.z);
    if (terrainH(p.x, p.z) > (this.kind === 'varaal' ? -0.55 : -1.2)) a.x += (cx - p.x) * 0.6; else if (this.kind === 'varaal' && terrainH(p.x, p.z) < -1.6) a.x -= (cx - p.x) * 0.25;
    if (p.z > reach.top - 30 || p.z < 30 - RIVER.length / 2) a.z -= sign(p.z) * 4;
    v.addScaledVector(a, dt);
    const max = this.maxSpeed * (1 + this.panic * 2.5) * (this.weak ? 0.45 : 1);
    if (v.length() > max) v.setLength(max);
    v.multiplyScalar(1 / (1 + 1.2 * dt));
    p.addScaledVector(v, dt); if (this.at) { const k = 1 - Math.exp(-3 * dt); p.x += (this.at[0] - p.x) * k; p.y += (this.at[1] - p.y) * k; p.z += (this.at[2] - p.z) * k; } // what the host says
    p.y = clamp(p.y, bed + 0.15, surf - 0.05);
    if (this.kind === 'paral' && p.y > surf - 1 && this.panic < 0.2 && Math.random() < dt * 0.01) {
      v.y = 2.8; v.x = rand(-0.5, 0.5); p.y = surf + 0.01; water.splash(p.x, p.z, 0.2);
    }
  }
}

// ---------------------------------------------------------------- frogs (thavala) on the lotus pads
class Frog {
  constructor(scene, pad, geo, mat) { this.pad = pad; this.mesh = new THREE.Mesh(geo, mat); this.mesh.castShadow = true; scene.add(this.mesh); this.pos = this.mesh.position; this.vel = new THREE.Vector3(); this.state = 'sit'; this.timer = 0; this.yaw = rand(TAU); }
  update(dt, bird, water, game) {
    const p = this.pos, home = this.pad; this.mesh.visible = Math.abs(home.z - bird.pos.z) < 90; if (!this.mesh.visible && this.state === 'sit') return;
    if (this.state === 'sit') {
      p.set(home.x, water.heightAt(home.x, home.z) + 0.05, home.z);
      if (bird.speed > 3 && p.distanceTo(bird.pos) < 4.5) { this.state = 'jump'; this.yaw = Math.atan2(p.x - bird.pos.x, p.z - bird.pos.z); this.vel.set(Math.sin(this.yaw) * 2.4, 3, Math.cos(this.yaw) * 2.4); game.fx.croak(); }
    } else if (this.state === 'jump') {
      this.vel.y -= 11 * dt; p.addScaledVector(this.vel, dt);
      if (this.vel.y < 0 && p.y < water.heightAt(p.x, p.z)) { water.splash(p.x, p.z, 0.2); game.particles.spray(p.x, 0, p.z, 1.6, 8); this.state = 'gone'; this.timer = rand(5, 12); this.mesh.visible = false; }
    } else { this.mesh.visible = false; this.timer -= dt; if (this.timer <= 0) this.state = 'sit'; }
    this.mesh.rotation.set(this.state === 'jump' ? -this.vel.y * 0.2 : 0, this.yaw, 0);
  }
  dispose() {}
}
function frogGeometry() {
  const parts = [], ball = (r, sx, sy, sz, x, y, z, c) => { const g = new THREE.SphereGeometry(r, 12, 9); g.scale(sx, sy, sz); g.translate(x, y, z); parts.push({ geo: g, color: new THREE.Color(c) }); };
  ball(0.055, 0.9, 0.7, 1.25, 0, 0.02, 0, 0x4f7a22); ball(0.05, 0.85, 0.5, 1.1, 0, 0, 0.01, 0xb8c078); ball(0.04, 1.05, 0.7, 0.9, 0, 0.035, 0.06, 0x5b8a28);
  for (const s of [-1, 1]) { ball(0.013, 1, 1, 1, s * 0.025, 0.066, 0.065, 0x6a9430); ball(0.008, 1, 1, 1, s * 0.031, 0.069, 0.071, 0x0a0a06); ball(0.03, 0.7, 0.7, 1.6, s * 0.05, 0, -0.035, 0x456c1e); ball(0.015, 0.8, 0.8, 1.7, s * 0.045, -0.012, 0.05, 0x4f7a22); }
  return merge(parts);
}

// ---------------------------------------------------------------- dragonflies (thumbi) patrolling the water
// Dusty, quiet colours, as on the real ones, and only there when you pass close by. They rest at night and in rain.
const THUMBI = [0x857a62, 0x8c8068, 0x7c6f58, 0x6b5148, 0x68705f, 0x68727a]; // wandering glider (most of them), ditch jewel, marsh hawk, ground skimmer
class Dragonflies {
  constructor(scene, n = 16) {
    const parts = [], C = (v) => new THREE.Color(v, v, v), add = (geo, v) => parts.push({ geo, color: C(v) });
    for (let i = 0; i < 7; i++) { const g = new THREE.CylinderGeometry(0.0030 - i * 0.00016, 0.0028 - i * 0.00016, 0.0096, 7); g.rotateX(Math.PI / 2); g.translate(0, 0, -0.017 - i * 0.0098); add(g, i > 4 ? 0.42 : i % 2 ? 0.72 : 0.92); } // a ringed tail, dark at the end
    const th = new THREE.SphereGeometry(0.0066, 10, 8); th.scale(0.9, 1.05, 1.55); th.translate(0, 0.0008, -0.003); add(th, 0.66); for (const s of [-1, 1]) { const e = new THREE.SphereGeometry(0.0044, 9, 7); e.translate(s * 0.0032, 0.0012, 0.0098); parts.push({ geo: e, color: new THREE.Color(0.30, 0.22, 0.17) }); }
    this.body = new THREE.InstancedMesh(merge(parts), surface({ vertexColors: true, roughness: 0.72, detail: 0.2, scale: 120, bump: 0 }), n);
    const w = []; for (const [z, wide, back] of [[0.001, 0.0052, 0.05], [-0.007, 0.0074, -0.10]]) for (const s of [-1, 1]) {
      const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(0.012, wide * 0.35, 0.034, wide * 0.5, 0.047, wide * 0.1); sh.bezierCurveTo(0.050, -wide * 0.4, 0.040, -wide * 1.25, 0.022, -wide * 1.35); sh.bezierCurveTo(0.010, -wide * 1.3, 0.003, -wide * 0.8, 0, 0);
      const g = new THREE.ShapeGeometry(sh, 7), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); P.setXYZ(i, s * (x + 0.002), x * 0.42, z + y + x * back); } w.push({ geo: g, color: C(1) }); // raised towards the tip: turning it over in height is a wing beat
    }
    this.film = new THREE.MeshBasicMaterial({ color: 0xc9cfc4, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }); this.wing = new THREE.InstancedMesh(merge(w), this.film, n); this.wing.layers.set(1);
    this.body.frustumCulled = this.wing.frustumCulled = false; scene.add(this.body, this.wing);
    this.list = Array.from({ length: n }, (_, i) => { this.body.setColorAt(i, new THREE.Color(THUMBI[i % 9 < 5 ? i % 3 : 3 + i % 3])); return { p: new THREE.Vector3(0, 1, 9999), v: new THREE.Vector3(), to: new THREE.Vector3(), yaw: 0 }; }); this.d = new THREE.Object3D();
  }
  update(dt, bird, t, eye = bird.pos) {
    const awake = smoothstep(0.50, 0.68, U.uDay.value) * (1 - smoothstep(0.15, 0.4, U.uRain.value)); this.body.visible = this.wing.visible = awake > 0.02; if (!this.body.visible) return;
    this.film.color.setRGB(0.62, 0.65, 0.60).multiplyScalar(0.35 + 0.65 * U.uDay.value);
    this.list.forEach((f, i) => {
      const spot = (z) => { const s = pick([-1, 1]), x = channelCenter(z) + s * (channelHalf(z) - rand(0, 9)); return [x, Math.max(terrainH(x, z), U.uLevel.value) + rand(0.4, 1.8), z]; };
      if (Math.abs(f.p.z - bird.pos.z) > 40) { f.p.set(...spot(bird.pos.z + rand(-34, 34))); f.to.copy(f.p); }
      if (Math.random() < dt * 0.5) f.to.set(...spot(f.p.z + rand(-6, 6))); // hang still, then dart
      f.v.x = approach(f.v.x, clamp((f.to.x - f.p.x) * 3, -4, 4), 5, dt); f.v.y = approach(f.v.y, (f.to.y - f.p.y) * 3, 5, dt); f.v.z = approach(f.v.z, clamp((f.to.z - f.p.z) * 3, -4, 4), 5, dt); f.p.addScaledVector(f.v, dt); if (Math.hypot(f.v.x, f.v.z) > 0.25) f.yaw = Math.atan2(f.v.x, f.v.z);
      const size = 1.45 * awake * (1 - smoothstep(5, 10, f.p.distanceTo(eye))) + 1e-5, D = this.d; // far away there is nothing to see
      D.position.copy(f.p); D.position.y += Math.sin(t * 3 + i * 2.1) * 0.012; D.rotation.set(0, f.yaw, 0); D.scale.setScalar(size); D.updateMatrix(); this.body.setMatrixAt(i, D.matrix); D.scale.y = size * (0.12 + Math.sin(t * 90 + i)); D.updateMatrix(); this.wing.setMatrixAt(i, D.matrix);
    });
    this.body.instanceMatrix.needsUpdate = this.wing.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- manager
export class Creatures {
  constructor(scene, world, water) {
    this.scene = scene; this.world = world; this.water = water;
    this.fish = []; this.schools = [];
    this.geos = {}; this.held = {}; this.inst = {}; this.mat = surface({ vertexColors: true, roughness: 0.28, metalness: 0.35, detail: 0.15, scale: 40, bump: 0.001, envMapIntensity: 1.2 });
    for (const [k, f] of Object.entries(FISH)) { if (f.prawn) { this.geos[k] = this.held[k] = prawnGeometry(); this.inst[k] = new THREE.InstancedMesh(this.geos[k], this.mat, 48); this.inst[k].count = 0; continue; } this.geos[k] = fishGeometry(f.len, f.tall, ...f.look); this.held[k] = fishGeometry(Math.max(f.len, 0.24), Math.max(f.tall, 0.028), ...f.look, 0.75); this.inst[k] = new THREE.InstancedMesh(this.geos[k], this.mat, k === 'paral' ? 620 : 130); }
    for (const m of Object.values(this.inst)) { m.frustumCulled = false; m.layers.set(2); m.setColorAt(0, WELL); scene.add(m); } // layer 2: under water there is nothing for the mirror to see
    this.dummy = new THREE.Object3D();
    this.waders = [['heron', 62, 1], ['egret', -34, 1], ['egret', 118, -1], ['heron', -190, -1], ['stork', 196, 1], ['egret', -300, 1], ['heron', 455, 1], ['stork', -540, -1]].map(([k, z, side]) => new Wader(scene, k, z, side));
    { const t = today(Date.now()); if (t.visitor === 'crane' || t.visitor === 'stork' || t.visitor === 'egret') this.waders.push(new Wader(scene, t.visitor, t.z, 1, { visitor: true })); } // today's visitor
    this.crabs = new Crabs(scene, world); this.snakes = new Snakes(scene, world); this.gone = new Set(); this.told = null;
    const fg = frogGeometry(), fm = surface({ vertexColors: true, roughness: 0.3, detail: 0.3, scale: 40 }); this.frogs = world.lotusData.filter((l, i) => l.s > 0.45 && i % 6 === 0).map((l) => new Frog(scene, l, fg, fm));
    this.dragonflies = new Dragonflies(scene);
    this.reset();
  }

  reset() {
    this.fish = []; this.schools = []; this.respawn = 0;
    for (let s = 0; s < 20; s++) {
      const z = rand(LOW, reach.top - 40), x = channelCenter(z) + rand(-0.5, 0.5) * channelHalf(z);
      const school = new THREE.Vector3(x, rand(-2.6, -1.1), z); school.t = rand(10); school.v = new THREE.Vector3();
      this.schools.push(school);
      for (let i = 0; i < 26; i++) this.fish.push(new Fish('paral', x + rand(-2, 2), school.y + rand(-0.6, 0.6), z + rand(-2, 2), school));
    }
    for (let i = 0; i < HOMES(); i++) this.add(i % 16 === 0 ? 'kuyil' : i % 5 === 0 ? 'varaal' : i % 3 ? 'karimeen' : 'manjakoori', rand(LOW, reach.top - 40));
  }
  // the river above z = from has opened: more water, more fish
  settle(from) { if (this.told) return; const room = 96 * (reach.top - from) / (RIVER.length - 40); for (let n = this.fish.filter((f) => !f.school && f.pos.z > from).length; n < room; n++) this.add(pick(['karimeen', 'karimeen', 'manjakoori', 'varaal', 'kuyil']), rand(from + 20, reach.top - 40)); }
  wade(kind, z, side) { this.waders.push(new Wader(this.scene, kind, z, side)); }
  add(kind, z) { const reedy = kind === 'varaal', x = channelCenter(z) + (reedy ? pick([-1, 1]) * rand(0.86, 0.95) : rand(-0.7, 0.7)) * channelHalf(z); this.fish.push(new Fish(kind, x, terrainH(x, z) + 0.8, z, null)); }

  update(dt, bird, game) {
    const water = this.water;
    for (const s of this.schools) {
      s.t += dt;
      // a school that drifted far away quietly relocates ahead of the player
      if (Math.abs(s.z - bird.pos.z) > 160) {
        s.z = clamp(bird.pos.z + rand(40, 110) * sign(Math.sin(s.t * 7)), LOW, reach.top - 40);
        s.x = channelCenter(s.z) + rand(-0.5, 0.5) * channelHalf(s.z);
        for (const f of this.fish) if (f.school === s) f.pos.set(s.x + rand(-1, 1), s.y + rand(-0.5, 0.5), s.z + rand(-1, 1));
      }
      s.v.x = approach(s.v.x, Math.sin(s.t * 0.3) * 0.8, 0.5, dt); s.v.z = approach(s.v.z, Math.cos(s.t * 0.21) * 0.8, 0.5, dt);
      s.addScaledVector(s.v, dt);
      const cx = channelCenter(s.z), lim = channelHalf(s.z) * 0.62; if (Math.abs(s.x - cx) > lim) s.x = cx + sign(s.x - cx) * lim;
      s.y = clamp(s.y, terrainH(s.x, s.z) + 1.2, -0.8);
      if (Math.random() < dt * 0.1) s.y += rand(-1, 1);
    }
    this.tick = (this.tick || 0) + 1; // fish out of sight think every fourth frame
    for (const f of this.fish) if (!f.tame && f !== game.first.fish) f.absent = (f.id * 0.61803) % 1 > game.fishShare(f.pos.z); // a dirty stretch holds fewer fish
    this.fish.forEach((f, i) => { const near = Math.abs(f.pos.z - bird.pos.z) < 45; if (near) f.update(dt, bird, water, game); else if ((i + this.tick) % 4 === 0) f.update(dt * 4, bird, water, game); });
    this.respawn += dt;
    if (this.respawn > 10 && this.fish.reduce((n, f) => n + !f.tame, 0) < 554 + HOMES() && !game.net.guest) {
      this.respawn = 0;
      this.add(pick(['karimeen', 'karimeen', 'manjakoori', 'manjakoori', 'varaal', Math.random() < 0.35 ? 'kuyil' : 'karimeen']), clamp(bird.pos.z + rand(30, 80) * pick([-1, 1]), LOW, reach.top - 40));
    }
    for (const w of this.waders) w.update(dt, game.flock, game);
    this.crabs.update(dt, game.flock, game); this.snakes.update(dt, game.flock, game);
    for (const f of this.frogs) f.update(dt, bird, water, game);
    this.dragonflies.update(dt, bird, game.time, game.camera.position);
    this.render(game.camera);
  }

  render(cam) {
    const e = cam.matrixWorld.elements;
    const counts = {}; for (const k of Object.keys(FISH)) counts[k] = 0;
    const d = this.dummy, target = new THREE.Vector3();
    for (const f of this.fish) {
      if (f.absent) continue; const m = this.inst[f.kind]; { const x = f.pos.x - e[12], y = f.pos.y - e[13], z = f.pos.z - e[14], q = x * x + y * y + z * z; if (q > 3600 || q > 9 && x * e[8] + y * e[9] + z * e[10] > 0) continue; } // too far off, or behind you
      d.position.copy(f.pos);
      target.copy(f.pos).add(f.vel.lengthSq() > 0.0001 ? f.vel : tmp.set(0, 0, 1)); if (counts[f.kind] >= m.instanceMatrix.count) continue;
      d.lookAt(target);
      d.rotation.y += Math.sin(f.t * 12) * 0.08;
      const age = f.age; if (age === 'ripe') d.scale.set(1.5, 1.14, 1.06); else d.scale.setScalar(age === 'young' ? 0.52 : 1);
      d.updateMatrix();
      m.setColorAt(counts[f.kind], f.weak ? PALE : age === 'ripe' ? ROSY : age === 'young' ? SILVER : WELL); m.setMatrixAt(counts[f.kind]++, d.matrix);
    }
    for (const k of Object.keys(this.inst)) { this.inst[k].count = counts[k]; this.inst[k].instanceMatrix.needsUpdate = true; if (this.inst[k].instanceColor) this.inst[k].instanceColor.needsUpdate = true; }
  }

  give(bird, kind, age = '') { const F = FISH[kind], m = new THREE.Mesh(this.held[kind], this.mat); if (age === 'ripe') m.scale.set(1.4, 1.12, 1.05); if (age === 'young') m.scale.setScalar(0.6); bird.carry(m, { kind, value: F.value, name: F.name, big: !!F.big, alive: 0, ripe: age === 'ripe', young: age === 'young' }); }

  // A kingfisher locks on in the last metres of a dive: bend the stoop a little toward the fish it is aimed at.
  aim(bird, dt) {
    if (!bird.tucked || bird.carrying || bird.speed < 4) return; const v = bird.vel, sp = v.length(); let best = null, miss = 1.7;
    for (const f of this.fish) { if (f.absent || Math.abs(f.pos.z - bird.pos.z) > 9) continue; tmp.subVectors(f.pos, bird.pos); const along = tmp.dot(v) / sp; if (along < 0.2 || along > 9) continue; const off = Math.sqrt(Math.max(tmp.lengthSq() - along * along, 0)); if (off < miss && f.age !== 'young') { miss = off; best = f; } } // it never aims for the small ones
    if (!best) return; tmp.subVectors(best.pos, bird.pos).addScaledVector(best.vel, 0.12).normalize().multiplyScalar(sp); v.lerp(tmp, 1 - Math.exp(-(bird.inWater ? 7 : 4) * dt)).setLength(sp); bird.yaw = Math.atan2(v.x, v.z);
  }

  tryCatch(bird, game) {
    if (bird.carrying || !bird.inWater || bird.speed < CONFIG.bird.catchSpeed || bird.blackout > 0) return;
    const beak = bird.pos.clone().addScaledVector(bird.headDir(), 0.3);
    for (let i = 0; i < this.fish.length; i++) {
      const f = this.fish[i]; if (f.absent || (game.first.on && (f.weak || f.age || f.big)) || Math.min(f.pos.distanceTo(beak), f.pos.distanceTo(bird.pos)) > CONFIG.bird.catchRadius + f.r + (game.first.on ? 0.7 : 0) || f.loose > game.time) continue;
      const planned = game.net.together && (f.tame ? game.farm.planned(f) : f.driver && f.driver !== game.net.me && game.time - f.drivenAt < 6); // a friend drove it to you
      if (f.big && !planned && !(bird.entry >= 21)) { f.loose = game.time + 2; f.panic = 1; bird.vel.multiplyScalar(0.3); game.fx.thud(); game.toast(game.net.together ? 'Too strong alone! Let a friend drive it toward you' : 'Too strong! Dive faster, from higher up', '#ffd27a'); return; }
      this.fish.splice(i, 1); this.give(bird, f.kind, f.age); if (f.value >= CONFIG.struggle.from && !f.tame && !f.age) bird.carrying.alive = CONFIG.struggle.seconds; bird.carrying.planned = !!planned; const dirt = game.litter.clean(f.pos.z); bird.carrying.weak = !!f.weak; if (f.weak) bird.carrying.alive = 0; bird.carrying.sick = !game.first.on && !f.weak && !f.tame && !f.age && Math.random() < (0.5 - dirt) * 0.7;
      for (let k = 0; k < 6; k++) game.particles.bubble(bird.pos.x, bird.pos.y, bird.pos.z);
      game.caught(f, planned); return;
    }
  }

  // ---------------------------------------------------------------- keeping friends' rivers the same
  // The host tells: the larger fish near its friends, the wading birds, and any crab on the climb.
  snapshot(flock, divers) {
    const r = (v) => Math.round(v * 20) / 20, f = []; for (const q of this.fish) { if (q.school || f.length > 40) continue; if (flock.some((b, i) => i && Math.abs(b.pos.z - q.pos.z) < 40)) f.push([q.id, KINDS.indexOf(q.kind), r(q.pos.x), r(q.pos.y), r(q.pos.z)]); }
    return { f, h: this.waders.map((w) => w.tell(r)), c: [...this.crabs.list.filter((c) => c.raider).map((c) => [c.i, r(c.p.x), r(c.p.y), r(c.p.z), c.state === 'fall' ? 2 : c.state === 'steal' ? 1 : c.state === 'swim' ? 3 : c.cling ? 4 : 0, r(c.yaw)]), ...this.snakes.tell(r)], k: divers.tell(r) }; // snakes are numbered from 100
  }
  becomeGuest() { this.gone.clear(); this.fish = this.fish.filter((f) => f.school); this.told = new Map(); for (const c of this.crabs.list) if (c.raider) { c.raider = false; c.state = 'gone'; } this.snakes.clear(); }
  becomeHost() { this.snakes.alone(); this.told = null; for (const f of this.fish) { f.at = null; nextId = Math.max(nextId, f.id + 1); } let n = this.fish.filter((f) => !f.school).length; while (n++ < HOMES()) this.add(pick(['karimeen', 'karimeen', 'manjakoori', 'varaal']), rand(LOW, reach.top - 40)); for (const w of this.waders) w.to = null; }
  hear(m, game) {
    if (!this.told) return; const now = game.time;
    for (const [id, k, x, y, z] of m.f || []) { let f = this.told.get(id); if (!f) { f = new Fish(KINDS[k] || 'karimeen', x, y, z, null); f.id = id; this.told.set(id, f); this.fish.push(f); } if (this.gone.has(id)) continue; f.at = [x, y, z]; f.heard = now; }
    for (const [id, f] of this.told) if (now - f.heard > 4 || !this.fish.includes(f)) { this.told.delete(id); const i = this.fish.indexOf(f); if (i >= 0) this.fish.splice(i, 1); }
    (m.h || []).forEach((h, i) => this.waders[i] && this.waders[i].hear(h)); this.crabs.hear((m.c || []).filter((c) => c[0] < 100), game); this.snakes.hear((m.c || []).filter((c) => c[0] >= 100), game);
  }
  take(id) { this.gone.add(id); const i = this.fish.findIndex((f) => f.id === id && !f.school); if (i >= 0) this.fish.splice(i, 1); }
}
