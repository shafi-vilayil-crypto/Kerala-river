// The hawk-eagle. The sky is free, but not for long: a bird that stays high in the open is noticed. First
// there is only the whistle, then a shape turning overhead, then it folds its wings. Trees, water and the
// low air over the river are safe, and a sharp turn at the last moment makes it miss.
// It is a thief too. When it circles over the river and you pass near with a fish, it may come after you, low
// or high, until it has the fish or loses sight of you: among the trees, under water or in the nest.
import * as THREE from 'three';
import { TAU, clamp, approach, turnTo, rand } from './util.js';
import { surface, U } from './materials.js';
import { merge } from './world.js';
import { flesh } from './fishers.js';
import { sheet } from './hyacinth.js';
import { CONFIG } from './config.js';
import { reach, channelCenter } from './river.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h), E = CONFIG.eagle, WHITE = C(0xffffff);
function plume() { // two feathers side by side: a barred flight feather and a short brown covert
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'); g.fillStyle = 'rgba(90,66,44,0.004)'; g.fillRect(0, 0, 256, 512);
  for (const [x0, long] of [[0, true], [128, false]]) { g.save(); g.beginPath(); const w = (v) => 56 * Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.06 + v * 0.9)), long ? 0.45 : 0.7); for (let i = 0; i <= 50; i++) g.lineTo(x0 + 64 + w(i / 50), 4 + i / 50 * 504); for (let i = 50; i >= 0; i--) g.lineTo(x0 + 64 - w(i / 50) * (long ? 0.72 : 1), 4 + i / 50 * 504); g.closePath(); g.clip(); const d = g.createLinearGradient(0, 0, 0, 512); d.addColorStop(0, long ? '#cdbb9c' : '#8a6a48'); d.addColorStop(0.6, long ? '#a08664' : '#6b4d32'); d.addColorStop(1, long ? '#4a3626' : '#a98a62'); g.fillStyle = d; g.fillRect(x0, 0, 128, 512); if (long) for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(44,30,20,0.72)'; g.beginPath(); g.ellipse(x0 + 64, 130 + i * 68, 70, 13, 0.08, 0, 7); g.fill(); } for (let i = 0; i < 150; i++) { g.strokeStyle = `rgba(30,20,12,${0.05 + (i % 5) * 0.03})`; g.beginPath(); g.moveTo(x0 + 64, i * 3.5 - 16); g.lineTo(x0 + (i % 2 ? 126 : 2), i * 3.5 + 18); g.stroke(); } g.strokeStyle = '#e2d3b8'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(x0 + 64, 0); g.lineTo(x0 + 64, 500); g.stroke(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; return t;
}
const LONG = [0, 0.008, 0.5, 0.99], SHORT = [0.5, 0.008, 1, 0.99];
// Seconds until something flying at speed s meets a target at offset d moving with velocity v.
function meet(d, v, s) { const a = s * s - v.lengthSq(), b = d.dot(v), c = d.lengthSq(); return a < 1 ? 0.6 : Math.min(2.5, (b + Math.sqrt(b * b + a * c)) / a); }
export class Eagle {
  constructor(world) {
    this.g = new THREE.Group(); this.g.visible = false; world.scene.add(this.g); this.pos = V(); this.vel = V(0, 0, 1); this.state = 'away'; this.threat = 0; this.t = 0; this.rest = 0; this.call = 0; this.a = 0; this.flap = 0; this.fold = 0; this.yaw = 0; this.roll = 0; this.pitch = 0;
    this.g.add(flesh('eagle', [0x6b4a30, 0xcdb48c, 0x6b4a30, 0x21160f, 0xffffff, 0xd8b43a])); const mat = surface({ map: plume(), vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.4, roughness: 0.8, detail: 0.1, scale: 30, bump: 0.0002, thin: 0.25 });
    const feather = (l, w, uv, sag = 0.06) => sheet(2, 5, (s, v) => [s * w, -(s * s) * w * 0.25 - sag * l * v * v, v * l], uv), M = (x, y, z, ry, rx = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1));
    // a wing reaches out along +x; feathers point back (-z) near the body and outward, spread like fingers, at the tip
    this.wings = [1, -1].map((s) => {
      const arm = [], hand = [], put = (l, x, y, z, a, len, w, uv, sag) => l.push({ geo: feather(len, w, uv, sag), color: WHITE, matrix: M(x, y, z, Math.PI - a) }); for (let i = 0; i < 12; i++) put(arm, 0.03 + i * 0.027, -0.002 * i, 0.02, 0.02 + i * 0.01, 0.235 + Math.sin(i * 0.3) * 0.02, 0.026, LONG, 0.04); for (let r = 0; r < 3; r++) for (let i = 0; i < 13; i++) put(arm, 0.02 + i * 0.026, 0.010 + r * 0.006, 0.045 + r * 0.022, 0.05, 0.135 - r * 0.028, 0.021, SHORT, 0.05);
      for (let i = 0; i < 10; i++) { const k = i / 9; put(hand, 0.02 + k * 0.085, -0.001 * i, 0.03 - k * 0.012, 0.12 + k * 1.22, 0.27 + Math.sin(k * 2.4) * 0.13, 0.027 - k * 0.006, LONG, -0.10); } for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { const k = i / 6; put(hand, 0.01 + k * 0.10, 0.010 + r * 0.006, 0.048 + r * 0.014 - k * 0.012, 0.1 + k * 0.9, 0.15 - r * 0.034, 0.021, SHORT, 0); }
      const bone = (r0, r1, l) => { const g = new THREE.CylinderGeometry(r1, r0, l, 10).rotateZ(-Math.PI / 2).translate(l / 2, 0.006, 0.058), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.72 + uv.getX(i) * 0.05, 0.5); return { geo: g.scale(1, 0.62, 1), color: C(0xd8c4a8) }; }; arm.push(bone(0.030, 0.021, 0.36)); hand.push(bone(0.021, 0.009, 0.13));
      const A = new THREE.Group(), H = new THREE.Group(); A.position.set(s * 0.045, 0.035, 0.03); A.scale.x = s; H.position.set(0.345, 0, 0); for (const [g, l] of [[A, arm], [H, hand]]) { const m = new THREE.Mesh(merge(l.map((p) => ({ ...p, geo: p.geo }))), mat); m.castShadow = true; g.add(m); } A.add(H); this.g.add(A); return { s, A, H };
    });
    const tail = []; for (let i = -4; i <= 4; i++) tail.push({ geo: feather(0.27, 0.027, LONG, 0.02), color: WHITE, matrix: M(i * 0.006, 0.006 + Math.abs(i) * -0.002, -0.17, Math.PI - i * 0.095) }); this.tail = new THREE.Mesh(merge(tail), mat); this.g.add(this.tail); this.g.scale.setScalar(1.15);
  }
  safe(b) { return this.calm || b.perched || b.inWater || b.netted || !this.at && b.pos.y < U.uLevel.value + E.safe; }
  // out of its sight: under water, in the nest, or close to a tree and below its crown
  hidden(b, world) {
    if (b.inWater && !b.floating || b.netted || b.perched && b.perched.kind === 'nest') return true;
    if (!this.trees) { this.trees = new Map(); (world.treeSpots || []).forEach((l, i) => l.forEach((t) => { const k = Math.floor(t.z / 8); if (!this.trees.has(k)) this.trees.set(k, []); this.trees.get(k).push([t.x, t.z, t.y + [13, 10, 11, 14, 5, 8][i] * t.s]); })); }
    const p = b.pos, k = Math.floor(p.z / 8), r = b.perched ? E.tree * 1.7 : E.tree; for (let i = k - 1; i <= k + 1; i++) for (const t of this.trees.get(i) || []) if (p.y < t[2] && Math.hypot(t[0] - p.x, t[1] - p.z) < r) return true; return false;
  }
  // it holds what it took under its feet while it flies off
  take(game, kind) { this.loot = new THREE.Mesh(game.creatures.held[kind], game.creatures.mat); this.loot.position.set(0, -0.13, 0.02); this.g.add(this.loot); }
  drop() { if (this.loot) { this.g.remove(this.loot); this.loot = null; } }
  update(dt, game) {
    this.tough = game.tough;
    this.calm = game.story.tasks.sky;
    const b = game.bird, h = b.pos.y - U.uLevel.value, day = game.dayT < 0.54 || game.dayT > 0.97, play = game.state === 'play' || game.net.together; this.rest -= dt; this.t += dt;
    // a chakara calls it down: it circles over the fish, snatches some, and strikes at birds that are in its way, low as they fly
    const at = day && game.chakara.feast; if (at && this.state === 'away') { this.state = 'feast'; this.a = Math.random() * TAU; this.pos.set(at.x + Math.sin(this.a) * 60, U.uLevel.value + 40, at.z + Math.cos(this.a) * 60); this.g.visible = true; this.t = 0; this.next = rand(5, 9); game.journal.see('eagle'); } if (at) this.at = at; else if (this.at) { this.at = null; if (this.state === 'feast' || this.state === 'snatch') this.leave(); }
    const fish = b.carrying && !b.carrying.litter && !b.swallow && b.fishMesh ? b.carrying : null;
    if (this.state === 'away' && play && day && !at && this.rest <= 0 && game.story.rain < 0.5) { // now and then it circles over a stretch of the river, looking down
      this.idle = (this.idle ?? rand(...E.roam)) - dt; if (this.idle <= 0) { this.idle = rand(...E.roam); const z = clamp(b.pos.z + (Math.random() < 0.5 ? -1 : 1) * rand(55, 90), -640, reach.top - 60); this.over = V(channelCenter(z), 0, z); this.a = Math.random() * TAU; this.pos.set(this.over.x + Math.sin(this.a) * 60, U.uLevel.value + 38, z + Math.cos(this.a) * 60); this.state = 'roam'; this.t = 0; this.call = 1; this.asked = null; this.g.visible = true; }
    }
    if (this.state === 'away' || this.state === 'roam') {
      const seen = play && day && !this.safe(b) && h > E.from && this.rest <= 0 && game.story.rain < 0.5; this.threat = clamp(this.threat + dt * (seen ? 1 + (h - E.from) / 25 : -0.8), 0, 20);
      if (this.threat > E.grace && !this.warned) { this.warned = true; game.fx.eagle(0.35); game.lesson('eagle'); game.journal.see('eagle'); } if (this.threat < 0.5) this.warned = false;
      if (this.threat > E.comes) { this.state = 'circle'; this.t = 0; this.call = 0; this.a = Math.random() * TAU; this.pos.set(b.pos.x + Math.sin(this.a) * 46, b.pos.y + 34, b.pos.z + Math.cos(this.a) * 46); this.g.visible = true; game.fx.eagle(0.7); game.toast('An eagle is above you!', '#ff9a8a'); } else if (this.state === 'away') return;
    }
    const want = V(), was = this.vel.clone(); let speed = 11, turn = 1.6;
    if (this.state === 'feast') {
      this.a += dt * 0.6; want.set(this.at.x + Math.sin(this.a) * 13, U.uLevel.value + 14, this.at.z + Math.cos(this.a) * 13).sub(this.pos); speed = clamp(want.length() * 0.9, 9, 20); turn = 3;
      if (this.t > this.next && want.length() < 12) { this.t = 0; this.next = rand(5, 9); if (play && game.chakara.hot(b) && !this.safe(b) && Math.random() < 0.6) { this.state = 'stoop'; this.set = false; game.fx.rush(); game.fx.eagle(1); } else { this.state = 'snatch'; if (this.pos.distanceTo(b.pos) < 80) game.fx.eagle(0.5); } }
    } else if (this.state === 'snatch') { // down to the water with its feet first, and up again
      const low = this.up ? 14 : 0.35; want.set(this.at.x + (this.up ? Math.sin(this.a) * 14 : 0), U.uLevel.value + low, this.at.z + (this.up ? Math.cos(this.a) * 14 : 0)).sub(this.pos); speed = this.up ? 13 : 17; turn = 4; if (!this.up && (want.length() < 1.6 || this.t > 5)) { this.up = true; game.water.splash(this.pos.x, this.pos.z, 0.5); game.particles.spray(this.pos.x, U.uLevel.value, this.pos.z, 2.2, 14); } if (this.up && (want.length() < 4 || this.t > 9)) { this.up = false; this.state = 'feast'; this.t = 0; }
    } else if (this.state === 'roam') {
      this.a += dt * 0.5; want.set(this.over.x + Math.sin(this.a) * 17, U.uLevel.value + 23, this.over.z + Math.cos(this.a) * 17).sub(this.pos); speed = clamp(want.length() * 0.9, 8, 18); turn = 2.5; const far = this.pos.distanceTo(b.pos); if ((this.call -= dt) <= 0) { this.call = rand(7, 12); if (far < 130) { game.fx.eagle(0.6 * (1 - far / 150)); game.journal.see('eagle'); } }
      if (fish && play && this.asked !== fish && Math.hypot(this.pos.x - b.pos.x, this.pos.z - b.pos.z) < E.near && !this.hidden(b, game.world)) { this.asked = fish; if (Math.random() < E.may) { this.state = 'chase'; this.t = 0; this.tries = 0; this.lost = 0; this.set = false; this.wide = 0; this.call = 2.5; game.fx.eagle(1); game.fx.rush(); game.hud.banner('The eagle wants your fish!', 'Hide close to a tree, dive under, or get into the nest.', 5); } }
      if (this.state === 'roam' && (this.t > E.stays || !day || at || game.story.rain > 0.5)) this.leave();
    } else if (this.state === 'chase') { // after the fish: it follows low, strikes, swings round and comes again
      const gap = this.pos.distanceTo(b.pos), gone = this.hidden(b, game.world); this.lost = gone ? this.lost + dt : Math.max(0, this.lost - dt * 2); this.wide -= dt; if ((this.call -= dt) <= 0) { this.call = rand(2.2, 3.2); game.fx.eagle(0.9); }
      if (gone || this.wide > 0) { const s = this.wide > 0 ? 9 : 5; want.set(b.pos.x + Math.sin(this.t * 1.6) * s, Math.max(b.pos.y, U.uLevel.value) + 6, b.pos.z + Math.cos(this.t * 1.6) * s).sub(this.pos); speed = 13; turn = 3; this.set = false; }
      else if (this.t < E.gives) { const f = V(b.vel.x, 0, b.vel.z), k = this.t / E.gives; if (f.length() > 1) f.normalize(); else f.set(0, 0, 0); want.copy(b.pos).addScaledVector(f, -12 + 4 * k).setY(Math.max(b.pos.y, U.uLevel.value) + 9 - 5 * k).sub(this.pos); speed = clamp(want.length() * 1.6, 9, E.fast + 3); turn = 3.6; } // first it closes in behind you: time to look for cover
      else {
        want.copy(b.pos).sub(this.pos).addScaledVector(b.vel, Math.min(0.8, meet(want, b.vel, E.fast))); speed = gap > 9 ? E.fast : E.fast + 2.5; this.set = this.set || gap < 7 && this.vel.angleTo(want) < 0.2; turn = this.set ? 0.3 : 3.4;
        const go = this.vel.clone().multiplyScalar(dt), near = clamp(b.pos.clone().sub(this.pos).dot(go) / (go.lengthSq() || 1), 0, 1), d = this.pos.clone().addScaledVector(go, near).distanceTo(b.pos);
        if (d < E.hit && play && fish) { b.vel.multiplyScalar(0.5).add(V(0, -4, 0)); b.dropFish(); this.take(game, fish.kind); game.struck('eagle', E.bite); game.fx.heron(); game.toast('It took your fish!', '#ffb199'); this.leave(); }
        else if (this.set && was.dot(want) < 0) { this.set = false; this.wide = 1.3; if (++this.tries < E.passes) game.toast('It missed! It is coming round again', '#ffd27a'); }
      }
      if (this.state === 'chase') { if (!fish) this.leave(); else if (this.lost > E.hides) { game.toast('It lost sight of you. The fish is yours!', '#9be7ff'); this.leave(); } else if (this.tries >= E.passes || this.t > 22) { game.toast('Too quick for it! The eagle gives up', '#9be7ff'); this.leave(); } }
    } else if (this.state === 'circle') {
      this.a += dt * 0.62; const r = 15; want.set(b.pos.x + Math.sin(this.a) * r, b.pos.y + 13, b.pos.z + Math.cos(this.a) * r).sub(this.pos); speed = clamp(want.length() * 0.9, 9, 22); turn = 3; if ((this.call -= dt) <= 0) { this.call = rand(2.6, 3.8); game.fx.eagle(0.8); }
      this.low = this.safe(b) ? (this.low || 0) + dt : 0; if (this.low > 1.6) this.leave(); else if (this.t > E.waits * (1 - 0.3 * game.tough) && !this.low && this.pos.distanceTo(b.pos) < 30) { this.state = 'stoop'; this.t = 0; this.set = false; game.fx.rush(); game.fx.eagle(1); }
    } else if (this.state === 'stoop') {
      const gap = this.pos.distanceTo(b.pos); want.copy(b.pos).sub(this.pos).addScaledVector(b.vel, meet(want, b.vel, Math.min(E.speed, (this.sp || 11) + gap * 0.4))); speed = E.speed; this.set = this.set || gap < 13 && this.vel.angleTo(want) < 0.12; turn = this.set ? E.turn : 8; const go = this.vel.clone().multiplyScalar(dt), near = clamp(b.pos.clone().sub(this.pos).dot(go) / (go.lengthSq() || 1), 0, 1), d = this.pos.clone().addScaledVector(go, near).distanceTo(b.pos); // it aims ahead of you; once lined up and close it is committed, so a hard turn then makes it miss
      if (d < E.hit && play) { b.vel.multiplyScalar(0.4).add(V(0, -7, 0)); game.struck('eagle', E.harm); game.fx.heron(); for (let i = 0; i < 6; i++) game.particles.drop(b.pos.x, b.pos.y, b.pos.z, rand(-1, 1), rand(0, 1), rand(-1, 1)); this.leave(); }
      else if (this.safe(b) && b.pos.y < U.uLevel.value + 7) { game.toast('It gives up', '#9be7ff'); this.leave(); } else if (this.t > 1 && was.dot(want) < 0 && d > 2) { game.toast('It missed!', '#9be7ff'); this.leave(); } else if (this.t > 6) this.leave();
    } else { want.set(this.out.x, 0.55, this.out.z); speed = 14; if (this.t > 7) { this.drop(); this.state = 'away'; this.g.visible = false; this.threat = 0; this.warned = false; return; } }
    if (this.pos.y < U.uLevel.value + (this.at ? 0.3 : this.state === 'chase' ? 0.7 : 3)) want.y = Math.max(want.y, want.length()); want.normalize(); const dir = was.normalize(), ang = dir.angleTo(want); if (ang > 1e-3) { const k = Math.min(1, turn * dt / ang); const s = Math.sin(ang); if (s < 1e-3) dir.lerp(want, k).normalize(); else dir.multiplyScalar(Math.sin((1 - k) * ang) / s).addScaledVector(want, Math.sin(k * ang) / s).normalize(); } this.vel.copy(dir.multiplyScalar(approach(this.sp || 11, speed, 2.2, dt))); this.sp = this.vel.length(); this.pos.addScaledVector(this.vel, dt);
    // flight: long glides, a few heavy beats, wings shut in the stoop
    const yaw = Math.atan2(this.vel.x, this.vel.z), dy = turnTo(this.yaw, yaw), stoop = this.state === 'stoop'; this.yaw = yaw; this.roll = approach(this.roll, clamp(-dy / Math.max(dt, 1e-3) * 0.55, -0.9, 0.9), 3, dt); this.pitch = approach(this.pitch, -Math.asin(clamp(this.vel.y / (this.sp || 1), -1, 1)), 6, dt); this.fold = approach(this.fold, stoop ? 1 : 0, 5, dt);
    const beat = this.state === 'leave' || this.state === 'chase' || (this.t % 5 < 1.4 && !stoop) ? 1 : 0; this.beatK = approach(this.beatK || 0, beat, 4, dt); this.flap += dt * 13; const f = Math.sin(this.flap) * 0.55 * this.beatK, f2 = Math.sin(this.flap - 0.9) * 0.5 * this.beatK; this.g.position.copy(this.pos); this.g.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ');
    for (const w of this.wings) { w.A.rotation.set(0, w.s * this.fold * 0.75, w.s * (0.13 + f)); w.H.rotation.set(0, this.fold * 1.35, 0.08 + f2 - this.fold * 0.1); } this.tail.scale.x = 1 + (1 - this.fold) * 0.55;
  }
  leave() { if (this.at) { this.state = 'feast'; this.t = 0; this.next = rand(5, 9); return; } this.up = false; this.state = 'leave'; this.t = 0; this.rest = E.rest * (1 - 0.4 * (this.tough || 0)); this.low = 0; const a = this.yaw + rand(-0.7, 0.7); this.out = V(Math.sin(a), 0, Math.cos(a)); }
}
