// The little cormorant, a rival. It dives for the same fish as you, stays down longer, and may take the one in your
// bill. But its feathers soak through, so it has to dry them on a stake, and it swallows its fish only at the surface:
// there a fast bird can snatch it away. The host moves them, friends are told. The body is built in waders.js.
import * as THREE from 'three';
import { TAU, clamp, approach, rand } from './util.js';
import { U } from './materials.js';
import { terrainH } from './world.js';
import { reach, channelCenter, channelHalf } from './river.js';
import { rail } from './perches.js';
import { stick, plain } from './person.js';
import { WaderModel } from './waders.js';
import { KINDS, VALUE } from './rules.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), SIZE = 1.15, FOOT = 0.15 * SIZE, TOP = 1.45; // metres; how high its hips are over its feet; the tallest pole above the water
export const FROM = 6; // the Realm level that brings them. One level before, they are announced, and the stakes already stand in the water
export const NEWS = { [FROM - 1]: 'Who put these stakes in the river? At level 6 a dark stranger comes to fish', [FROM]: 'The dark stranger is here. Look for wings held open on a stake' };
const FAST = 5, NEAR = 0.75, BREATH = 9, SEES = 30; // m/s and metres to snatch its fish; seconds under water; metres it looks for fish
const STAKES = [[-92, 1], [-262, -1], [-452, 1], [44, 1], [142, -1], [236, 1], [402, -1], [520, 1], [1010, 1], [1290, -1], [1650, 1], [1820, -1], [2250, 1], [2560, -1], [2900, 1], [3130, 1]]; // z and side
const STATES = ['dry', 'fly', 'swim', 'dive', 'rise', 'gulp'], NECK = { dry: 'upright', fly: 'dart', swim: 'afloat', dive: 'dart', rise: 'dart', gulp: 'afloat' };

class Cormorant {
  constructor(scene, creatures, i) {
    this.i = i; this.name = 'Little cormorant'; this.C = creatures; this.model = new WaderModel('cormorant'); this.g = this.model.group; this.g.scale.setScalar(SIZE); this.g.visible = false; scene.add(this.g);
    this.held = new THREE.Mesh(creatures.held.karimeen, creatures.mat); this.held.position.set(0, -0.004, 0.105); this.held.rotation.y = Math.PI / 2; this.held.scale.setScalar(0.58); this.held.visible = false; this.model.head.add(this.held);
    this.pos = V(0, 0, 1e5); this.vel = V(); this.yaw = rand(TAU); this.pitch = -0.95; this.open = 0; this.beat = rand(TAU); this.stake = null; this.go('dry', 5);
  }
  go(state, timer) { this.state = state; this.timer = timer; }
  settle(s) { this.stake = s; this.pos.copy(this.seat); this.hold = null; this.fish = null; this.meals = 0; this.go('dry', rand(4, 14)); this.yaw = Math.atan2(-s.side, rand(-1, 1)); }
  get seat() { return this.stake.top.clone().setY(this.stake.top.y + FOOT); }
  get bill() { return this.model.head.localToWorld(V(0, 0, 0.1)); }
  flyTo(p, then) { this.to = p; this.then = then; this.go('fly', 0); this.vel.y = 1.8; }
}

export class Cormorants {
  constructor(world, creatures) { this.world = world; this.C = creatures; this.stakes = []; this.list = [0, 1].map((i) => new Cormorant(world.scene, creatures, i)); this.greed = 0; this.pecked = 0; }

  // What is left of an old fish trap: three poles near the bank, set up once that part of the river is open.
  plant(z, side) {
    const c = channelCenter(z), h = channelHalf(z); let x = c + side * h * 0.8; for (let u = 1; u > 0.5; u -= 0.02) { x = c + side * h * u; if (terrainH(x, z) < -1.3) break; }
    const parts = [], pole = (dx, dz, up, lean) => { const a = V(x + dx, terrainH(x + dx, z + dz) - 0.5, z + dz), b = V(x + dx + lean, up, z + dz + lean * 0.6); parts.push(stick(a, b, 0.055, 0.042, 0x6f6248, 9)); rail(this.world, [b]); return b; };
    const top = pole(0, 0, TOP, 0.10); pole(0.7, 0.9, 0.85, -0.16); pole(-0.5, 1.7, 1.1, 0.05); this.world.solid.parts(parts, 'posts'); this.world.solid.atWide.set(1e9, 0, 0); const mesh = plain(parts, { detail: 0.35, scale: 9 }); this.world.scene.add(mesh); this.stakes.push({ z, side, top, mesh });
  }

  update(dt, game) {
    const eye = game.camera.position.z, waiting = STAKES[this.stakes.length], on = game.spots.level >= FROM && !game.first.on && game.state !== 'title'; this.greed -= dt; this.pecked -= dt;
    if (waiting && game.spots.level >= FROM - 1 && waiting[0] < reach.top - 30) this.plant(...waiting); // one a frame
    for (const s of this.stakes) s.mesh.visible = Math.abs(s.z - eye) < 190;
    for (const c of this.list) {
      if (!on) { c.g.visible = false; continue; }
      if (game.net.guest) { if (!this.obey(c, dt)) { c.g.visible = false; continue; } } else { c.told = null; this.live(c, dt, game); }
      const d = c.pos.distanceTo(game.bird.pos); c.g.visible = Math.abs(c.pos.z - eye) < 130; if (!c.g.visible) continue; this.show(c, dt, d, game); if (d < 16 && game.state === 'play') { game.seen('cormorant'); if (d < 12) game.lesson('cormorant'); } this.snatch(c, game);
    }
  }

  // ---- how it lives
  free(s, c) { return s && this.list.every((q) => q === c || q.stake !== s); }
  pickStake(c, z, least, most) { const l = this.stakes.filter((s) => this.free(s, c) && Math.abs(s.z - z) >= least && Math.abs(s.z - z) <= most && s.top.y > U.uLevel.value + 0.2); return l[Math.floor(Math.random() * l.length)]; }
  pickFish(c, game) { // while the Realm is young it keeps out of your way; later it wants the very fish you are after
    const k = game.tough; let best = null, least = 1e9; for (const f of this.C.fish) {
      if (f.tame || f.absent || f.big || f === game.first.fish || (VALUE[f.kind] || 9) > 5 || Math.abs(f.pos.z - c.pos.z) > SEES) continue; const d = f.pos.distanceTo(c.pos); if (d > SEES) continue;
      const you = Math.min(...game.flock.map((b) => b.pos.distanceTo(f.pos))), s = d + (f.school ? 7 : 0) + (1 - k) * Math.max(0, 10 - you) - k * 1.2 * Math.max(0, 14 - you); if (s < least) { least = s; best = f; }
    } return best;
  }
  live(c, dt, game) {
    const p = c.pos, v = c.vel, lv = U.uLevel.value, birds = game.flock, near = birds.reduce((a, b) => (b.pos.distanceToSquared(p) < a.pos.distanceToSquared(p) ? b : a)), d = near.pos.distanceTo(p), k = game.tough; c.timer -= dt;
    if (d > 170) { const s = this.pickStake(c, birds[c.i % birds.length].pos.z, 45, 150); if (s) c.settle(s); else if (d > 400) return; }
    if (c.fish && !this.C.fish.includes(c.fish)) { const b = game.bird; if (c.state === 'dive' && b.inWater && b.carrying && b.carrying.kind === c.fish.kind && b.pos.distanceTo(c.fish.pos) < 2) game.fine(2, 'Faster than the cormorant'); c.fish = null; }
    if (c.state === 'dry') {
      v.set(0, 0, 0); p.lerp(c.seat, 1 - Math.exp(-9 * dt)); if (near.inWater && d < 18) c.timer -= dt * 3 * k; // your dive tells it where the fish are
      if (c.stake.top.y < lv + 0.1 || (d < 2.2 && near.speed > 3) || d < 0.9) { const s = this.pickStake(c, p.z, 1, 260); if (s) { c.stake = s; c.flyTo(c.seat, 'dry'); } else c.timer = 0; }
      if (c.state === 'dry' && c.timer <= 0) { c.fish = this.pickFish(c, game); if (!c.fish) { const s = this.pickStake(c, near.pos.z, 0, 130); c.timer = 8; if (s && s !== c.stake) { c.stake = s; c.flyTo(c.seat, 'dry'); } } else { const f = c.fish.pos, a = Math.atan2(f.x - p.x, f.z - p.z), far = clamp(Math.hypot(f.x - p.x, f.z - p.z) - 2, 2, 12); c.meals = 0; c.flyTo(V(p.x + Math.sin(a) * far, lv, p.z + Math.cos(a) * far), 'swim'); } }
    } else if (c.state === 'fly') {
      const dx = c.to.x - p.x, dz = c.to.z - p.z, D = Math.hypot(dx, dz), wet = c.then === 'swim', gx = Math.abs(dz) > 26 ? channelCenter(p.z + Math.sign(dz) * 12) - p.x : dx, l = Math.hypot(gx, dz) || 1, sp = D > 9 ? 9.5 : 1.6 + D * 0.88, high = D > 9 ? lv + 1.3 : c.to.y + (wet ? 0 : D * 0.06);
      v.x = approach(v.x, gx / l * sp, 2.6, dt); v.z = approach(v.z, dz / l * sp, 2.6, dt); v.y = approach(v.y, clamp((high - p.y) * 2.2, -3, 3), 4, dt); p.addScaledVector(v, dt); if (D > 0.6) c.yaw = this.turn(c.yaw, Math.atan2(v.x, v.z), 5, dt);
      if (wet && p.y <= lv + 0.05 && D < 3) { this.splash(c, game, 0.28); c.go('swim', 12); } else if (!wet && D < 0.35 && Math.abs(c.to.y - p.y) < 0.4) c.go('dry', rand(16, 28) * (1 - 0.4 * k));
    } else if (c.state === 'swim') {
      if (!c.fish || c.fish.absent) c.fish = this.pickFish(c, game); const f = c.fish; p.y = approach(p.y, game.water.heightAt(p.x, p.z), 8, dt);
      if (f) { this.steer(c, f.pos, 1.3 + k, 2.4, dt, true); if (Math.hypot(f.pos.x - p.x, f.pos.z - p.z) < 2.6) { this.splash(c, game, 0.25); c.go('dive', BREATH); } } else v.multiplyScalar(1 / (1 + dt));
      if (d < 1.6 && near.speed > 6) { this.splash(c, game, 0.25); c.go('dive', 2.5); } else if (c.state === 'swim' && c.timer <= 0) this.home(c);
    } else if (c.state === 'dive') {
      const loot = near.inWater && near.carrying && !near.carrying.litter && VALUE[near.carrying.kind] ? near : null; // easier than catching one itself
      if (loot && d < 1.1 && this.greed <= 0) { c.hold = near.carrying.kind; this.greed = 40 - 15 * k; game.robbed(c, near); c.fish = null; c.go('rise', 0); return; }
      const at = loot && this.greed <= 0 && d < 3 + 4 * k ? near.pos : c.fish && c.fish.pos; if (at) this.steer(c, at, 2.7 + 1.9 * k, 5, dt); if (Math.random() < dt * 5) game.particles.bubble(p.x, p.y + 0.1, p.z);
      if (c.fish && c.fish.pos.distanceTo(p) < 0.45) { const f = c.fish; if (f.school) f.pos.copy(f.school); /* a shoal does not run out */ else this.C.fish.splice(this.C.fish.indexOf(f), 1); c.hold = f.kind; c.fish = null; c.go('rise', 0); } else if (c.timer <= 0 || !at) { c.fish = null; c.go('rise', 0); }
    } else if (c.state === 'rise') {
      this.steer(c, V(p.x + Math.sin(c.yaw) * 1.5, lv + 1, p.z + Math.cos(c.yaw) * 1.5), 2.8, 5, dt); if (p.y > lv - 0.08) { p.y = lv; v.set(0, 0, 0); this.splash(c, game, 0.25); if (c.hold) c.go('gulp', 5.5 - 2.5 * k); else c.go('swim', 9); }
    } else { // turning the fish until it goes down head first
      p.y = approach(p.y, game.water.heightAt(p.x, p.z), 8, dt); v.set(0, 0, 0); if (!c.hold) c.go('swim', 5); else if (c.timer <= 0) { c.hold = null; if (d < 14) game.fx.gulp(); if (++c.meals >= 2) this.home(c); else c.go('swim', 12); }
    }
  }
  home(c) { const s = this.free(c.stake, c) && c.stake.top.y > U.uLevel.value + 0.2 ? c.stake : this.pickStake(c, c.pos.z, 0, 400); c.fish = null; if (!s) return c.go('swim', 12); c.stake = s; c.flyTo(c.seat, 'dry'); }
  turn(a, b, rate, dt) { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * (1 - Math.exp(-rate * dt)); }
  steer(c, to, speed, rate, dt, flat = false) {
    const w = V().subVectors(to, c.pos); if (flat) w.y = 0; w.setLength(speed); c.vel.lerp(w, 1 - Math.exp(-rate * dt)); if (flat) c.vel.y = 0; c.pos.addScaledVector(c.vel, dt); if (Math.hypot(c.vel.x, c.vel.z) > 0.2) c.yaw = this.turn(c.yaw, Math.atan2(c.vel.x, c.vel.z), 7, dt);
    const p = c.pos, bed = terrainH(p.x, p.z) + 0.16; if (p.y < bed) p.y = Math.min(bed, U.uLevel.value);
  }
  splash(c, game, k) { if (Math.abs(c.pos.z - game.camera.position.z) > 90) return; game.water.splash(c.pos.x, c.pos.z, k); game.particles.spray(c.pos.x, U.uLevel.value, c.pos.z, 1.5, 7); game.fx.splashNear(clamp(1 - c.pos.distanceTo(game.bird.pos) / 25, 0, 1)); }

  // ---- its fish, for whoever dares
  snatch(c, game) {
    const b = game.bird; if (c.state !== 'gulp' || !c.hold || c.robbed > game.time || game.state !== 'play' || b.carrying || b.perched || b.swallow || b.blackout > 0 || b.netted || c.bill.distanceTo(b.pos) > NEAR) return;
    if (b.speed < FAST) { if (this.pecked > 0) return; this.pecked = 3; b.wound = Math.min(0.9, b.wound + 0.04); game.pain(0.04); game.fx.thud(); game.toast('It pecks at you! Fly past faster to snatch its fish', '#ffd27a'); return; }
    const kind = c.hold; this.lost(c.i); this.C.give(b, kind); b.carrying.alive = 0; this.greed = Math.max(this.greed, 12); game.fx.catchFx(); game.net.act('snatch', { i: c.i }); game.toast(`Snatched! A ${game.fishName(kind).toLowerCase()} from under its bill`, '#ffe08a'); game.fine(3, 'Snatched from the cormorant');
  }
  lost(i) { const c = this.list[i]; if (!c) return; c.hold = null; c.robbed = this.time() + 1; }
  time() { return window.game ? window.game.time : 0; }
  points(b, out) { for (const c of this.list) { if (!c.g.visible) continue; const d = c.pos.distanceTo(b.pos); if (c.state === 'gulp' && c.hold && !b.carrying && d < 45) out.push({ at: c.pos.clone().setY(c.pos.y + 0.7), kind: 'prawn', label: 'Snatch its fish!', color: '#ffe08a' }); else if (c.state === 'dive' && d < 18) out.push({ at: c.pos.clone(), kind: 'crab', label: 'Cormorant' }); } }

  // ---- keeping friends' rivers the same
  tell(r) { return this.list.map((c) => [r(c.pos.x), r(c.pos.y), r(c.pos.z), r(c.yaw), STATES.indexOf(c.state), c.hold ? KINDS.indexOf(c.hold) + 1 : 0]); }
  hear(k) { if (Array.isArray(k)) this.list.forEach((c, i) => { if (Array.isArray(k[i]) && k[i].length === 6 && k[i].every(Number.isFinite)) c.told = k[i]; }); }
  obey(c, dt) {
    const h = c.told; if (!h) return false; const p = c.pos, was = p.clone(), k = Math.hypot(h[0] - p.x, h[2] - p.z) > 12 ? 1 : 1 - Math.exp(-6 * dt); p.set(p.x + (h[0] - p.x) * k, p.y + (h[1] - p.y) * k, p.z + (h[2] - p.z) * k); if (k < 1) c.vel.lerp(was.subVectors(p, was).multiplyScalar(1 / Math.max(dt, 1e-3)), 0.2); else c.vel.set(0, 0, 0);
    c.yaw = this.turn(c.yaw, h[3], 8, dt); c.state = STATES[h[4]] || 'dry'; c.hold = c.robbed > this.time() ? null : KINDS[h[5] - 1] || null; return true;
  }

  // ---- how it looks
  show(c, dt, d, game) {
    const M = c.model, s = c.state, v = c.vel, fly = s === 'fly', dry = s === 'dry', deep = s === 'dive' || s === 'rise', t = game.time; c.open = approach(c.open, fly || dry ? 1 : 0, dry ? 2.2 : 7, dt); c.beat += dt * (fly ? 15 : 0);
    if (dry) M.wingsAt(c.open, 0.10 + Math.sin(t * 1.1 + c.i) * 0.03 + Math.max(0, Math.sin(t * 0.7 + c.i * 2) - 0.9) * Math.sin(t * 26), -0.30); else M.wingsAt(c.open, Math.sin(c.beat) * 0.55 * c.open, (Math.sin(c.beat - 0.9) * 0.4 - 0.05) * c.open); // now and then it shakes them
    const want = dry ? -0.95 : deep ? -Math.atan2(v.y, Math.hypot(v.x, v.z) || 0.01) : fly ? -0.08 - v.y * 0.05 : -0.05; c.pitch = approach(c.pitch, clamp(want, -1.2, 1.2), 5, dt);
    M.neckTo(NECK[s], 4, dt); if (d < 60 && M.moved > 0.0012) { M.moved = 0; M.setNeck(); } if (s === 'gulp') M.head.rotation.x = M.tip - 0.35 - Math.sin(t * 7) * 0.25; else M.head.rotation.x = M.tip;
    if (c.held.visible = !!c.hold) c.held.geometry = this.C.held[c.hold] || this.C.held.karimeen;
    c.g.position.copy(c.pos); c.low = approach(c.low || 0, s === 'swim' || s === 'gulp' ? 0.05 : 0, 6, dt); c.g.position.y -= c.low; c.g.rotation.set(c.pitch, c.yaw, 0, 'YXZ'); c.g.updateMatrixWorld(true); const kick = deep ? Math.sin(t * 13) * 0.35 : 0;
    M.legs.forEach((l) => { l.hip = approach(l.hip || 0, dry ? 0 : 1.35, 7, dt); l.a.rotation.x = l.hip + kick - (dry ? c.pitch : 0); l.b.rotation.x = 0; });
  }
}
