// The player: how the kingfisher flies, dives, swims and perches. Its looks are in plumage.js.
// Local model space: beak points +z, y is up. Pitch is nose-down positive.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { clamp, lerp, smoothstep, approach, rand, turnTo } from './util.js';
import { groundH, bankX, turfH, turfEdge } from './world.js';
import { RIVER, reach, channelCenter } from './river.js';
import { Plumage } from './plumage.js';
import { called } from './skill.js';

const B = CONFIG.bird;
const W = CONFIG.world, SOLE = new THREE.Vector3();

export class Bird {
  constructor(scene) {
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0; this.roll = 0;
    this.group = new THREE.Group();
    this.build();
    scene.add(this.group);
    this._f = new THREE.Vector3();
    this.reset(new THREE.Vector3(0, 5, 0), 0);
  }

  reset(pos, yaw) {
    this.pos.copy(pos); this.vel.set(0, 0, 0); this.yaw = yaw; this.pitch = 0; this.roll = 0;
    this.floating = false; this.floatT = 0; this.skim = 0; this.over = 99; this.stoop = 0; this.tucked = false; this.inWater = false; this.breath = B.breathSeconds; this.blackout = 0;
    this.wetness = 0; this.hurt = 0; this.wound = 0; this.swallow = null; this.netted = null; this.tangle = 0; this.carrying = null; this.perched = { kind: 'ground' }; this.fold = 1; this.wingT = 0;
    this.flapCd = 0; this.lastFlap = 9; this.time = 0; this.homing = false; this.landing = null; this.walking = 0; this.hop = 0; this.leaving = 0; this.keyHeld = false; this.lastTransition = -9; this.shakeOff = 0; this.steer = this.turnK = this.bob = this.carriage = 0;
    if (this.fishMesh) { this.beakSlot.remove(this.fishMesh); this.fishMesh = null; }
    this.sync();
  }

  build() { this.group.userData.always = true; /* its bill has a place even while you look out of its eyes */ this.look = new Plumage(this.group); this.beakSlot = this.look.beakSlot; this.sitK = 1; this.flex = 0; this.group.scale.setScalar(B.size / 0.42); }

  get speed() { return this.vel.length(); }
  get hSpeed() { return Math.hypot(this.vel.x, this.vel.z); }
  get r() { return B.size * 0.35; }
  get forward() { return this._f.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  // direction the beak points, including pitch
  // Is the nest near and ahead, nearer to the line of flight than any other perch? Then E goes home.
  seesHome(n, target) {
    if (this.perched || this.inWater || this.tucked || this.homing || this.landing || this.netted || this.blackout > 0 || this.leaving > 0) return false; const x = n.x - this.pos.x, y = n.y - this.pos.y, z = n.z - this.pos.z, d = Math.hypot(x, y, z); if (x > -0.4 || d > CONFIG.home.call) return false;
    const aim = (a, c) => (a * Math.sin(this.yaw) + c * Math.cos(this.yaw)) / (Math.hypot(a, c) || 1), k = aim(x, z); if (k < 0.5) return false; if (!target) return true; const t = target.at; return k > 0.8 && k >= aim(t.x - this.pos.x, t.z - this.pos.z) - (target.rail.spot && target.rail.spot.mate ? 0.03 : 0.05);
  }
  headDir() { const r = this.group.rotation; return new THREE.Vector3(0, 0, 1).applyEuler(new THREE.Euler(r.x + (this.carriage || 0), r.y, r.z, 'YXZ')); } // the body hangs a little nose up under the wings, the bill does not

  // seat: { rail, t }, a place on a branch, an edge or a rope (perches.js). floor: a bridge deck
  perchOn(y, kind, at = null, spot = null, seat = null, floor = null) {
    this.perched = { kind, at: seat ? seat.rail.at(seat.t) : at, spot, seat, floor }; this.landing = null; this.walking = 0; this.satFor = 0; if (spot && spot.reads !== undefined) this.yaw = spot.reads; // at the board, turn to read it
    this.pos.y = y; this.vel.set(0, 0, 0); this.tucked = false; this.homing = false; this.keyHeld = true; // a key still down from the landing does not mean "take off"
    if (this.wetness > 0.3) this.shakeOff = 0.8;
  }

  settle(seat, y) { const s = seat.rail.spot; if (s) this.perchOn(y, 'branch', s.pos, s); else this.perchOn(y, 'branch', null, null, seat); }

  // Afloat: slow, at the surface, wings still. The river holds the bird like a cork and soaks it, until it flaps free.
  heaves() { return 1 + Math.floor(this.wound * 4); } // how many quick flaps it takes
  float(dt, input, water, game) {
    const p = this.pos, surf = water.heightAt(p.x, p.z), over = water.over(p.x, p.z), D = input.is('dive'), F = input.is('up') || input.is('flap');
    if (!this.floating) {
      const calm = over && !this.perched && !this.landing && !this.homing && this.blackout <= 0 && Math.abs(p.y - surf) < 0.16 && this.speed < 3.2 && !D && !F && this.lastFlap > 0.45 && (this.inWater || this.time - this.lastTransition < 1.2); this.lull = calm ? (this.lull || 0) + dt : 0; if (this.lull < 0.10) return false;
      this.floating = true; this.floatT = 0; this.heave = 0; this.lull = 0; this.tucked = false; if (game.state === 'play') game.lesson('float');
    }
    const play = game.state === 'play'; if (play || game.net.together) this.floatT += dt; if (!over || this.blackout > 0) { this.floating = false; return false; }
    if (play && D) { this.floating = false; this.inWater = true; this.vel.set(Math.sin(this.yaw) * 2, -5, Math.cos(this.yaw) * 2); p.y = surf - 0.2; return false; }
    if (play && (input.once('flap') || input.once('up'))) {
      this.lastFlap = 0; this.heave++; this.heaveT = 0.9; game.fx.flap(); game.particles.spray(p.x, surf, p.z, 1.6, 9); water.splash(p.x, p.z, 0.45);
      if (this.heave >= this.heaves()) { this.floating = false; if (game.look.on) this.yaw = game.look.yaw; p.y = surf + 0.12; this.inWater = false; this.vel.set(Math.sin(this.yaw) * 4, 5.4, Math.cos(this.yaw) * 4); this.lastTransition = this.time; game.fx.exitWater(); return false; }
    }
    this.heaveT = (this.heaveT || 0) - dt; if (this.heaveT < 0) this.heave = 0; const F2 = CONFIG.float; if (this.floatT > F2.grace && play) this.wound = Math.min(0.9, this.wound + F2.chill * dt);
    this.inWater = true; this.wetness = 1; this.breath = Math.min(B.breathSeconds, this.breath + B.breathRegen * dt); const side = (input.is('right') ? 1 : 0) - (input.is('left') ? 1 : 0); this.yaw -= side * 1.6 * dt; this.vel.multiplyScalar(Math.exp(-2.5 * dt)); p.x += this.vel.x * dt; p.z += (this.vel.z - 0.18) * dt; p.y = approach(p.y, surf - 0.035 + Math.max(0, this.heaveT) * 0.09, 9, dt); this.vel.y = 0;
    this.roll = Math.sin(this.time * 1.7) * 0.07; this.pitch = approach(this.pitch, -0.12, 5, dt); if (Math.random() < dt * 1.2) water.splash(p.x, p.z, 0.10); return true;
  }
  // Little steps while sitting. Returns true when the bird has walked off the end and should fly.
  walk(dt, input, world, game) {
    const P = this.perched, U = input.is('up'), side = (input.is('right') ? 1 : 0) - (input.is('left') ? 1 : 0), pace = 0.62, look = game.look; this.walking = 0; if (!U && !side) return false;
    if (P.kind === 'branch' && !(P.seat && P.seat.rail.p.length > 1)) { if (U) return true; this.yaw -= side * 2.4 * dt; look.on = false; this.walking = 0.4; return false; } // a post: only room to turn
    if (!look.on) Object.assign(look, { on: true, yaw: game.camYaw, pitch: game.camPitch });
    if (P.seat) {
      const c = look.yaw, want = { x: Math.sin(c) * (U ? 1 : 0) - Math.cos(c) * side, z: Math.cos(c) * (U ? 1 : 0) + Math.sin(c) * side }, go = game.perches.step(P.seat, want, pace * dt); if (!go) return U;
      const T = P.seat.rail.dir(P.seat.t); this.yaw += turnTo(this.yaw, Math.atan2(T.x * go, T.z * go)) * (1 - Math.exp(-9 * dt)); P.seat.rail.at(P.seat.t, P.at);
    } else {
      look.yaw -= side * 2.0 * dt; const push = U || input.held.left || input.held.right; this.yaw += turnTo(this.yaw, look.yaw) * (1 - Math.exp(-9 * dt)); if (!push) { this.walking = 0.3; return false; } // on a phone the turn buttons also walk
      const x = this.pos.x + Math.sin(this.yaw) * pace * 1.25 * dt, z = this.pos.z + Math.cos(this.yaw) * pace * 1.25 * dt, F = P.floor, S = world.solid, f = F ? S.floor(x, this.pos.y + 0.1, z) : null, y = F ? (f === null ? -9 : f + 0.16) : (turfH(x, this.pos.y, z) ?? groundH(x, z)) + 0.16, rise = (y - this.pos.y) / (pace * 1.25 * dt + 1e-6);
      { const q = this.pos.clone().set(x, y + 0.06, z); S.gather(q); if (y > -8 && S.push(q, 0.1) && Math.abs(S.best.y) < 0.6) return false; } if (rise < -3) return U; if (rise > 1.6 || (!F && y - 0.16 < world.level() + 0.01)) return false; this.pos.set(x, y, z);
    }
    this.walking = 1; this.hop += pace * dt / 0.15; if (Math.floor(this.hop) !== this.hopN) { this.hopN = Math.floor(this.hop); game.fx.step(); } this.satFor = Math.min(this.satFor, 0.5); return false;
  }

  carry(fishMesh, info) {
    this.carrying = info; this.fishMesh = fishMesh;
    fishMesh.position.set(0, 0, 0); fishMesh.rotation.set(0.25, Math.PI / 2, 0);
    this.beakSlot.add(fishMesh);
  }
  // Down it goes, head first: tossed round in the bill, then swallowed whole in three gulps.
  eat() { if (!this.fishMesh || this.swallow) return false; this.swallow = { t: 0, gulps: 0 }; return true; }
  gulping(dt, fx) {
    const s = this.swallow, m = this.fishMesh; if (!m) { this.swallow = null; return; } s.t += dt; const toss = smoothstep(0, 0.45, s.t), down = smoothstep(0.55, 1.65, s.t), pulse = Math.max(0, Math.sin((s.t - 0.55) / 1.1 * Math.PI * 3));
    this.pitch = -0.95 * smoothstep(0, 0.35, s.t) * (1 - smoothstep(1.75, 2.1, s.t)) - (s.t > 0.55 && s.t < 1.65 ? pulse * 0.16 : 0); m.rotation.set(0.25 * (1 - toss), Math.PI / 2 + toss * Math.PI / 2, 0); m.position.set(0, Math.sin(Math.min(s.t / 0.45, 1) * Math.PI) * 0.07, toss * 0.06 - down * 0.30); const thin = 1 - down * 0.62; m.scale.set(thin, thin, 1 - down * 0.35); this.open = lerp(0.42, 0.05, smoothstep(1.3, 1.7, s.t));
    const n = s.t < 0.55 ? 0 : Math.min(3, 1 + Math.floor((s.t - 0.55) / 0.37)); if (n !== s.gulps) { s.gulps = n; if (fx) fx.gulp(); } if (s.t > 1.7 && this.fishMesh) { this.dropFish(); this.swallow = { t: s.t, gulps: 3, done: true }; }
  }
  dropFish() {
    this.swallow = null; this.carrying = null;
    if (this.fishMesh) { this.beakSlot.remove(this.fishMesh); this.fishMesh = null; }
  }

  update(dt, input, world, water, game) {
    const fx = game.fx, particles = game.particles;
    this.time += dt; this.loved = Math.max(0, (this.loved || 0) - dt); this.tangleCool = Math.max(0, (this.tangleCool || 0) - dt); this.tangle = Math.max(0, this.tangle - dt); this.flapCd -= dt; this.lastFlap += dt;
    if (this.blackout > 0) this.blackout -= dt;
    if (this.netted) { this.floating = false; game.fishers.hold(this, dt, input, game); this.animate(dt, true, 0); this.sync(); return; }
    if (this.float(dt, input, water, game)) { this.animate(dt, this.lastFlap < 0.3, 0); this.sync(); return; }
    const controls = this.blackout <= 0 && this.tangle <= 0 && game.state === 'play';
    const L = controls && input.is('left'), R = controls && input.is('right');
    const F = controls && (input.is('flap') || input.is('up')), D = controls && input.is('dive');
    const f = this.forward;

    if (this.perched) {
      this.vel.set(0, 0, 0); this.satFor = (this.satFor || 0) + dt; const at0 = this.perched.at; if (at0 && at0.y + 0.1 < world.level()) { this.perched = null; this.vel.set(0, 3, 0); this.lastFlap = 0; } // the river took the perch
    }
    if (this.perched) {
      const P = this.perched; if (P.seat) P.seat.rail.at(P.seat.t, P.at); // it may be moving, like the fishing nets
      if (P.at) { this.pos.x = approach(this.pos.x, P.at.x, 9, dt); this.pos.z = approach(this.pos.z, P.at.z, 9, dt); if (P.seat) this.pos.y = approach(this.pos.y, P.at.y + 0.12, 14, dt); } // settle onto the branch itself
      this.breath = B.breathSeconds;
      this.wetness = approach(this.wetness, 0, 0.9, dt); if (this.hurt > 0 && this.satFor > 1) { const was = this.hurt; this.hurt = Math.max(0, was - dt * 0.2); this.preen = 0.3; if (this.hurt === 0) game.preened(); } // a sitting bird puts its feathers right
      if (this.shakeOff > 0) {
        this.shakeOff -= dt;
        if (this.wetness > 0.1 && Math.random() < dt * 60) particles.drop(this.pos.x + rand(-0.15, 0.15), this.pos.y + rand(-0.05, 0.1), this.pos.z + rand(-0.15, 0.15), rand(-1.5, 1.5), rand(0, 1), rand(-1.5, 1.5));
      }
      const key = L || R || F || D, inNest = this.perched.kind === 'nest'; if (!key) this.keyHeld = false;
      this.walking = 0; const off = key && !this.keyHeld && (inNest || input.is('flap') || D || this.walk(dt, input, world, game));
      if (off) {
        if (!inNest && game.look.on) this.yaw = game.look.yaw; // it flies where you are looking
        if (inNest) { this.leftNest = true; this.leaving = 1.1; this.yaw = Math.PI / 2; } this.satFor = 0;
        this.perched = null;
        this.vel.copy(this.forward).multiplyScalar(3.5); this.vel.y = inNest ? 0 : D ? -1 : 2.6;
        this.lastFlap = 0; this.offAt = this.time; fx.flap();
      } else { this.animate(dt, false, false); this.sync(); return; }
    }

    const prevIn = this.inWater;
    this.tucked = D;
    const turn = clamp((R ? 1 : 0) - (L ? 1 : 0) + (controls ? input.steer : 0), -1, 1); // a phone steers softly, keys all the way
    const vh = this.hSpeed;

    // ---------------- landing where you chose (E): the bird flies itself there and flares; any key breaks it off
    if (controls && this.goHome && !this.homing && input.once('sit')) { this.homing = true; this.homeT = 0; this.landing = null; this.noHome = 0; input.pressed.sit = false; }
    if (controls && !prevIn && !this.landing && input.once('sit') && game.perches.target) { this.landing = { ...game.perches.target, t0: this.time, was: L || R || F || D }; }
    if (this.landing) {
      const g = this.landing, to = g.rail.at(g.t); to.y += 0.13; const gap = to.sub(this.pos), d = gap.length(), key = L || R || F || D; if (!key) g.was = false;
      if ((key && !g.was) || !controls || prevIn || this.time - g.t0 > 4) this.landing = null;
      else if (d < 0.16) { const s = this.freeSeat(g, game); this.settle(s, s.rail.at(s.t).y + 0.12); this.animate(dt, false, 0); this.sync(); return; }
      else {
        const k = 1 - Math.exp(-7 * dt), sp = clamp(d * 2.6, 1.3, 7.5); this.vel.lerp(gap.multiplyScalar(sp / d), k); if (this.hSpeed > 0.4) this.yaw += turnTo(this.yaw, Math.atan2(this.vel.x, this.vel.z)) * k; if (this.lastFlap > 0.24) { this.lastFlap = 0; fx.flap(); }
        this.tucked = false; this.pos.addScaledVector(this.vel, dt); this.animate(dt, true, 0); this.pitch = approach(this.pitch, d < 1.6 ? -0.55 : -0.1, 8, dt); this.sync(); return;
      }
    }

    if (!prevIn) {
      // ---------------- air
      if (!this.homing) { // (on the way into the hole the nest leads, see below)
        this.steer = approach(this.steer || 0, turn, 12, dt); this.yaw -= this.steer * (this.tucked ? B.tuckTurnRate : B.turnRate) * dt; // the lean comes first, then the turn
        this.vel.x = vh * Math.sin(this.yaw); this.vel.z = vh * Math.cos(this.yaw);
      }
      this.over = water.over(this.pos.x, this.pos.z) ? this.pos.y - water.heightAt(this.pos.x, this.pos.z) : 99; this.skim = this.tucked || this.leaving > 0 ? 0 : 1 - smoothstep(B.skim.low, B.skim.high, this.over);
      const top = B.cruiseMax * (this.loved ? CONFIG.kiss.speed : 1) * (1 - 0.4 * this.wound);
      if (!this.tucked) {
        if (F && this.flapCd <= 0) {
          this.vel.y = Math.min(Math.max(this.vel.y, -3) + B.flapUp * (1 - 0.4 * this.hurt) * (1 - 0.35 * this.skim), B.climbMax * (1 - 0.35 * this.hurt) * (1 - 0.3 * this.wound));
          const more = B.flapForward * clamp((top + 1 - vh) / 2, 0, 1); this.vel.x += f.x * more; this.vel.z += f.z * more; if (this.over < 0.55) { water.splash(this.pos.x, this.pos.z, 0.13); for (const e of [-1, 1]) particles.drop(this.pos.x - f.z * 0.36 * e, this.pos.y - this.over + 0.02, this.pos.z + f.x * 0.36 * e, this.vel.x * 0.35, rand(0.5, 1.3), this.vel.z * 0.35); } // the wing tips touch
          this.flapCd = B.flapCooldown; this.lastFlap = 0; fx.flap();
        }
        // Lift stands square to the path, so a bird that sinks is also pushed forward: held wings trade height
        // for speed, and wings opened at the end of a stoop bend the fall into a long fast sweep.
        const sink = Math.max(0, -this.vel.y), V = Math.hypot(vh, sink) + 0.01, down = sink / V, held = smoothstep(0.25, 0.6, this.lastFlap), quick = smoothstep(6, 9, V), s = B.skim, low = this.skim;
        const lift = clamp(vh / (B.liftSpeed * lerp(1, s.lift, low)), 0, 1) * B.gravity * lerp(0.97, 1, low), pull = B.gravity * clamp((V / 9) ** 2 - 1, 0, B.pull) * smoothstep(3, 9, sink) * (1 - 0.4 * this.wound);
        this.vel.y += (lift * lerp(1, vh / V, quick) + pull * vh / V - B.gravity) * dt; const push = (lift * quick + pull) * down * dt; this.vel.x += f.x * push; this.vel.z += f.z * push;
        if (low > 0 && sink < 6) { const ride = low * smoothstep(3.2, 5.5, vh); this.vel.y += ride * (sink * 7 + Math.max(0, 0.34 - this.over) * 55) * dt; } // the cushion between wings and water
        const k = 1 / (1 + B.airDrag * (1 - 0.5 * held * quick) * lerp(1, s.drag, low) * dt);
        this.vel.x *= k; this.vel.z *= k; this.vel.y *= 1 / (1 + B.airDrag * 1.4 * dt);
        const vh2 = this.hSpeed; if (vh2 > top) { const to = (top + (vh2 - top) * Math.exp(-0.7 * dt)) / vh2; this.vel.x *= to; this.vel.z *= to; } // speed won from height fades slowly
      } else {
        this.vel.y -= B.gravity * B.tuckGravityMul * (1 - 0.3 * this.wound) * dt; // a hurt bird cannot hold a full stoop
        this.vel.multiplyScalar(1 / (1 + B.tuckAirDrag * dt));
        if (this.speed > B.diveMax) this.vel.setLength(B.diveMax);
      }
      this.breath = Math.min(B.breathSeconds, this.breath + B.breathRegen * dt);
      this.wetness = approach(this.wetness, 0, 0.5, dt);
      if (this.wetness > 0.2 && Math.random() < dt * 40 * this.wetness) {
        particles.drop(this.pos.x + rand(-0.12, 0.12), this.pos.y + rand(-0.06, 0.06), this.pos.z + rand(-0.12, 0.12),
          this.vel.x * 0.4 + rand(-1, 1), this.vel.y * 0.3 + rand(-0.5, 0.5), this.vel.z * 0.4 + rand(-1, 1));
      }
    } else {
      // ---------------- water
      this.yaw -= turn * 1.7 * dt;
      this.vel.x = vh * Math.sin(this.yaw); this.vel.z = vh * Math.cos(this.yaw);
      if (F) { this.vel.y += B.swimThrust * dt; this.vel.x += f.x * B.swimThrust * 0.5 * dt; this.vel.z += f.z * B.swimThrust * 0.5 * dt; }
      this.vel.y += (B.buoyancy * (this.blackout > 0 ? 1.5 : 1) - B.gravity * B.waterGravityMul) * dt;
      const choke = game.hyacinth.choke(this.pos.z); // roots to push through, and less air to last on
      this.vel.multiplyScalar(1 / (1 + (this.tucked ? B.tuckWaterDrag : B.waterDrag) * (1 + choke * 0.9) * dt));
      if (this.blackout <= 0) {
        this.breath -= dt * (this.loved ? CONFIG.kiss.breath : 1) * (1 + choke * 1.3 + this.wound * 0.7);
        if (this.breath <= 0) {
          this.breath = 0; this.blackout = B.blackoutSeconds; this.dropFish(); this.tucked = false;
          fx.gasp(); game.toast('Out of breath!', '#ffb199');
        }
      }
      this.wetness = 1;
      if (Math.random() < dt * (8 + this.speed * 0.6)) particles.bubble(this.pos.x + rand(-0.1, 0.1), this.pos.y + rand(-0.05, 0.05), this.pos.z + rand(-0.1, 0.1));
    }

    if (prevIn) { this.skim = 0; this.over = 0; }
    const prevY = this.pos.y, was = this.pos.clone();
    this.pos.addScaledVector(this.vel, dt);
    if (!this.homing && this.leaving <= 0) this.bump(was, dt, world, game); if (this.perched) { this.animate(dt, false, 0); this.sync(); return; }

    // ---------------- surface crossing
    const overWater = water.over(this.pos.x, this.pos.z);
    const surf = water.heightAt(this.pos.x, this.pos.z);
    const nowIn = overWater && this.pos.y < surf;
    if (nowIn && !prevIn) this.enterWater(surf, water, game);
    if (!nowIn && prevIn) this.exitWater(surf, water, game);
    this.inWater = nowIn;

    // ---------------- nest: a bird that flies at the hole is led in; the rest of the bank is a wall
    const n = world.nest; this.leaving = Math.max(0, (this.leaving || 0) - dt);
    const out = this.pos.x - n.x, dy = this.pos.y - n.y, dz = this.pos.z - n.z, away = Math.hypot(dy, dz), faces = -Math.sin(this.yaw); // faces: 1 = straight at the bank
    const shut = this.inWater || this.tucked || this.leaving > 0 || this.blackout > 0;
    // Coming down on the stick below the hole is a landing there, not a visit to the nest; a flap from there goes in.
    // A slow bird keeps the narrow rule, so it can still choose the stick; so does everybody while a raider is on the wall.
    this.noHome = Math.max(0, (this.noHome || 0) - dt); const wideIn = this.speed > 3 && !game.creatures.crabs.climbers.length && !game.creatures.snakes.climbers.length, near = out > -0.2 && out < 2.6 && away < 0.85 + out * 0.4 && faces > 0.35 && (dy > 0.2 || away < 0.4 || (this.lastFlap < 0.1 && out < 1));
    const soon = Math.min(out / Math.max(-this.vel.x, 0.5), 0.6), over = out > 0 && ((dy > 0.7 && this.vel.y > 1) || this.pos.y + this.vel.y * soon - B.gravity / 2 * soon * soon > W.wallTop - 0.7); // climbing past the hole, or making for the grass above
    if (!this.homing && !shut && !this.noHome && !over && (near || (wideIn && out > 0 && out < CONFIG.home.reach && away < 1.4 + out * 0.5 && faces > 0.3))) { this.homing = true; this.homeT = 0; }
    if (this.homing) { // steering away from the hole, or diving, breaks it off
      this.homeT += dt; const side = turnTo(this.yaw, Math.atan2(-out, -dz)); this.balk = turn && out > 0.9 && (turn > 0 ? side > -0.15 : side < 0.15) ? (this.balk || 0) + dt : 0; if (shut || this.homeT > 5 || this.balk > 0.45) { this.homing = false; this.noHome = 1; this.balk = 0; }
    }
    if (this.homing && out > 1.1) { // still some way off: glide to a point just before the hole
      const ax = 0.7 - out, d = Math.hypot(ax, dy, dz), sp = clamp(d * 2.4, 3, 7.5), k = 1 - Math.exp(-6 * dt); this.vel.x += (ax / d * sp - this.vel.x) * k; this.vel.y += (-dy / d * sp - this.vel.y) * k; this.vel.z += (-dz / d * sp - this.vel.z) * k; if (this.lastFlap > 0.3 && dy < 0.3) { this.lastFlap = 0; fx.flap(); }
      if (this.hSpeed > 0.4) this.yaw += turnTo(this.yaw, Math.atan2(this.vel.x, this.vel.z)) * k;
    } else if (this.homing) {
      const wide = clamp((away - 0.2) / 0.6, 0, 1), k = 1 - Math.exp(-9 * dt); // line up with the hole first, then go in
      this.vel.x += (lerp(-3.6, out > 0.75 ? -1.2 : 0.8, wide) - this.vel.x) * k;
      this.vel.y += (clamp(-dy * 6, -4, 4) - this.vel.y) * k; this.vel.z += (clamp(-dz * 6, -4, 4) - this.vel.z) * k;
      this.yaw += turnTo(this.yaw, -Math.PI / 2) * (1 - Math.exp(-8 * dt));
    }
    let inTunnel = false; this.graze = Math.max(0, (this.graze || 0) - dt);
    // Just too low for the grass above the nest: it hops up over the edge instead of beating against it.
    const edge = turfEdge(this.pos.z), rim = this.pos.x > W.wallX - 0.6 && was.x >= edge - 0.02 ? W.wallTop + 0.57 : -9;
    if (rim > 0 && !this.homing && !this.tucked && this.pos.x < edge && this.pos.y < rim && this.pos.y > W.wallTop - 0.6 && this.speed < 11) { this.pos.x = edge; this.vel.y = Math.max(this.vel.y, 2.6); this.vel.x = Math.max(this.vel.x, -2.5); if (this.lastFlap > 0.3) { this.lastFlap = 0; fx.flap(); } }
    const face = this.homing || this.leaving > 0 ? n.x + this.r : bankX(this.pos.y, this.pos.z) + 0.24; // the bank as it is drawn, with room for the bill
    if (this.pos.x < face && Math.abs(this.pos.z) < W.wallZ && this.pos.y < W.wallTop - 0.1 && this.pos.y > -1) {
      inTunnel = away < 0.5 && this.pos.x > n.x - n.depth - 0.2;
      if (inTunnel) {
        this.pos.y = approach(this.pos.y, n.y - 0.08, 12, dt); this.pos.z = approach(this.pos.z, n.z, 12, dt);
        if (this.leaving > 0) { this.yaw = Math.PI / 2; this.vel.set(Math.max(this.vel.x, 4), 0, 0); } // straight out, whatever keys are down
        const back = n.x - n.depth + 0.4;
        if (this.pos.x < back) { this.pos.x = back; this.vel.x = Math.max(this.vel.x, 0); }
        if (this.pos.x < n.x - 0.5 && this.vel.x <= 0.5) { this.perchOn(n.y - 0.08, 'nest'); this.yaw = Math.PI / 2; }
      } else {
        // The bank turns the bird along its face. Without that it would keep flying into the earth.
        const hit = -this.vel.x; this.pos.x = face;
        if (hit > 0) {
          if (!this.homing) this.crash(hit, 'the bank', game);
          this.vel.x = Math.min(hit * 0.25, 1.5);
        }
        this.graze = 0.4;
      }
    }
    if (this.graze > 0 && !this.homing && !inTunnel && !this.inWater && Math.sin(this.yaw) < 0.4) this.yaw += clamp(turnTo(this.yaw, Math.cos(this.yaw) >= 0 ? 0.45 : Math.PI - 0.45), -7 * dt, 7 * dt);

    if (this.inWater) game.deep.strike(this, game);
    // ---------------- ground / riverbed
    const h = groundH(this.pos.x, this.pos.z) + 0.16;
    if (!this.inWater && !inTunnel) this.earth(was, dt, game);
    else if (this.pos.y < h && !inTunnel) {
      this.pos.y = h; {
        const hit = -this.vel.y; if (hit > 4) particles.mud(this.pos.x, this.pos.y - 0.1, this.pos.z, hit > 9 ? 30 : 12); if (hit > CONFIG.deep.mudFrom && !game.farm.soft(this.pos)) game.struck('mud', clamp(0.05 + (hit - CONFIG.deep.mudFrom) * 0.015, 0, 0.16));
        this.vel.y = -this.vel.y * 0.2; this.vel.x *= 0.9; this.vel.z *= 0.9;
      }
    }
    // ---------------- branches
    if (!this.perched && !this.tucked && this.vel.y <= 0) {
      for (const p of world.perches) {
        if (p.kind !== 'branch') continue;
        const d = Math.hypot(this.pos.x - p.pos.x, this.pos.z - p.pos.z);
        if (d < p.r && prevY >= p.pos.y - 0.05 && this.pos.y <= p.pos.y + 0.1 && this.pos.y > p.pos.y - 0.5) {
          if (this.speed < B.perchSpeed) { const q = p.mate || p.reads !== undefined ? null : game.perches.nearest(this.pos, 0.9, null, false); if (q && q.rail.at(q.t).distanceTo(p.pos) < p.r + 0.5) this.settle(this.freeSeat(q, game), this.pos.y); else this.perchOn(p.pos.y + 0.12, 'branch', p.pos, p); }
          else { this.pos.y = p.pos.y + 0.12; this.vel.y = -this.vel.y * 0.35; this.vel.x *= 0.7; this.vel.z *= 0.7; }
          break;
        }
      }
    }
    // any other branch, edge or rope: glide onto it slowly, without flapping
    if (!this.perched && !this.tucked && !this.homing && !this.inWater && this.vel.y <= 0.2 && this.lastFlap > 0.35 && this.speed < B.perchSpeed && this.time - (this.offAt || -9) > 0.7) {
      const feet = this.pos.clone(); feet.y -= 0.12; const q = game.perches.nearest(feet, 0.34); if (q && q.rail.at(q.t).y > world.level() + 0.1) this.settle(this.freeSeat(q, game), this.pos.y);
    }
    // ---------------- bounds
    { const c = channelCenter(this.pos.z), r = 110; this.pos.x = clamp(this.pos.x, c - r, c + r); }
    this.pos.z = clamp(this.pos.z, -RIVER.length / 2 + 10, reach.top - 10);
    if (this.pos.y > 90) { this.pos.y = 90; this.vel.y = Math.min(this.vel.y, 0); }

    this.animate(dt, L || R || F, turn);
    this.sync();
  }

  // The ground and its slopes, as they are drawn. The bird stops at the surface and slides along it. Flying into it hard is a crash.
  earth(was, dt, game) {
    const S = CONFIG.solid, p = this.pos, look = (q) => { const top = turfH(q.x, q.y, q.z); if (top !== null) return { g: top, n: new THREE.Vector3(0, 1, 0), gap: q.y - top - 0.16 }; const g = groundH(q.x, q.z), e = 0.2; if (q.x < W.wallX + 1.5 && Math.abs(q.z) < W.wallZ && q.y < W.wallTop) return { g, n: new THREE.Vector3(0, 1, 0), gap: q.y - g - 0.16 }; // the nest bank is a wall of its own
      const gx = (groundH(q.x + e, q.z) - groundH(q.x - e, q.z)) / (2 * e), gz = (groundH(q.x, q.z + e) - groundH(q.x, q.z - e)) / (2 * e), ny = 1 / Math.hypot(1, gx, gz); return { g, n: new THREE.Vector3(-gx * ny, ny, -gz * ny), gap: (q.y - g) * ny - lerp(0.28, 0.16, smoothstep(0.5, 0.9, ny)) }; };
    const far = Math.min(8, Math.ceil(was.distanceTo(p) / 0.2)), step = new THREE.Vector3(); let hit = null; // small steps, so a fast bird cannot pass a ridge
    for (let i = 1; i <= Math.max(far, 1) && !hit; i++) { step.lerpVectors(was, p, i / Math.max(far, 1)); const k = look(step); if (k.gap < 0) { hit = k; if (i < far) p.copy(step); } } if (!hit) return false;
    for (let i = 0, k = hit; i < 4 && k.gap < 0; i++) { p.addScaledVector(k.n, -k.gap + 0.002); k = look(p); } const soil = () => (turfH(p.x, p.y, p.z) ?? groundH(p.x, p.z)) + 0.16; p.y = Math.max(p.y, soil());
    const n = hit.n, into = Math.max(0, -this.vel.dot(n)), steep = n.y < 0.62;
    if (!steep && this.vel.y <= 0 && this.speed < B.perchSpeed && !this.tucked) { const y = soil(); if (turfH(p.x, p.y, p.z) !== null) p.x = Math.min(p.x, turfEdge(p.z) - 0.1); this.perchOn(y, 'ground'); return true; }
    this.vel.addScaledVector(n, into * 1.28); const k = steep ? 0.94 : 0.6; this.vel.x *= k; this.vel.z *= k; if (steep) { this.side = 0.3; this.wallYaw = Math.atan2(n.x, n.z); }
    this.crash(into, steep ? 'the bank' : 'the ground', game); return true;
  }
  // into: metres a second straight at the earth
  crash(into, name, game) {
    const S = CONFIG.solid; if (into > S.touch) game.skill.touch(); if (into <= S.knock) return;
    if (this.time - (this.knockT || -9) > 0.4) { this.knockT = this.time; game.fx.thud(); game.shake = Math.max(game.shake, 0.3); game.particles.mud(this.pos.x, this.pos.y, this.pos.z, 10); }
    if (into > S.earth && this.time - (this.offAt || -9) > 0.5) game.struck('wall', clamp(0.04 + (into - S.earth) * S.harm, 0, S.most), name);
  }

  // Walls, bridges, trunks, boats: the bird slides off what it brushes, and pays for what it flies into.
  bump(was, dt, world, game) {
    const S = CONFIG.solid, flat = this.hSpeed, t = world.solid.move(this.pos, was, this.vel, this.r); this.side = Math.max(0, (this.side || 0) - dt);
    if (t) {
      const n = t.n, hit = t.into; if (n.y > 0.65 && !this.inWater && !this.tucked && this.vel.y <= 0.3 && this.lastFlap > 0.3 && this.speed < B.perchSpeed && hit < S.hard && !t.thin) { const y = world.solid.floor(this.pos.x, this.pos.y, this.pos.z); if (y !== null && y > world.level() + 0.05) return this.perchOn(y + 0.16, 'ground', null, null, null, true); }
      if (Math.abs(n.y) < 0.75) { this.side = 0.3; this.wallYaw = Math.atan2(n.x, n.z); this.vel.addScaledVector(n, Math.min(hit * 0.28, 2.2)); }
      if (hit > S.touch) game.skill.touch(); if (hit > S.knock) { game.shake = Math.max(game.shake, 0.3); if (this.time - (this.knockT || -9) > 0.4) { this.knockT = this.time; game.fx.thud(); } } if (hit > S.hard && this.time - (this.offAt || -9) > 0.5) game.struck('wall', clamp(0.04 + (hit - S.hard) * S.harm, 0, S.most) * (t.thin ? 0.4 : 1), called(t.name));
      if (hit > S.knock) { const k = 1 - clamp((hit - S.knock) / 30, 0, 0.6); this.vel.multiplyScalar(k); }
    }
    // it turns along the wall, so nobody is left beating against it
    if (this.side > 0 && !this.inWater) { const off = turnTo(this.yaw, this.wallYaw), over = Math.abs(off) - 1.35; if (over > 0) { this.yaw += Math.sign(off) * Math.min(over, 6 * dt); if (t && flat > 1) { const h = this.hSpeed; this.vel.x = Math.sin(this.yaw) * h; this.vel.z = Math.cos(this.yaw) * h; } } }
  }

  // two birds do not sit on the same spot
  freeSeat(q, game) {
    const s = { rail: q.rail, t: q.t }; if (s.rail.p.length < 2) return s; const taken = (t) => { const p = s.rail.at(t); p.y += 0.12; return [...game.friends.values(), game.mate].some((f) => f.group.visible && f.perched && f.pos.distanceTo(p) < 0.32); };
    for (const d of [0, 0.4, -0.4, 0.8, -0.8]) if (s.rail.ok(q.t + d) && !taken(q.t + d)) { s.t = q.t + d; break; } return s;
  }

  enterWater(surf, water, game) {
    const sp = this.speed; this.entry = sp;
    const vertical = -this.vel.y / (sp + 0.01);
    const clean = this.tucked && vertical > 0.65;
    const damp = clean ? B.tuckEntryDamp : B.entryDamp;
    this.vel.multiplyScalar(damp); if (sp > 6 && game.hyacinth.covers(this.pos.x, this.pos.z)) game.matted(this);
    water.splash(this.pos.x, this.pos.z, clamp(sp / 25, 0.25, 1.6) * (clean ? 0.7 : 1.5));
    game.particles.spray(this.pos.x, surf, this.pos.z, clean ? sp * 0.25 : sp * 0.45, clean ? 34 : 70, clean ? 1.3 : 0.8);
    game.particles.plunge(this.pos.x, surf, this.pos.z, this.vel, Math.round(clamp(sp * 6, 30, 190)));
    game.fx.splash(clamp(sp / 25, 0.2, 1));
    const fresh = this.time - this.lastTransition > 0.6;
    this.lastTransition = this.time;
    if (!fresh) return;
    if (sp > 12) { game.slowmo(clean ? 0.3 : 0.45, 0.35); game.shake = clean ? 0.25 : 0.7; }
    if (!clean && sp > 10) game.bellyFlop(sp);
    else if (clean && sp > 22) game.toast('Clean dive!', '#9be7ff');
  }

  exitWater(surf, water, game) {
    const sp = this.speed;
    this.lastTransition = this.time;
    water.splash(this.pos.x, this.pos.z, clamp(sp / 20, 0.15, 0.8));
    game.particles.spray(this.pos.x, surf, this.pos.z, sp * 0.3 + 1.5, 24, 1);
    for (let i = 0; i < 14; i++) {
      game.particles.drop(this.pos.x + rand(-0.15, 0.15), this.pos.y + rand(-0.1, 0.1), this.pos.z + rand(-0.15, 0.15),
        this.vel.x * 0.5 + rand(-1.5, 1.5), this.vel.y * 0.4 + rand(-0.5, 1), this.vel.z * 0.5 + rand(-1.5, 1.5));
    }
    game.fx.exitWater();
    this.wetness = 1;
  }

  animate(dt, paddling, turn) {
    const vh = this.hSpeed;
    let targetPitch;
    if (this.perched) targetPitch = 0;
    else if (this.inWater) targetPitch = Math.atan2(-this.vel.y, vh + 0.6) * 0.85;
    else if (this.tucked) targetPitch = Math.atan2(-this.vel.y, vh + 0.01);
    else targetPitch = clamp(-this.vel.y * 0.06, -0.5, 0.45);
    this.pitch = approach(this.pitch, targetPitch, this.tucked ? 12 : 6, dt);
    this.stoop = approach(this.stoop || 0, this.tucked && !this.inWater && !this.perched ? smoothstep(9, 26, this.speed) : 0, this.tucked ? 5 : 9, dt); if (this.perched) this.skim = 0; // 1 = a bullet
    const T = this.turnK = approach(this.turnK || 0, this.perched ? 0 : turn, 9, dt), vf = this.perched ? 0 : vh;
    this.roll = approach(this.roll, this.perched ? 0 : T * (this.tucked ? 0.35 : this.inWater ? 0.4 : Math.min(Math.atan(vh * B.turnRate / B.gravity) * 0.85, 1.0)), 7, dt); // it leans into the turn, the more the faster it flies
    this.fold = approach(this.fold, this.tucked || this.perched ? 1 : this.floating && !paddling ? 0.9 : 0, 14, dt);
    if (this.inWater) this.wingT += dt * (paddling ? 10 : 3);
    else if (!this.tucked && !this.perched) this.wingT += dt * (this.lastFlap < 0.25 ? 26 : (this.vel.y > 0 ? 14 : 5));
    // Wing beat: stretched and flat on the way down; on the way up the wrist folds and the feathers turn to let the air through.
    const rate = this.inWater ? (paddling ? 10 : 3) : this.lastFlap < 0.25 ? 26 : this.vel.y > 0 ? 14 : 5, power = clamp((rate - 5) / 14, 0.03, 1);
    this.beatK = approach(this.beatK || 0, power, 7, dt);
    // slow: flaring to land or climbing hard. fast: a flat, swept glide. Each wing then answers the turn in its own way: the
    // inner one is drawn in and dips, the outer one reaches; and on a glide both keep trimming, as a real bird does.
    const K = this.beatK, air = !this.perched && !this.inWater, slow = this.slowK = approach(this.slowK || 0, air && !this.tucked ? Math.max(this.landing ? 0.9 : 0, 1 - smoothstep(4, 9, vf), clamp(this.vel.y * 0.1, 0, 0.5)) : 0, 6, dt), quick = this.quickK = approach(this.quickK || 0, air ? smoothstep(12, 24, this.speed) : 0, 4, dt), still = (1 - K) * (air ? 1 : 0);
    const at = (t) => [1, -1].map((e) => {
      const inner = Math.max(0, -e * T), outer = Math.max(0, e * T), rise = smoothstep(0, 0.9, Math.cos(t + 0.35)), A = K * (1 + 0.12 * outer - 0.22 * inner), trim = still * (Math.sin(this.time * 2.3 + e * 1.3) + Math.sin(this.time * 3.9 + e * 2.1)) * 0.5;
      return {
        lift: Math.sin(t) * 0.80 * A + 0.05 + still * (0.10 + 0.12 * slow - 0.05 * quick) + 0.08 * outer - 0.14 * inner + trim * 0.022, hand: Math.sin(t - 1.0) * 0.62 * A - rise * K * 0.12 + still * (0.16 * slow - 0.20) - 0.10 * inner,
        twist: -Math.cos(t) * 0.36 * K - (air ? 0.20 : 0) - 0.14 * outer + 0.18 * inner - 0.16 * slow * still + trim * 0.05, sweep: Math.sin(t) * 0.16 * K + 0.24 * quick * still - 0.10 * slow + 0.10 * inner,
        reach: clamp(1 - K * 0.58 * rise - inner * 0.30 - 0.24 * quick * still - (this.inWater ? 0.12 : 0) + trim * 0.03, 0.15, 1), fan: 0.2 + 0.9 * slow - 0.5 * quick + 0.35 * outer, flex: -Math.cos(t) * 0.8 * K + still * (0.5 + 0.4 * slow + 0.3 * outer), slot: rise * K * 0.75 + slow * 0.12, thumb: Math.max(slow, 0.5 * outer),
      };
    });
    const now = at(this.wingT), step = Math.min(rate * 0.0052, 0.14), brake = this.perched ? 0.06 : this.tucked ? 0.05 * (1 - this.stoop) : this.inWater ? 0.35 : clamp(0.07 + 0.26 * still + 0.70 * slow * (this.landing ? 1 : 1 - 0.75 * K) - 0.20 * quick + Math.abs(T) * 0.38, 0.03, 1);
    this.spread = approach(this.spread || 0.3, brake, 6, dt); const calm = this.tucked ? 0.25 : 1;
    const upright = !this.perched ? 0 : (this.perched.kind === 'nest' ? this.nestSit ?? 0.5 : 1) * (this.walking === 1 ? 0.86 : 1); this.sitK = approach(this.sitK, upright, this.perched ? 7 : 14, dt);
    this.open = approach(this.open || 0, this.fishMesh ? 0.10 : 0, 14, dt);
    if (this.swallow) { if (this.swallow.done) { this.swallow.t += dt; this.pitch = -0.95 * (1 - smoothstep(1.75, 2.1, this.swallow.t)); if (this.swallow.t > 2.2) this.swallow = null; } else this.gulping(dt, this.gulpFx); }
    const smear = smoothstep(9, 22, rate) * (this.inWater ? 0.4 : 0.9); this.carriage = approach(this.carriage || 0, air && !this.tucked && !this.homing ? (0.30 - 0.14 * quick) * (1 - 0.75 * clamp(-this.pitch / 0.4, 0, 1)) : 0, 5, dt); this.bob = air ? -Math.sin(this.wingT) * 0.013 * K : 0;
    this.look.pose({ wings: now, was: smear > 0.05 && this.fold < 0.8 ? [0.5, 1.5, 2.5, 3.5].map((i) => at(this.wingT - step * i)) : null, fold: this.fold, smear, spread: this.spread, tip: -0.03 + this.spread * 0.10 + slow * 0.22 + Math.sin(this.wingT - 0.6) * 0.05 * K, tilt: -T * 0.38, sway: -T * 0.20, sit: this.sitK, open: this.open,
      look: [clamp((this.carriage - this.pitch) * 0.6, -0.35, 0.30) * calm, -T * 0.36 * calm, clamp(-this.roll * 0.85, -0.85, 0.85) * calm] }); // the head stays level and looks where it is going
    const st = this.stoop, big = B.size / 0.42; this.group.scale.set(big * (1 - 0.09 * st), big * (1 - 0.13 * st), big * (1 + 0.08 * st)); // every feather pressed flat
    this.look.feet.visible = this.perched != null;
    if (this.preen > 0) { this.preen -= dt; this.pitch = 0.35 + Math.sin(this.time * 9) * 0.10; this.roll = Math.sin(this.time * 0.9) * 0.35; }
    if (this.kissK > 0) { this.pitch = (0.2 + (this.kissTip || 0)) * this.kissK; this.roll = 0.06 * this.kissK; this.preen = 0; }
    if (this.whack > 0) { this.whack -= dt; const t = this.whack * 11; this.pitch = Math.max(0, Math.sin(t)) * 0.75 - 0.15; this.roll = Math.sin(t * 0.5) * 0.3; } // beating a fish on the branch
  }

  sync() {
    this.group.position.copy(this.pos); this.group.position.y += this.bob || 0;
    let shake = 0; if (this.perched && this.walking === 1) { const h = Math.abs(Math.sin(this.hop * Math.PI)); this.group.position.y += h * 0.028; shake = Math.sin(this.hop * Math.PI) * 0.07; }
    if (this.shakeOff > 0) shake = Math.sin(this.time * 60) * 0.12;
    if (this.stoop > 0.05) shake += Math.sin(this.time * 71) * 0.022 * this.stoop; // the air tears at it
    this.group.rotation.set(this.pitch - (this.carriage || 0), this.yaw,  this.roll + shake, 'YXZ');
    if (this.perched && this.perched.kind !== 'nest') { const f = SOLE.copy(this.look.foot).applyEuler(this.group.rotation).multiplyScalar(this.group.scale.x), floor = this.perched.kind === 'branch' ? -0.098 : -0.138; f.y -= floor; this.group.position.addScaledVector(f, -this.sitK); } // the feet stay where they grip, however the body tips
  }
}
