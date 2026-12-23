// Chakara. Once in a long while one rare kind crowds together in one place, so thick that the water boils, and
// everybody wants it: crows, an eagle, and men who throw cast nets from their canoes. One good dive almost surely
// gives a fish. Getting out unhurt is the hard part. When, where and which kind follow from the clock alone, so a
// whole Realm sees the same one. (The real chakara happens at sea, over the mud banks off Alappuzha.)
import * as THREE from 'three';
import { TAU, clamp, lerp, approach, rand, turnTo, smoothstep } from './util.js';
import { U } from './materials.js';
import { terrainH } from './world.js';
import { channelCenter } from './river.js';
import { canoe } from './shore.js';
import { sheet } from './hyacinth.js';
import { Fish, FISH } from './creatures.js';
import { nearestPlace } from './places.js';
import { CONFIG } from './config.js';
import { Person, hat, plain, ball, stick, lathe, SKIN, HAIR } from './person.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h), K = CONFIG.chakara, HOME = { tame: true };
const mix = (n) => { let t = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); t = Math.imul(t ^ (t >>> 12), 0x297a2d39); return (t ^ (t >>> 15)) >>> 0; };

// What is going on now, or null. t: seconds since the crows came. on: the fish are up. left: seconds until they sink.
export function gathering(now) {
  const s = now / 1000, n = Math.floor(s / K.slot), h = mix(n * 7 + 5); if (h % K.of >= K.often) return null;
  const last = K.short + (h >>> 13) % (K.long - K.short + 1), t = s - n * K.slot - 20 - (h >>> 5) % (K.slot - 20 - K.signs - K.long - K.leave); if (t < 0 || t > K.signs + last + K.leave) return null;
  return { n, t, z: K.places[(h >>> 17) % K.places.length], kind: K.kinds[(h >>> 21) % K.kinds.length], on: t >= K.signs && t < K.signs + last, left: K.signs + last - t, last };
}
// The throws of man i: u counts seconds since he began to swing the net, (x, z) is where it will land.
export function cast(P, i) {
  const t = P.t - K.signs - 0.6 - i * K.round / 2; if (t < 0) return null; const q = Math.floor(t / K.round), u = t - q * K.round; if (P.left + u < K.swing + K.flight) return null; // no new throw when they are gone
  const h = mix(P.n * 97 + i * 13 + q * 5 + 1), a = h % 628 / 100, d = (h >>> 10) % 100 / 100 * K.aim; return { u, q, x: Math.cos(a) * d, z: Math.sin(a) * d };
}

class Shoal extends Fish {
  constructor(C, kind) { super(kind, 0, -3, 0, HOME); this.tame = true; this.big = false; this.C = C; this.a = rand(TAU); this.k = Math.sqrt(Math.random()); this.w = rand(0.5, 1.1); this.low = rand(0.05, 0.8); this.hop = 0; this.absent = true; }
  get age() { return ''; }
  update(dt) {
    const c = this.C, p = this.pos, k = c.crowd, lv = U.uLevel.value; this.t += dt; if (k < 0.04) { this.absent = true; return; } this.a += this.w * dt * (0.6 + k); const r = this.k * lerp(9, K.wide, k), x = c.at.x + Math.cos(this.a) * r, z = c.at.z + Math.sin(this.a) * r * 1.15;
    if (this.absent) { this.absent = false; p.set(x, lv - 2.5, z); } const old = p.clone(); let y = lerp(lv - 2.6, lv - 0.08 - this.low, k); if (this.hop > 0) { this.hop -= dt; y = lv + Math.sin(Math.max(0, this.hop) / 0.5 * Math.PI) * 0.4; if (this.hop <= 0 && c.near) c.game.water.splash(p.x, p.z, 0.12); } else if (k > 0.7 && Math.random() < dt * 0.22) this.hop = 0.5;
    p.set(approach(p.x, x, 5, dt), approach(p.y, Math.max(y, terrainH(p.x, p.z) + 0.15), this.hop > 0 ? 14 : 4, dt), approach(p.z, z, 5, dt)); this.vel.subVectors(p, old).multiplyScalar(1 / Math.max(dt, 1e-3));
  }
}

// ---------------------------------------------------------------- the house crow
const crowParts = () => {
  const black = 0x17181d, grey = 0x5d5852, body = [[0.001, -0.17], [0.022, -0.15], [0.045, -0.09], [0.058, -0.01], [0.054, 0.06], [0.040, 0.105]], turned = (p) => ({ geo: p.geo.rotateX(Math.PI / 2), color: p.color }), parts = [turned(lathe(body, black)), turned(lathe([[0.040, 0.095], [0.041, 0.115], [0.036, 0.14], [0.030, 0.15]], grey)), ball(0.036, 0, 0.012, 0.165, 0.92, 0.95, 1.15, black)];
  parts.push(stick(V(0, 0.010, 0.195), V(0, -0.002, 0.262), 0.014, 0.002, 0x0e0e10, 9)); for (const s of [-1, 1]) parts.push(ball(0.0055, s * 0.029, 0.022, 0.182, 1, 1, 1, 0x050505, 8));
  for (let i = -3; i <= 3; i++) parts.push({ geo: sheet(1, 3, (s, v) => [i * 0.008 + s * 0.017 + i * 0.013 * v, 0.004 - Math.abs(i) * 0.002, -0.14 - v * (0.17 - Math.abs(i) * 0.012)], [0, 0, 1, 1]), color: C(black) });
  const arm = [{ geo: sheet(4, 5, (s, v) => [v * 0.19, 0.012 * Math.sin((s + 1) * 1.4), 0.045 - (s + 1) * 0.5 * lerp(0.17, 0.155, v) + v * 0.02], [0, 0, 1, 1]), color: C(black) }], hand = [{ geo: sheet(4, 4, (s, v) => [v * 0.12, 0.010 * Math.sin((s + 1) * 1.4) * (1 - v), 0.065 - v * 0.03 - (s + 1) * 0.5 * lerp(0.155, 0.07, v)], [0, 0, 1, 1]), color: C(black) }];
  for (let i = 0; i < 7; i++) { const a = -0.12 + i * 0.235, l = 0.165 - Math.abs(i - 2) * 0.012, x = 0.105 - i * 0.012, z = 0.04 - i * 0.012; hand.push({ geo: sheet(1, 3, (s, v) => { const w = s * 0.021 * (1 - v * v * 0.55); return [x + Math.cos(a) * v * l + Math.sin(a) * w, v * v * 0.02, z - Math.sin(a) * v * l + Math.cos(a) * w]; }, [0, 0, 1, 1]), color: C(0x131419) }); }
  return { parts, arm, hand };
};
class Crow {
  constructor(scene, M, i) {
    this.i = i; this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); this.g.add(new THREE.Mesh(M.body, M.mat)); this.pos = V(); this.vel = V(0, 0, 1); this.a = i * 0.9; this.r = rand(3, 8); this.h = rand(2.2, 6.5); this.w = rand(0.5, 0.9) * (i % 3 ? 1 : -1); this.f = rand(TAU); this.mob = 0; this.dip = rand(1, 6); this.roll = 0;
    this.wings = [1, -1].map((s) => { const A = new THREE.Group(), H = new THREE.Group(); A.position.set(s * 0.035, 0.03, 0.03); A.scale.x = s; H.position.set(0.185, 0, 0.0); A.add(new THREE.Mesh(M.arm, M.mat), H); H.add(new THREE.Mesh(M.hand, M.mat)); this.g.add(A); return { A, H, s }; }); this.g.traverse((m) => { if (m.isMesh) m.castShadow = true; }); this.g.scale.setScalar(1.08);
  }
  update(dt, c, k) {
    const at = c.at, lv = U.uLevel.value, b = c.game.bird, want = V(); this.a += this.w * dt; const away = (1 - k) * 34;
    if (this.mob > 0) { this.mob -= dt; want.copy(b.pos).addScaledVector(b.vel, 0.15); if (b.inWater || b.perched) this.mob = 0; else if (this.pos.distanceTo(b.pos) < K.peck) { this.mob = 0; c.pecked(this); } }
    else { this.dip -= dt; const low = this.dip < 0 ? 1 : 0; if (this.dip < -1.5) { this.dip = rand(3, 8); if (c.near) c.game.water.splash(this.pos.x, this.pos.z, 0.14); } const r = low ? 1.5 : this.r + away; want.set(at.x + Math.cos(this.a) * r, lv + (low ? 0.25 : this.h + away * 0.35 + Math.sin(this.a * 3 + this.i) * 0.7), at.z + Math.sin(this.a) * r); }
    want.sub(this.pos); const far = want.length(), sp = this.mob > 0 ? K.crow : clamp(far * 1.6, 3.5, 9.5); this.vel.lerp(want.multiplyScalar(sp / (far || 1)), 1 - Math.exp(-(this.mob > 0 ? 5 : 2.6) * dt)); this.pos.addScaledVector(this.vel, dt); if (this.pos.y < lv + 0.12) this.pos.y = lv + 0.12;
    const yaw = Math.atan2(this.vel.x, this.vel.z), dy = turnTo(this.yaw || 0, yaw); this.yaw = yaw; this.roll = approach(this.roll, clamp(-dy / Math.max(dt, 1e-3) * 0.3, -0.8, 0.8), 4, dt); this.g.position.copy(this.pos); this.g.rotation.set(-Math.atan2(this.vel.y, Math.hypot(this.vel.x, this.vel.z)) * 0.7, yaw, this.roll, 'YXZ');
    this.f += dt * (this.mob > 0 || this.vel.y > 0.5 ? 31 : 23); const f = Math.sin(this.f), f2 = Math.sin(this.f - 0.8); for (const w of this.wings) { w.A.rotation.z = w.s * (0.18 + f * 0.62); w.H.rotation.z = f2 * 0.42 - 0.05; }
  }
}

// ---------------------------------------------------------------- a man who throws a cast net (veeshuvala) from his canoe
class Caster extends Person {
  constructor(world, i, skin) {
    super(); this.i = i; this.side = i ? 1 : -1; this.g = new THREE.Group(); this.g.visible = false; world.scene.add(this.g); const parts = []; canoe({ add: (geo, color, matrix) => parts.push({ geo, color: C(color), matrix }) }, { rails: [], perches: [] }, 0, 0, 0, 0); this.g.add(plain(parts, { detail: 0.5, scale: 2.4, bump: 0.02 }));
    this.body(this.g, V(0, 0.94, 0), [SKIN, [0x4d5f73, 0x7a4b3c][i], [0xb0a48c, 0x6d7a68][i], HAIR, [0xc8543a, 0xd9c9a0][i], 0x5a2c22], i ? null : hat(3)); this.standing([0x4d5f73, 0x7a4b3c][i], SKIN); this.legs.visible = false; this.walk.visible = true;
    this.pole = plain([stick(V(0, -1.7, 0), V(0, 2.1, 0), 0.021, 0.016, 0xa58a5a, 8)]); this.top.add(this.pole); this.bundle = plain([lathe([[0.012, 0.05], [0.05, 0.0], [0.075, -0.16], [0.10, -0.42], [0.12, -0.62], [0.09, -0.63], [0.02, -0.2]], 0x6f7d6a)], { side: THREE.DoubleSide, roughness: 0.95, detail: 0.5, scale: 60 }); this.top.add(this.bundle);
    // the net: a round of thin mesh that opens in the air, with a chain of lead weights along its edge
    const R = 9, S = 40, p = [], uv = [], id = []; for (let j = 0; j <= R; j++) for (let q = 0; q <= S; q++) { const a = q / S * TAU, r = j / R; p.push(Math.cos(a) * r, 0, Math.sin(a) * r); uv.push(Math.cos(a) * r * 5, Math.sin(a) * r * 5); if (j < R && q < S) { const o = j * (S + 1) + q; id.push(o, o + 1, o + S + 1, o + 1, o + S + 2, o + S + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); this.net = new THREE.Mesh(g, skin); this.net.frustumCulled = false; this.net.visible = false; world.scene.add(this.net); this.net0 = p.slice();
    this.lead = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 7, 5), new THREE.MeshBasicMaterial({ color: 0x3c4038 }), S); this.lead.frustumCulled = false; this.net.add(this.lead); this.o = new THREE.Object3D(); this.S = S; this.R = R;
    this.cord = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(), V()]), new THREE.LineBasicMaterial({ color: 0xcfd6c8, transparent: true, opacity: 0.6 })); this.cord.frustumCulled = false; this.cord.visible = false; world.scene.add(this.cord);
  }
  hide() { this.g.visible = this.net.visible = this.cord.visible = false; this.live = null; }
  shape(r, sag, t) { const P = this.net.geometry.attributes.position, q = this.net0; for (let i = 0; i < P.count; i++) { const x = q[i * 3], z = q[i * 3 + 2], d = Math.hypot(x, z), a = Math.atan2(z, x), e = 1 + Math.sin(a * 5 + this.i) * 0.05 * d; P.setXYZ(i, x * r * e, -sag * d * d + Math.sin(a * 7 + t * 9) * 0.05 * d * d, z * r * e); } P.needsUpdate = true; for (let k = 0; k < this.S; k++) { const i = this.R * (this.S + 1) + k; this.o.position.set(P.getX(i), P.getY(i), P.getZ(i)); this.o.updateMatrix(); this.lead.setMatrixAt(k, this.o.matrix); } this.lead.instanceMatrix.needsUpdate = true; }
  update(dt, c, P) {
    const g = this.g, lv = U.uLevel.value, at = c.at, end = K.signs + P.last, come = smoothstep(2, K.signs - 1, P.t), go = smoothstep(end + 2, end + K.leave, P.t), moving = (come > 0 && come < 0.98) || go > 0, dir = this.side; this.t = (this.t || 0) + dt; g.visible = c.near; if (!c.near) return this.hide(), undefined;
    g.position.set(at.x + this.side * K.boats, lv + 0.02 + Math.sin(this.t * 1.1 + this.i) * 0.02, at.z + dir * (52 * (1 - come) - 60 * go) + this.side * 1.2); g.rotation.set(0, dir > 0 ? Math.PI : 0, Math.sin(this.t * 0.9 + this.i * 2) * 0.02); if (moving && Math.random() < dt * 3) c.game.water.splash(g.position.x + rand(-0.4, 0.4), g.position.z + dir * 3, 0.12);
    this.far = c.game.camera.position.distanceToSquared(g.position) > 3600; const T = moving ? null : cast(P, this.i), u = T ? T.u : -1, face = turnTo(g.rotation.y, Math.atan2(at.x + (T ? T.x : 0) - g.position.x, at.z + (T ? T.z : 0) - g.position.z)); this.yaw = approach(this.yaw, moving ? 0 : face, 4, dt); this.low.rotation.y = this.yaw;
    const wind = u < 0 ? 0 : smoothstep(0, K.swing * 0.75, u) * (1 - smoothstep(K.swing - 0.18, K.swing + 0.08, u)), let_ = u < 0 ? 0 : smoothstep(K.swing - 0.18, K.swing + 0.08, u) * (1 - smoothstep(K.swing + 0.7, K.swing + 1.5, u)), haul = u > K.swing + K.flight + K.sink * 0.6 && u < K.round - 0.5 ? 1 : 0;
    this.top.rotation.y = -1.05 * wind + 0.55 * let_; this.top.rotation.x = 0.10 + 0.16 * let_ + (haul ? 0.24 + Math.sin(this.t * 4.2) * 0.06 : 0); this.head.rotation.set(0.12, -this.top.rotation.y * 0.8, 0, 'YXZ'); const pull = haul ? Math.sin(this.t * 4.2) * 0.10 : 0, step = moving ? Math.sin(this.t * 1.9) * 0.10 : 0;
    const L = (moving ? V(0.10, 0.58 + step, 0.32) : V(-0.09, 0.22 + pull, 0.34)).lerp(V(0.10, 0.24, 0.32), wind).lerp(V(-0.30, 0.60, 0.40), let_), Q = (moving ? V(0.12, 0.26 + step, 0.34) : V(0.11, 0.22 - pull, 0.34)).lerp(V(0.36, 0.26, 0.05), wind).lerp(V(0.30, 0.64, 0.40), let_), l = this.reach(this.arms[0], L), r = this.reach(this.arms[1], Q); for (const f of this.feet) f.rotation.x = 0; this.sling.visible = false; for (const b of this.bands) b.visible = false;
    this.pole.visible = moving; if (moving) { this.pole.position.copy(r); this.pole.rotation.set(0.10 + step * 0.6, 0, 0); } const has = !moving && (u < K.swing); this.bundle.visible = has; if (has) { this.bundle.position.copy(l).lerp(r, 0.6); this.bundle.rotation.set(0, 0, wind * 0.7); }
    // the net in the air, on the water, sinking, and hauled in again
    const fly = T && u >= K.swing && u < K.round - 0.4; this.net.visible = this.cord.visible = !!fly; this.live = null; if (!fly) return; const tx = at.x + T.x, tz = at.z + T.z, w = u - K.swing, hand = V(0, 1.6, 0.4).applyAxisAngle(V(0, 1, 0), this.yaw).applyMatrix4(g.matrixWorld), n = this.net.position; g.updateMatrixWorld();
    if (w < K.flight) { const k = w / K.flight; n.set(lerp(hand.x, tx, k), lerp(hand.y, lv + 0.15, k * k) + Math.sin(k * Math.PI) * 1.1, lerp(hand.z, tz, k)); this.shape(lerp(0.35, K.net, smoothstep(0, 0.8, k)), 0.25 + 0.3 * k, this.t); this.live = { at: n, r: K.net * k, air: true }; this.wet = false; this.net.layers.set(1); /* drawn after the water while above it */ }
    else { const s = w - K.flight; if (!this.wet) { this.wet = true; this.net.layers.set(0); for (let q = 0; q < 12; q++) { const a = q / 12 * TAU; c.game.water.splash(tx + Math.cos(a) * K.net, tz + Math.sin(a) * K.net, 0.16); c.game.particles.spray(tx + Math.cos(a) * K.net, lv, tz + Math.sin(a) * K.net, 0.9, 3); } c.game.fx.plop(); } const h = smoothstep(K.sink, K.round - K.swing - K.flight - 0.4, s), d = clamp(s / K.sink, 0, 1); n.set(lerp(tx, g.position.x, h * 0.85), lv - 0.05 - d * 0.9 * (1 - h), lerp(tz, g.position.z, h * 0.85)); this.shape(lerp(lerp(K.net, K.net * 0.75, d), 0.4, h), 0.5 + d * 1.1, this.t); if (s < K.sink) this.live = { at: n, r: K.net * (1 - d * 0.25), air: false }; }
    const p = this.cord.geometry.attributes.position; p.setXYZ(0, hand.x, hand.y, hand.z); p.setXYZ(1, n.x, n.y, n.z); p.needsUpdate = true;
  }
}

export class Chakara {
  constructor(world, creatures) {
    this.world = world; this.creatures = creatures; this.skew = 0; this.crowd = 0; this.at = V(0, 0, 1e4); this.fish = []; this.now = null; this.near = false; this.cool = 0; this.caw = 0; const q = crowParts(), g = (l) => { const m = plain(l, { side: THREE.DoubleSide, roughness: 0.62, detail: 0.03, scale: 60, bump: 0 }); return [m.geometry, m.material]; }, [body, mat] = g(q.parts);
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'); x.fillStyle = 'rgba(214,222,204,0.20)'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#e4eadb'; x.lineWidth = 3; for (let i = -8; i <= 8; i++) { x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16 + 128, 128); x.moveTo(i * 16, 128); x.lineTo(i * 16 + 128, 0); x.stroke(); }
    const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8; const skin = this.skin = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false });
    const M = { body, mat, arm: g(q.arm)[0], hand: g(q.hand)[0] }; this.crows = Array.from({ length: K.crows }, (_, i) => new Crow(world.scene, M, i)); this.men = [0, 1].map((i) => new Caster(world, i, skin));
  }
  // where the fight is, for the eagle; null when there is none
  get feast() { return this.now && this.near && this.now.t > K.signs * 0.4 && this.now.left > 0 ? this.at : null; }
  hot(b) { return !!this.now && this.now.left > 0 && Math.hypot(b.pos.x - this.at.x, b.pos.z - this.at.z) < K.zone; }
  stock() { this.clear(); if (!this.now) return; for (let i = 0; i < K.fish; i++) this.fish.push(new Shoal(this, this.now.kind)); this.creatures.fish.push(...this.fish); }
  clear() { if (!this.fish.length) return; const mine = new Set(this.fish); this.creatures.fish = this.creatures.fish.filter((f) => !mine.has(f)); this.fish = []; }
  pecked(crow) {
    const g = this.game, b = g.bird; this.cool = K.rest; g.fx.caw(1); crow.vel.y += 4; const had = b.carrying && !b.carrying.litter; g.struck('crow', K.crowHarm); if (had && b.carrying && Math.random() < K.snatch) { b.dropFish(); g.toast('A crow tore the fish from you!', '#ffb199'); }
  }
  update(dt, game) {
    this.game = game; const P = gathering(Date.now() + this.skew), b = game.bird, lv = U.uLevel.value, play = game.state === 'play', was = this.now; this.cool -= dt;
    if (!P) { if (was) { this.now = null; this.near = false; this.crowd = 0; this.clear(); for (const m of this.men) m.hide(); for (const c of this.crows) c.g.visible = false; } return; }
    this.now = P; if (!was || was.n !== P.n) { this.at.set(channelCenter(P.z), 0, P.z); this.stock(); this.crows.forEach((c) => c.pos.set(this.at.x + Math.cos(c.a) * 45, 14 + c.h, this.at.z + Math.sin(c.a) * 45)); this.told = this.over = false; }
    this.near = Math.abs(game.camera.position.z - P.z) < 170; this.crowd = approach(this.crowd, P.on ? 1 : P.t < K.signs ? smoothstep(K.signs * 0.5, K.signs, P.t) * 0.5 : 0, P.on ? 1.2 : 0.9, dt); const d = b.pos.distanceTo(this.at), name = FISH[P.kind].name;
    if (play && !this.told && P.left > 8 && game.time > 6) { this.told = true; game.fx.caw(0.7); if (!game.lesson('gather')) game.toast(`ചാകര! Crows are gathering near ${nearestPlace(P.z).name}. ${name}!`, '#ffe08a'); } if (play && P.on && d < 40) game.journal.see('chakara'); if (play && this.near && !this.over && P.left <= 0) { this.over = true; if (d < 90) game.toast('It is over. They have gone down again', '#cfe6ea'); }
    const day = U.uDay.value > 0.12, k = smoothstep(0, K.signs * 0.6, P.t) * (1 - smoothstep(0, K.leave, -P.left)); this.skin.color.setRGB(0.80, 0.84, 0.76).multiplyScalar(0.15 + 0.85 * U.uDay.value); for (const m of this.men) m.update(dt, this, P);
    if (day && play && this.cool <= 0 && P.on && this.near && this.hot(b) && !b.inWater && !b.perched && !b.netted && b.pos.y < lv + 9) { let best = null, q = 16; for (const c of this.crows) { const e = c.pos.distanceTo(b.pos); if (e < q) { q = e; best = c; } } if (best) { best.mob = 2.2; this.cool = K.rest; } }
    for (const c of this.crows) { c.g.visible = this.near && day; if (c.g.visible) c.update(dt, this, k); } if (day && d < 90 && (this.caw -= dt) < 0) { this.caw = rand(0.7, 2.2); game.fx.caw(clamp(1.1 - d / 90, 0.1, 0.8)); }
    if (this.near && this.crowd > 0.3 && Math.random() < dt * 34 * this.crowd) { const a = rand(TAU), r = Math.sqrt(Math.random()) * K.wide, x = this.at.x + Math.cos(a) * r, z = this.at.z + Math.sin(a) * r; game.particles.spray(x, lv + 0.02, z, 1.1, 4, 0.6); if (Math.random() < 0.35) game.water.splash(x, z, 0.12); if (d < 40 && Math.random() < 0.15) game.fx.plop(); }
    // a cast net over you, in the air or in the water
    if (play && !b.perched && !b.netted) for (const m of this.men) { const n = m.live; if (!n || (n.air ? b.inWater : !b.inWater)) continue; const far = Math.hypot(b.pos.x - n.at.x, b.pos.z - n.at.z); if (far > n.r || (n.air ? Math.abs(b.pos.y - n.at.y) > 0.5 : b.pos.y < n.at.y - 1.7)) continue; if (m.hit === m.net.uuid + cast(P, m.i)?.q) continue; m.hit = m.net.uuid + cast(P, m.i)?.q; b.vel.multiplyScalar(0.25); if (b.carrying && !b.carrying.litter) b.dropFish(); game.struck('cast', K.netHarm); break; }
  }
  points(b, out) {
    const P = this.now; if (!P || P.left <= 0) return; const lv = U.uLevel.value, d = Math.hypot(b.pos.x - this.at.x, b.pos.z - this.at.z), name = FISH[P.kind].name, far = d > 14 ? ` ${Math.round(d)} m` : ''; if (!b.carrying || b.carrying.litter) out.push({ at: V(this.at.x, lv + (d > 14 ? 1.2 : 0.3), this.at.z), kind: 'prawn', color: P.on ? '#ffe08a' : '#ffd27a', label: P.on ? `ചാകര! ${name}${far} · ${Math.ceil(P.left)} s` : `Crows are gathering${far}` });
    if (d < 35) this.men.forEach((m) => { const T = cast(P, m.i); if (T && T.u > K.swing * 0.35 && T.u < K.swing + K.flight + K.sink) out.push({ at: V(this.at.x + T.x, lv + 0.2, this.at.z + T.z), kind: 'crab', label: T.u < K.swing + K.flight ? 'Net coming!' : 'Net!' }); });
  }
}
