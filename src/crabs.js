// Mud crabs: carapace with a saw-tooth rim, two claws and eight jointed legs. They pick over the
// banks all day; once the eggs have hatched, a few swim across for the young and climb the bank.
// On the water they pinch hard but one blow turns them away; on the wall they may cling on and hurry.
import * as THREE from 'three';
import { TAU, clamp, lerp, approach, rand, sign } from './util.js';
import { surface, U } from './materials.js';
import { CONFIG } from './config.js';
import { terrainH, merge } from './world.js';
import { channelCenter, channelHalf } from './river.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), W = CONFIG.world, N = 30, SIZE = 1.5;
// a tapering bent tube, a little flattened, with colour running along it
function bone(pts, r, c0, c1, flat = 1, seg = 8, sides = 8) {
  const cv = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(cv, seg, 1, sides), p = g.attributes.position, c = V(0, 0, 0), col = [], a = new THREE.Color(c0), b = new THREE.Color(c1), t = new THREE.Color();
  for (let i = 0; i <= seg; i++) { const u = i / seg, f = u * (r.length - 1), k = Math.min(Math.floor(f), r.length - 2), R = lerp(r[k], r[k + 1], f - k); cv.getPointAt(u, c); t.copy(a).lerp(b, u); for (let j = 0; j <= sides; j++) { const q = i * (sides + 1) + j; p.setXYZ(q, c.x + (p.getX(q) - c.x) * R, c.y + (p.getY(q) - c.y) * R, c.z + (p.getZ(q) - c.z) * R * flat); col.push(t.r, t.g, t.b); } }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return { geo: g, color: null };
}
function shell() { // wider than long, domed, with nine teeth down each side of the front
  const pos = [], col = [], idx = [], R = 14, S = 72, dark = new THREE.Color(0x3a3418), light = new THREE.Color(0x7d6a34), rim = new THREE.Color(0x9a6a34), pale = new THREE.Color(0xcdbf94), c = new THREE.Color();
  for (let i = 0; i <= R; i++) for (let j = 0; j <= S; j++) {
    const v = i / R * Math.PI, a = j / S * TAU, k = Math.sin(v), front = Math.sin(a), side = Math.abs(Math.cos(a)), tooth = front > 0.12 && front < 0.96 ? (1 - Math.abs(((a * 11.5 / Math.PI) % 1) * 2 - 1)) * 0.007 * Math.pow(k, 8) : 0;
    const w = 0.082 * (1 + 0.14 * Math.pow(side, 6)) + tooth, l = (front > 0 ? 0.052 : 0.046 * (1 - 0.18 * side)) + tooth, x = Math.cos(a) * w * k, z = front * l * k, top = Math.cos(v) > 0, bump = top ? 0.0022 * Math.sin(x * 130) * Math.cos(z * 150) * k : 0;
    pos.push(x, Math.cos(v) * (top ? 0.030 : 0.017) + bump, z); c.copy(top ? dark : pale).lerp(top ? light : rim, top ? 0.5 + 0.5 * Math.sin(x * 70 + z * 40) * Math.cos(z * 90) : 0.25).lerp(rim, Math.pow(k, 10) * 0.7); col.push(c.r, c.g, c.b);
    if (i < R && j < S) { const q = i * (S + 1) + j; idx.push(q, q + 1, q + S + 1, q + 1, q + S + 2, q + S + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); const parts = [{ geo: g, color: null }];
  for (const s of [-1, 1]) { parts.push(bone([V(s * 0.016, 0.006, 0.047), V(s * 0.019, 0.018, 0.054), V(s * 0.020, 0.027, 0.056)], [0.0032, 0.0026, 0.0028], 0x6a5a2c, 0x6a5a2c)); const e = new THREE.SphereGeometry(0.0052, 12, 10); e.translate(s * 0.020, 0.030, 0.0565); parts.push({ geo: e, color: new THREE.Color(0x080706) }); for (let k = 0; k < 2; k++) parts.push(bone([V(s * 0.007, 0.004, 0.050), V(s * (0.010 + k * 0.012), 0.012, 0.072), V(s * (0.014 + k * 0.022), 0.010, 0.088)], [0.001, 0.0007, 0.0003], 0x8a5a30, 0x8a5a30, 1, 5, 4)); }
  for (const s of [-1, 1]) for (const [x, w] of [[0.005, 0.0042]]) parts.push(bone([V(s * x, -0.004, 0.049), V(s * x, -0.013, 0.050)], [w, w * 0.8], 0xb09a64, 0xc8b888, 0.5, 3, 7)); // mouth plates
  return merge(parts);
}
// the leg starts at the origin and runs out along +x: up, over the knee and down to a point
const leg = () => merge([bone([V(0, 0, 0), V(0.028, 0.013, 0), V(0.052, 0.021, 0)], [0.0068, 0.0078, 0.0058], 0x6a5c2e, 0x7d6632, 0.62), bone([V(0.050, 0.021, 0), V(0.068, 0.010, 0), V(0.084, -0.010, 0)], [0.0060, 0.0056, 0.0044], 0x7d6632, 0x8a5e30, 0.62), bone([V(0.083, -0.009, 0), V(0.093, -0.026, 0), V(0.096, -0.044, 0)], [0.0042, 0.0028, 0.0006], 0x8a5e30, 0x2c1c10, 0.7)]);
const claw = () => merge([bone([V(0, 0, 0), V(0.030, 0.006, 0.010), V(0.052, 0.006, 0.030)], [0.010, 0.013, 0.010], 0x6a5a2c, 0x7a5a2c), bone([V(0.052, 0.006, 0.028), V(0.060, 0.007, 0.052), V(0.050, 0.006, 0.076), V(0.041, 0.004, 0.090)], [0.010, 0.0205, 0.0185, 0.010], 0x7a5a2c, 0xa8602c, 1, 12, 12), bone([V(0.049, 0.004, 0.082), V(0.043, 0.000, 0.104), V(0.028, -0.001, 0.122)], [0.0105, 0.0072, 0.0012], 0xa8602c, 0xd8c8a0, 0.8), bone([V(0.036, 0.012, 0.080), V(0.027, 0.013, 0.102), V(0.022, 0.006, 0.120)], [0.0085, 0.0062, 0.0012], 0xa8602c, 0xd8c8a0, 0.8)]);

export class Crabs {
  constructor(scene, world) {
    this.world = world; const m = surface({ vertexColors: true, roughness: 0.42, detail: 0.35, scale: 55, bump: 0.0022, envMapIntensity: 0.9 }), inst = (g, n) => { const q = new THREE.InstancedMesh(g, m, n); q.frustumCulled = false; q.castShadow = q.receiveShadow = true; q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.layers.set(2); scene.add(q); return q; }; // layer 2: too small to be missed in the mirror
    this.body = inst(shell(), N); this.legs = inst(leg(), N * 8); this.claws = inst(claw(), N * 2); this.list = Array.from({ length: N }, (_, i) => ({ p: V(0, -99, 0), up: V(0, 1, 0), yaw: rand(TAU), t: rand(9), walk: 0, dir: 1, timer: 0, state: 'gone', raider: false, hp: 1, v: V(0, 0, 0), s: SIZE * rand(0.75, 1.2), i, cool: 0, grip: 0 })); this.o = new THREE.Object3D(); this.b = new THREE.Object3D(); this.mx = new THREE.Matrix4();
    this.nextRaid = 20; this.raiders = 0;
  }
  // a crab somewhere on the bank near this place along the river
  seat(c, z) { const side = Math.random() < 0.5 ? -1 : 1; if (side < 0 && Math.abs(z) < W.wallZ + 2) z += sign(z) * 34; const d = rand(-0.5, 2.2); c.p.set(channelCenter(z) + side * (channelHalf(z) + d), 0, z); c.p.y = terrainH(c.p.x, c.p.z); if (c.p.y < U.uLevel.value - 0.6) c.p.y = U.uLevel.value; c.state = 'roam'; c.raider = false; c.up.set(0, 1, 0); c.timer = rand(1, 4); c.v.set(0, 0, 0); }
  raid(count = 1) { let n = 0; for (const c of this.list) { if (n >= count) break; if (c.raider || c.state === 'fall') continue; c.raider = true; c.cling = false; c.cool = 0; c.state = 'swim'; c.p.set(W.wallX + rand(14, 18), U.uLevel.value - 0.02, clamp(rand(-1, 1) * 11 + this.world.nest.z, -20, 20)); c.up.set(0, 1, 0); c.dir = 1; c.grip = rand(0.34, 0.5); n++; } return n; }
  get climbers() { return this.list.filter((c) => c.raider && c.state !== 'gone'); }
  knock(c, from, game) { c.state = 'fall'; c.v.set(rand(1.6, 3), rand(1.5, 2.6), rand(-1.4, 1.4)); c.spin = rand(-9, 9); game.fx.clack(); game.particles.mud(c.p.x, c.p.y, c.p.z, 3); }
  open(p) { return p.x > W.wallX + CONFIG.fight.near; } // still out on the water
  hit(c, game) { // the host decides: off it goes, or, on the wall, it may cling on once and hurry
    if (c.state !== 'swim' && c.state !== 'climb' && c.state !== 'steal') return ''; if (!this.open(c.p) && !c.cling && Math.random() < CONFIG.fight.dart) { c.cling = true; c.grip *= 2.1; if (c.state === 'steal') c.timer = Math.min(c.timer, 2.2); game.fx.clack(); game.darted('crab'); return 'dart'; }
    this.knock(c, null, game); return 'off';
  }
  steal(c) { // off it goes. It comes for the young, so there is no egg to be seen
    c.state = 'fall'; c.v.set(1.5, 1, 0); c.spin = 3; }
  hear(list, game) { // a friend's screen: raiders come from the host
    const on = new Set(list.map((c) => c[0])); for (const [i, x, y, z, st, yaw] of list) { const c = this.list[i]; if (!c) continue; if (!c.raider) { c.raider = true; c.hp = 1; c.cling = false; c.p.set(x, y, z); c.state = 'climb'; game.raidNews('crab'); } if (st === 4 && !c.cling) { c.cling = true; game.darted('crab'); } c.to = [x, y, z]; c.yaw = yaw; if (st === 2 && c.state !== 'fall') this.knock(c, null, game); else if (c.state !== 'fall') { c.state = ['climb', 'steal', 'climb', 'swim', 'climb'][st] || 'climb'; c.up.set(st === 3 ? 0 : 1, st === 3 ? 1 : 0, 0); } }
    for (const c of this.list) if (c.raider && !on.has(c.i) && c.state !== 'fall') { c.raider = false; c.state = 'gone'; }
  }
  update(dt, birds, game) {
    const me = birds[0], n = this.world.nest, guest = game.net.guest;
    for (const c of this.list) {
      c.t += dt; c.timer -= dt; c.cool -= dt; c.walk = 0;
      if (!c.raider && (c.state === 'gone' || Math.abs(c.p.z - me.pos.z) > 55)) { this.seat(c, me.pos.z + rand(-48, 48)); continue; }
      if (guest && c.raider && c.state !== 'fall') { if (c.to) for (const [k, a] of ['x', 'y', 'z'].entries()) c.p[a] = approach(c.p[a], c.to[k], 6, dt); c.walk = 0.4; }
      else if (c.state === 'roam') {
        const d = c.p.distanceTo(me.pos), scare = d < 3 && me.speed > 2; if (scare) { if (!c.fled) { c.dir = Math.random() < 0.5 ? -1 : 1; c.fled = true; } c.walk = 1.3; c.timer = 1; game.seen('crab'); } else { c.fled = false; if (c.timer <= 0) { c.timer = rand(1.5, 6); c.go = Math.random() < 0.45; c.dir = Math.random() < 0.5 ? -1 : 1; c.yaw += rand(-0.9, 0.9); } if (c.go) c.walk = 0.16; }
        if (d < 1.6) game.seen('crab'); // crabs walk sideways
        const x = c.p.x + Math.cos(c.yaw) * c.dir * c.walk * dt, z = c.p.z - Math.sin(c.yaw) * c.dir * c.walk * dt, y = terrainH(x, z), off = Math.abs(x - channelCenter(z)) - channelHalf(z); if (off > -0.9 && off < 4.5) { c.p.set(x, y, z); } else { c.dir *= -1; c.yaw += 0.6; }
        c.up.set(terrainH(x - 0.12, z) - terrainH(x + 0.12, z), 0.24, terrainH(x, z - 0.12) - terrainH(x, z + 0.12)).normalize();
      } else if (c.state === 'swim') { // mud crabs row with their flat hind legs, sideways like everything they do
        const to = W.wallX + 0.45, dz = n.z - c.p.z; c.walk = 0.55 + 0.2 * Math.sin(c.t * 2.2); c.p.x -= c.walk * dt; c.p.z += clamp(dz, -1, 1) * 0.06 * dt; c.p.y = game.water.heightAt(c.p.x, c.p.z) - 0.02; c.up.set(Math.sin(c.t * 5) * 0.12, 1, Math.cos(c.t * 4) * 0.10).normalize(); c.yaw = Math.sin(c.t * 0.7) * 0.4;
        if ((c.wake = (c.wake || 0) - dt) <= 0) { c.wake = 0.7; game.water.splash(c.p.x, c.p.z, 0.12); } if (c.p.x <= to) { c.state = 'climb'; c.up.set(1, 0, 0); }
      } else if (c.state === 'climb') { // sideways up the bank, resting often
        const dy = n.y - 0.1 - c.p.y, dz = n.z - c.p.z, l = Math.hypot(dy, dz), go = Math.sin(c.t * 1.3 + c.i) > -0.45; c.walk = go ? c.grip : 0; c.up.set(1, 0, 0); c.p.x = W.wallX + 0.17 + 0.42 * clamp((1.3 - c.p.y) / 1.9, 0, 1);
        if (c.p.y < n.y - 1.1) { c.p.y += c.walk * dt * 0.9; c.p.z += clamp(dz, -1, 1) * c.walk * dt * 0.45; } else if (l > 0.32) { c.p.y += dy / l * c.walk * dt; c.p.z += dz / l * c.walk * dt; } else { c.state = 'steal'; c.timer = 4; }
        c.yaw = Math.atan2(dz, dy) * 0.5;
      } else if (c.state === 'steal') { c.walk = 0.05; c.p.x = W.wallX + 0.05 - clamp(1 - c.timer / 4, 0, 1) * 0.25; if (c.timer <= 0) { if (game.story.s.eggs > 1) this.steal(c); else this.knock(c, null, game); game.story.loseEgg(); } }
      else if (c.state === 'fall') { c.v.y -= 11 * dt; c.p.addScaledVector(c.v, dt); c.up.applyAxisAngle(V(0, 0, 1), (c.spin || 0) * dt).normalize(); if (c.p.y < U.uLevel.value - 0.1) { game.water.splash(c.p.x, c.p.z, 0.4); game.particles.spray(c.p.x, U.uLevel.value, c.p.z, 2, 8); game.fx.plop(); c.state = 'gone'; c.raider = false; c.egg = false; c.p.y = -99; } }
      if (c.raider && (c.state === 'swim' || c.state === 'climb' || c.state === 'steal') && c.cool <= 0) { // peck it off in passing, or jab from the doorway
        const home = me.perched && me.perched.kind === 'nest', d = me.pos.distanceTo(c.p);
        if ((d < 0.75 && me.speed > 1.5) || (home && c.p.y > n.y - 0.55 && Math.abs(c.p.z - n.z) < 0.6)) { const out = this.open(c.p); c.cool = 1; if (out && me.wound >= CONFIG.fight.weak) { game.tooWeak('crab'); continue; } game.fought('crab', out, guest ? '' : this.hit(c, game), c.i); if (!home) { me.vel.multiplyScalar(0.5); if (out) me.vel.y = Math.abs(me.vel.y) + 1.5; else me.vel.x = Math.abs(me.vel.x) * 0.4 + 1.5; } }
      }
    }
    this.draw(game.camera);
  }
  draw(cam) {
    const e = cam.matrixWorld.elements, b = this.b, o = this.o, X = V(0, 0, 0), Z = V(0, 0, 0), R = new THREE.Matrix4(); let i = 0, k = 0, j = 0;
    for (const c of this.list) {
      if (c.state === 'gone') continue; { const x = c.p.x - e[12], y = c.p.y - e[13], z = c.p.z - e[14], d = Math.hypot(x, y, z); if (d > (c.raider ? 60 : 32) || d > 4 && x * e[8] + y * e[9] + z * e[10] > 0) continue; } Z.set(Math.sin(c.yaw), 0, Math.cos(c.yaw)); if (Math.abs(c.up.x) > 0.8) Z.set(0, Math.sin(c.yaw), Math.cos(c.yaw)); Z.addScaledVector(c.up, -Z.dot(c.up)).normalize(); X.crossVectors(c.up, Z).normalize(); R.makeBasis(X, c.up, Z);
      const wave = c.state === 'fall' ? 1 : 0, bob = Math.abs(Math.sin(c.t * 9)) * 0.004 * (c.walk > 0.05 ? 1 : 0); b.position.copy(c.p).addScaledVector(c.up, (0.036 + bob) * c.s); b.quaternion.setFromRotationMatrix(R); b.scale.setScalar(c.s); b.updateMatrix(); this.body.setMatrixAt(i++, b.matrix);
      for (const s of [-1, 1]) {
        for (let l = 0; l < 4; l++) { const ph = c.t * (8 + c.walk * 14) + l * 1.9 + (s > 0 ? 0 : 0.9), on = c.walk > 0.03 || wave ? 1 : 0, reach = Math.sin(ph) * 0.20 * on, up = Math.max(0, Math.cos(ph)) * 0.35 * on + wave * 0.5; o.position.set(s * 0.056, -0.002, 0.018 - l * 0.018); o.rotation.set(0, (s > 0 ? 0 : Math.PI) + s * (-0.55 + l * 0.42), up + reach, 'YXZ'); o.scale.setScalar(l === 3 ? 0.9 : 1.08); o.updateMatrix(); this.legs.setMatrixAt(k++, this.mx.multiplyMatrices(b.matrix, o.matrix)); }
        const eat = c.state === 'roam' && !c.walk ? Math.max(0, Math.sin(c.t * 2.1 + s)) : 0; o.position.set(s * 0.050, 0.002, 0.036); o.rotation.set(-0.25 - eat * 0.25 - wave * 0.9 - (c.fled ? 0.6 : 0), s * (-0.05 - eat * 0.35), 0, 'YXZ'); o.scale.set(s * (s > 0 ? 1.12 : 0.95), 1, 1); o.updateMatrix(); this.claws.setMatrixAt(j++, this.mx.multiplyMatrices(b.matrix, o.matrix));
      }
    }
    this.body.count = i; this.legs.count = k; this.claws.count = j; for (const m of [this.body, this.legs, this.claws]) m.instanceMatrix.needsUpdate = true;
  }
}
