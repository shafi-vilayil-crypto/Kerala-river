// The rival. Kingfishers do not share a river: each holds its own stretch and drives others off. From Realm level 5
// one comes now and then, sits by your water and eats your fish. Fly at him and he flees low over the river; stay on
// his tail and he loses heart. At higher levels he is faster, takes more rounds, and turns on you.
import * as THREE from 'three';
import { TAU, clamp, approach, turnTo, rand } from './util.js';
import { U } from './materials.js';
import { CONFIG } from './config.js';
import { Friend } from './friends.js';
import { channelCenter, channelHalf } from './river.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = CONFIG.rival;
export class Rival {
  constructor() { this.state = 'away'; this.wait = rand(...R.first); this.t = 0; this.pos = V(); this.vel = V(); this.yaw = 0; this.flap = 9; this.b = null; }
  get here() { return this.state !== 'away'; }
  get rounds() { return 2 + Math.round(2 * this.tough); }
  // One try at finding a seat by the water, some way up or down the river from `from`. A try costs little, so he looks
  // again and again while he flies, never thirty times in one frame.
  seat(game, from, near, far) {
    const z = clamp(from + (Math.random() < 0.5 ? -1 : 1) * rand(near, far), -620, 660), x = channelCenter(z) + (Math.random() < 0.5 ? -1 : 1) * channelHalf(z), s = game.perches.nearest(V(x, 3, z), 9), n = game.world.nest; if (!s || s.rail.frame) return null;
    const p = s.rail.at(s.t); if (p.y < U.uLevel.value + 0.5 || p.y > 6 || (s.rail.spot && s.rail.spot.mate) || Math.hypot(p.x - n.x, p.z - n.z) < 14 || ![-3, 0, 3].some((o) => game.water.over(p.x + o, p.z))) return null;
    const S = game.world.solid; S.gather(p); const held = S.open(V(p.x, p.y + 0.25, p.z), V(p.x, p.y - 0.35, p.z)) < 1 && S.wide.every((t) => t.name !== 'palm' || Math.sqrt(t.from(p.x, p.y, p.z, V())) > t.r + 0.4) && S.open(V(p.x - 0.35, p.y + 0.3, p.z), V(p.x + 0.35, p.y + 0.3, p.z)) === 1 && S.open(V(p.x, p.y + 0.3, p.z - 0.35), V(p.x, p.y + 0.3, p.z + 0.35)) === 1; S.atWide.set(1e9, 0, 0); return held ? p.setY(p.y + 0.12) : null; // something solid under his feet: on a thin cord he would seem to float
  }
  come(game) {
    const at = this.seat(game, game.bird.pos.z, 18, 40); if (!at) { this.wait = 0.15; return; } if (!this.b) this.b = new Friend(game.scene || game.world.scene, 'rival', 'Rival');
    this.home = at; this.beaten = false; this.age = 0; this.won = 0; this.ate = 0; this.t = 0; this.next = R.eats * 0.7; this.state = 'sits'; this.pos.copy(at); this.vel.set(0, 0, 0); this.yaw = Math.atan2(channelCenter(at.z) - at.x, 0); this.call = 0.5;
    if (!game.lesson('rival')) game.toast('A rival is fishing in your river!', '#ffb199'); game.journal.see('rival');
  }
  leave(game, beaten) { this.state = 'leaves'; this.t = 0; this.beaten = beaten; this.dir = this.pos.z > game.bird.pos.z ? 1 : -1; }
  flee(game) { this.state = 'flees'; this.t = 0; this.tail = 0; this.side = Math.random() * TAU; this.dir = Math.abs(this.pos.z) > 560 ? -Math.sign(this.pos.z) : this.pos.z >= game.bird.pos.z ? 1 : -1; game.fx.alarm(); }
  update(dt, game) {
    const b = game.bird, play = game.state === 'play', lv = U.uLevel.value, day = game.dayT < 0.5 || game.dayT > 0.98; this.tough = game.tough; this.t += dt; this.flap += dt;
    if (this.state === 'away') {
      const calm = play && day && game.spots.level >= R.level && !game.first.on && game.story.rain < 0.5 && !b.netted && Math.abs(b.pos.z) < 600 && game.eagle.state === 'away' && !game.chakara.feast && !game.creatures.crabs.climbers.length && !game.creatures.snakes.climbers.length;
      if (calm && (this.wait -= dt) <= 0) this.come(game); return;
    }
    this.age += dt; const far = this.pos.distanceTo(b.pos), free = play && !b.perched && !b.inWater && !b.netted && b.blackout <= 0;
    if ((this.call -= dt) <= 0) { this.call = rand(4, 7); if (far < 70) game.fx.whistle(0.82); }
    if (this.state === 'flees' && (this.look = (this.look || 0) - dt) <= 0) { this.look = 0.2; if (!this.spare || Math.abs(this.spare.z - this.pos.z) > 26) this.spare = this.seat(game, this.pos.z + this.dir * 8, 0, 14) || this.spare; }
    if (this.state === 'sits') {
      this.vel.set(0, 0, 0); this.pos.copy(this.home); this.yaw += turnTo(this.yaw, Math.atan2(b.pos.x - this.pos.x, b.pos.z - this.pos.z)) * Math.min(1, dt * (far < 15 ? 5 : 0.4));
      if (free && far < R.scare && b.speed > R.fast) { const w = b.vel.clone().normalize().dot(this.pos.clone().sub(b.pos).normalize()); if (w > 0.6) this.flee(game); }
      else if ((this.next -= dt) <= 0) { this.next = R.eats * (1 - 0.3 * this.tough); this.state = 'dives'; this.t = 0; this.wet = false; this.at = V(channelCenter(this.home.z) + Math.sign(this.home.x - channelCenter(this.home.z)) * channelHalf(this.home.z) * 0.6, lv, this.home.z + rand(-3, 3)); }
      if (this.age > R.stays) this.leave(game, false);
    } else if (this.state === 'dives') { // down for one of your fish and back to his seat
      const T = this.t / 1.7, k = T < 0.5 ? T * 2 : 2 - T * 2, was = this.pos.clone(); this.pos.lerpVectors(this.home, this.at, clamp(k, 0, 1)); this.pos.y += Math.sin(clamp(k, 0, 1) * Math.PI) * 0.6; this.vel.copy(this.pos).sub(was).divideScalar(Math.max(dt, 1e-3)); if (T > 0.5 && !this.wet) { this.wet = true; this.ate++; game.water.splash(this.at.x, this.at.z, 0.6); game.particles.spray(this.at.x, lv, this.at.z, 2, 18); this.eat(game); if (far < 80) game.toast(this.ate < R.most ? 'He took a fish from your river' : 'He is full, and flies off', '#ffb199'); }
      if (this.vel.lengthSq() > 1) this.yaw = Math.atan2(this.vel.x, this.vel.z); this.flap = 0; if (T >= 1) { this.state = 'sits'; if (this.ate >= R.most) this.leave(game, false); }
    } else if (this.state === 'flees') { // low over the water, weaving
      const f = 1 + 0.2 * this.tough, z = this.pos.z + this.dir * 7, w = channelHalf(z) * (0.35 + 0.2 * this.tough), want = V(channelCenter(z) + Math.sin(this.side + this.t * 1.1 * f) * w, lv + 1.5 + Math.sin(this.side * 2 + this.t * 0.9) * (0.5 + this.tough), z).sub(this.pos).normalize().multiplyScalar(R.speed * f * (1 - 0.3 * clamp((far - 6) / 6, 0, 1)));
      this.steer(want, 3 + 2 * this.tough, dt); this.flap = this.flap > 0.22 ? 0 : this.flap; if (this.pos.z > 640 || this.pos.z < -600) this.dir *= -1;
      const dx = this.pos.x - b.pos.x, dz = this.pos.z - b.pos.z, flat = Math.hypot(dx, dz), ahead = (dx * b.vel.x + dz * b.vel.z) / ((flat * b.hSpeed) || 1); if (free && flat < R.close && Math.abs(this.pos.y - b.pos.y) < R.close && ahead > 0.3) /* swooping on him from above counts too */ this.tail += dt; else this.tail = Math.max(0, this.tail - dt * 0.4);
      if (this.tail >= R.tail) { this.won++; game.fx.fine?.(2); if (this.won >= this.rounds) { game.fine(clamp(this.rounds + 1, 3, 5), 'You drove the rival off'); this.leave(game, true); } else if (this.tough > 0.25 && Math.random() < 0.35 + 0.4 * this.tough) { this.state = 'turns'; this.t = 0; this.hit = false; game.fx.alarm(); game.toast('He turns on you! Swerve!', '#ff9a8a'); } else { game.toast(`He gives ground! ${this.won} of ${this.rounds}`, '#9be7ff'); this.land(game); } }
      else if (this.t > R.chase) { game.toast('He got away from you. Try again', '#ffd27a'); this.land(game); }
    } else if (this.state === 'turns') { // straight at you: a hard turn makes him miss
      const d = b.pos.clone().sub(this.pos), want = d.clone().normalize().multiplyScalar(R.speed * 1.25); if (this.t < 0.7) want.set(0, 5, this.dir * 6); this.steer(want, this.t < 0.7 ? 4 : 2.2, dt); this.flap = this.flap > 0.2 ? 0 : this.flap;
      if (!this.hit && free && far < 0.75) { this.hit = true; b.vel.multiplyScalar(0.6); game.struck('rival', R.harm); } if (this.hit || this.t > 2.6 || b.perched || b.inWater) { if (!this.hit) game.toast(`He missed! ${this.won} of ${this.rounds}`, '#9be7ff'); this.land(game); }
    } else if (this.state === 'lands') {
      const d = this.home.clone().sub(this.pos), l = d.length(); if (l < 0.5 || this.t > 14) { this.pos.copy(this.home); this.state = 'sits'; this.next = R.eats; } else this.steer(d.multiplyScalar(clamp(l * 1.6, 3, R.speed) / l), 6, dt); this.flap = this.flap > 0.25 ? 0 : this.flap;
    } else { this.steer(V((channelCenter(this.pos.z + this.dir * 8) - this.pos.x) * 0.6, 1.2, this.dir * R.speed * 1.2), 3, dt); this.flap = this.flap > 0.22 ? 0 : this.flap; if (this.t > 7) { this.state = 'away'; this.wait = rand(...R.again) * (1 - 0.4 * this.tough); this.b.group.visible = false; this.b.to = null; return; } }
    const p = this.pos; if (this.state !== 'dives') p.y = Math.max(p.y, lv + 0.35); const sits = this.state === 'sits', B = this.b, v = this.vel;
    B.hear([p.x, p.y, p.z, v.x, v.y, v.z, this.yaw, (sits ? 12 : 0) | (!sits && this.flap < 0.3 ? 32 : 0), -1]); B.follow(dt, game);
  }
  steer(want, turn, dt) { const k = 1 - Math.exp(-turn * dt); this.vel.lerp(want, k); this.pos.addScaledVector(this.vel, dt); this.yaw += turnTo(this.yaw, Math.atan2(this.vel.x, this.vel.z)) * (1 - Math.exp(-8 * dt)); }
  land(game) { this.home = this.spare || this.home; this.spare = null; this.state = 'lands'; this.t = 0; }
  // the nearest free river fish is his
  eat(game) { let best = null, q = 14; for (const f of game.creatures.fish) { if (f.tame || f.absent) continue; const d = Math.hypot(f.pos.x - this.at.x, f.pos.z - this.at.z); if (d < q) { q = d; best = f; } } const L = game.creatures.fish; if (best && best.school) L.splice(L.indexOf(best), 1); else if (best) game.creatures.take(best.id); }
  points(b, pts) { if (!this.here || this.state === 'leaves') return; const d = this.pos.distanceTo(b.pos); pts.push({ at: this.pos.clone().setY(this.pos.y + 0.45), kind: 'crab', label: this.state === 'flees' ? `Stay close! ${Math.round(this.tail / R.tail * 100)}%` : this.state === 'turns' ? 'Swerve!' : d < 25 ? 'Rival. Fly at him!' : `Rival ${Math.round(d)} m` }); }
}
