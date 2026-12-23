// The other kingfishers: your friends, drawn from what their browsers tell us; your mate, who waits
// by the nest; and the young ones on their first flight.

import { Bird } from './bird.js';
import { CONFIG } from './config.js';
import { clamp, approach, smoothstep, TAU } from './util.js';
import * as THREE from 'three';
import { KINDS } from './rules.js';
import { KINDS as LITTER } from './litter.js';
import { STUFF } from './twigs.js';

const V3 = () => new THREE.Vector3(), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const r2 = (v) => Math.round(v * 100) / 100;
export const COLORS = ['#ffd166', '#7fe3ff', '#ff9ec4', '#b6f09c'];

// what one bird tells the others, ten times a second
export function pack(b) {
  const p = b.perched, f = (b.tucked ? 1 : 0) | (b.inWater ? 2 : 0) | (p ? 4 : 0) | (p && p.kind === 'branch' ? 8 : 0) | (p && p.kind === 'nest' ? 16 : 0) | (b.lastFlap < 0.3 ? 32 : 0) | (b.swallow ? 64 : 0) | (b.wound > 0.25 ? 128 : 0) | (b.netted ? 256 : 0) | (p && p.door ? 512 : 0);
  return [r2(b.pos.x), r2(b.pos.y), r2(b.pos.z), r2(b.vel.x), r2(b.vel.y), r2(b.vel.z), r2(b.yaw), f, !b.carrying ? -1 : b.carrying.stuff ? 20 + STUFF.indexOf(b.carrying.kind) : b.carrying.litter ? 10 + LITTER.indexOf(b.carrying.kind) : KINDS.indexOf(b.carrying.kind)];
}

export class Friend extends Bird {
  constructor(scene, id, name) { super(scene); this.scene = scene; this.id = id; this.name = name; this.to = null; this.age = 0; this.turn = 0; this.group.visible = false; }
  hear(p) { this.fresh = !this.to; this.to = p; this.age = 0; }
  follow(dt, game) {
    const p = this.to; if (!p) return; this.age += dt; this.time += dt; this.lastFlap += dt; const ahead = Math.min(this.age, 0.35), x = p[0] + p[3] * ahead, y = p[1] + p[4] * ahead, z = p[2] + p[5] * ahead, jump = this.fresh || Math.hypot(x - this.pos.x, y - this.pos.y, z - this.pos.z) > 14, k = jump ? 1 : 1 - Math.exp(-9 * dt), f = p[7];
    this.pos.set(this.pos.x + (x - this.pos.x) * k, this.pos.y + (y - this.pos.y) * k, this.pos.z + (z - this.pos.z) * k); this.fresh = false; this.vel.set(p[3], p[4], p[5]); let d = p[6] - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * k; this.turn = approach(this.turn, clamp(-d * 4, -1, 1), 5, dt);
    const wet = !!(f & 2); if (wet !== this.inWater && !jump) { const s = this.speed; game.water.splash(this.pos.x, this.pos.z, clamp(s / 22, 0.25, 1.2)); game.particles.spray(this.pos.x, 0, this.pos.z, s * 0.3 + 1, 26); const far = this.pos.distanceTo(game.bird.pos); if (far < 30 && !game.camUnder && game.inside < 0.5) game.fx.splashNear((1 - far / 30) ** 1.5 * clamp(s / 20, 0.3, 1) * (wet ? 1 : 0.5)); }
    this.inWater = wet; this.tucked = !!(f & 1); this.perched = f & 4 ? { kind: f & 16 ? 'nest' : f & 8 ? 'branch' : 'ground', door: !!(f & 512) } : null; if (f & 32) this.lastFlap = Math.min(this.lastFlap, 0.1);
    this.unwell = !!(f & 128); this.netted = f & 256 && !(this.deaf > game.fishers.time) ? this.netted || {} : null; if ((f & 64) && !this.gulped) { this.gulped = true; this.eat(); } if (!(f & 64)) this.gulped = false;
    if (!this.gulped) { const waste = LITTER[p[8] - 10], stuff = STUFF[p[8] - 20], kind = waste || stuff || KINDS[p[8]]; if ((this.carrying && this.carrying.kind) !== kind) { this.dropFish(); if (stuff) this.carry(game.twigs.held(stuff), { kind, litter: true, stuff: true }); else if (waste) this.carry(game.litter.held(waste), { kind, litter: true }); else if (kind) game.creatures.give(this, kind); } }
    if (f & 512) this.nestSit = 0.8; this.group.visible = (!(f & 16) || !!(f & 512)) && Math.abs(this.pos.z - game.bird.pos.z) < 260; if (!this.group.visible) return; this.animate(dt, this.lastFlap < 0.3, this.turn); this.sync();
  }
  remove() { this.scene.remove(this.group); }
}

// Your mate. She waits on the stick below the nest hole and calls when you come close.
export class Mate extends Friend {
  constructor(scene, world) { super(scene, 'mate', 'Your mate'); this.home = world.mateAt.clone(); this.call = 0; this.joy = 0; this.cross = 0; this.pos.copy(this.home); this.pos.y += 0.12; this.perched = { kind: 'branch', at: this.home }; this.yaw = 1.2; }
  // A kiss for a chemmeen: she hops close, and their bills touch three times. `bird` is whoever brought it.
  love(bird) { this.kiss = { bird, t: bird.perched && bird.perched.kind === 'nest' ? -1.9 : -0.5, n: 0 }; this.cross = 0; }
  kissing(dt, game) {
    const K = this.kiss, b = K.bird, p = b.perched, c = game.world.chamber, inside = p && p.kind === 'nest', own = b === game.bird; K.t += dt;
    if (!p || K.t > 3.6 || (inside && !own)) { this.kiss = null; b.kissK = this.kissK = 0; this.sitAt(this.home.x, this.home.y + 0.12, this.home.z); return false; }
    const near = smoothstep(-0.5, 0.2, K.t) * (1 - smoothstep(3.1, 3.6, K.t)), lean = near * (0.5 + 0.5 * Math.cos((clamp(K.t, 0, 3) % 1) * TAU + Math.PI)); b.kissK = this.kissK = lean; this.kissTip = inside ? -0.3 : (this.pos.y - b.pos.y) / CONFIG.kiss.gap * 2; b.kissTip = -this.kissTip; // three slow touches; the lower one looks up
    this.time += dt; this.group.visible = true; this.shakeOff = 0;
    if (inside) { this.perched = { kind: 'nest' }; this.pos.set(c.x - 0.2, c.y - 0.215, c.z + 0.1); this.yaw = Math.PI / 2 + 0.22; }
    else {
      const s = Math.sign(b.pos.z - this.home.z) || 1, z = b.pos.z - s * CONFIG.kiss.gap, hop = Math.abs(z - this.home.z) > 0.03 ? Math.abs(Math.sin(near * Math.PI * 2)) * 0.03 * (near < 1 ? 1 : 0) : 0; this.sitAt(this.home.x, this.home.y + 0.12 + hop - (z - this.home.z) * 0.085 * near, this.home.z + (z - this.home.z) * near);
      const to = Math.atan2(b.pos.x - this.pos.x, b.pos.z - this.pos.z), k = 1 - Math.exp(-9 * dt); this.yaw += wrap(to - this.yaw) * k; if (own) b.yaw += wrap(to + Math.PI - b.yaw) * k;
    }
    this.animate(dt, false, 0); this.sync();
    const beat = K.n < 3 && K.t > K.n + 0.45; if (beat || (K.n && K.t < 3.2 && Math.random() < dt * 6)) { if (beat) K.n++; const at = V3().copy(this.headDir()).multiplyScalar(CONFIG.kiss.gap / 2).add(this.pos); if (inside) at.set(c.x + 0.06, c.y - 0.1, c.z + 0.02); else at.y += 0.12; game.particles.hearts(at.x, at.y, at.z, beat ? 2 + K.n : 1); if (beat && this.pos.distanceTo(game.bird.pos) < 40) game.fx.kiss(K.n); }
    return true;
  }
  sitAt(x, y, z) { this.pos.set(x, y, z); this.perched = { kind: 'branch', at: this.home }; }
  update(dt, game, out) {
    if (this.kiss && this.kissing(dt, game)) return;
    if (game.home.mateIn || game.home.mateK > 0.02) { this.within = true; this.time += dt; this.perched = { kind: 'nest' }; this.group.visible = true; this.animate(dt, false, 0); return; } if (this.within) { this.within = false; this.sitAt(this.home.x, this.home.y + 0.12, this.home.z); }
    this.group.visible = out && Math.abs(game.bird.pos.z - this.pos.z) < 200; if (!this.group.visible) return; this.time += dt; this.call -= dt; this.joy = Math.max(0, this.joy - dt); const b = game.bird.pos, d = b.distanceTo(this.pos);
    let t = d < 30 ? Math.atan2(b.x - this.pos.x, b.z - this.pos.z) : 1.2 + Math.sin(this.time * 0.3) * 0.7; if (this.cross > 0) { this.cross -= dt; t = d < 30 ? t + Math.PI : t; if (this.call <= 0) { this.call = 2.2; game.fx.alarm(); } } t = clamp(Math.atan2(Math.sin(t - 1.57), Math.cos(t - 1.57)), -1.3, 1.3) + 1.57; this.yaw = approach(this.yaw, t, 3, dt);
    if (d < 26 && this.call <= 0 && this.cross <= 0) { this.call = 7 + Math.random() * 6; game.fx.whistle(1.12); this.joy = 0.6; }
    this.shakeOff = this.joy > 0 ? 0.1 : 0; this.pitch = Math.sin(this.time * 5) * 0.12 * (this.joy > 0 ? 1 : 0); this.animate(dt, false, 0); this.sync();
  }
}

// A young one on its first flight: it follows its leader, low, late and flapping hard.
export class Fledgling extends Friend {
  constructor(scene) { super(scene, 'young', 'Young one'); this.group.scale.setScalar(CONFIG.bird.size / 0.42 * 0.8); }
  begin(at) { this.pos.set(at.x + 0.6, at.y, at.z); this.vel.set(2, 0, 0); this.yaw = Math.PI / 2; this.group.visible = true; this.on = true; this.lag = 0; }
  // true while it keeps up
  lead(dt, leader, level) {
    this.time += dt; const b = leader.pos, f = leader.forward, tx = b.x - f.x * 1.6 + Math.sin(this.time * 2.1) * 0.35, ty = Math.max(b.y - 0.25 + Math.sin(this.time * 3.3) * 0.18, level + 0.5), tz = b.z - f.z * 1.6 + Math.cos(this.time * 1.7) * 0.35, dx = tx - this.pos.x, dy = ty - this.pos.y, dz = tz - this.pos.z, d = Math.hypot(dx, dy, dz), sp = Math.min(d * 2.4, 10.5);
    const k = 1 - Math.exp(-5 * dt); this.vel.x += (dx / (d || 1) * sp - this.vel.x) * k; this.vel.y += (dy / (d || 1) * sp - this.vel.y) * k; this.vel.z += (dz / (d || 1) * sp - this.vel.z) * k; this.pos.addScaledVector(this.vel, dt);
    const sit = leader.perched && leader.perched.kind !== 'nest' && d < 1.0; if (this.speed > 0.6) { let q = Math.atan2(this.vel.x, this.vel.z) - this.yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); this.yaw += q * (1 - Math.exp(-6 * dt)); }
    this.perched = sit ? { kind: 'branch' } : null; this.lastFlap = sit ? 9 : (this.time * 3.1) % 0.5; this.animate(dt, true, 0); this.sync(); this.lag = d; return d < 24;
  }
  end() { this.on = false; this.group.visible = false; }
}
