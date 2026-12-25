// Life inside the nest: looking about in the chamber and out of the doorway, sitting on the eggs and rolling them
// under the breast with the bill, calling the mate in to share the warmth, and the small troubles of a full nest.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { clamp, approach, lerp, smoothstep } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), W = CONFIG.world, rand = (a, b) => a + Math.random() * (b - a), TURN = 3.3;
// where the others sit when you are home: x, y, z from the middle of the chamber, and their heading
const BESIDE = [[-0.13, -0.262, -0.15, -1.75], [0.14, -0.262, -0.02, -1.35], [0.10, -0.262, -0.30, -1.9], [0.34, -0.262, -0.2, -1.6]], ROOMY = [[0.30, -0.262, -0.36, -1.75], [0.56, -0.262, -0.2, -1.4], [0.06, -0.262, -0.5, -1.9], [0.5, -0.262, -0.5, -1.7]]; // beside the eggs, and once there are big young in the way

export class NestLife {
  constructor(game) { this.game = game; this.a = 0; this.p = 0.17; this.far = 1; this.yaw = 0; this.tilt = 0; this.brood = 0; this.mateK = 0; this.push = 0; this.next = 9; this.prank = 16; this.told = new Set(); this.turn = null; this.gag = null; this.free = 9; }
  get here() { const p = this.game.bird.perched; return !!p && p.kind === 'nest'; }
  get door() { return this.here && !!this.game.bird.perched.door; }
  get mateIn() { return (this.game.story.s.sit || 0) > 0; }
  get canTurn() { const g = this.game; return this.here && !this.door && g.story.stage.id === 'eggs' && !g.bird.carrying && !g.mate.kiss; }
  once(k, text, color = '#ffe0b0') { if (this.told.has(k)) return; this.told.add(k); this.game.toast(text, color); }

  // drag to look: round the chamber, or from the doorway over the river
  look(x, y, zoom) {
    const dx = x / window.innerWidth, dy = y / window.innerHeight; this.far = clamp(this.far + zoom, 0.55, 1.35); if (!x && !y && !zoom) return; this.game.quiet = 0; this.free = 0;
    if (this.door) { this.yaw = clamp(this.yaw - dx * 4, -1.75, 1.75); this.tilt = clamp(this.tilt - dy * 2.4, -1.15, 0.8); } else { this.a -= dx * Math.PI * 2; this.p = clamp(this.p + dy * 2, -0.12, 0.85); }
  }

  // ---------------------------------------------------------------- what the keys and buttons do
  toDoor() { const g = this.game, p = g.bird.perched; if (!this.here) return; p.door = !p.door; this.turn = null; this.yaw = this.tilt = 0; g.quiet = 0; g.fx.step(); if (p.door) this.once('door', 'The doorway: keep watch here. Nobody warms the eggs meanwhile', '#cfe6ea'); }
  turnEggs(own = true) {
    if (!this.canTurn || this.turn) return false; if (this.brood < 0.6) { this.want = own; return own; } this.want = false; const left = this.game.story.left; if (left < 1) return false;
    this.turn = { i: Math.floor(Math.random() * left), t: 0, tugs: 0, side: rand(-1, 1), runs: Math.random() < 0.28 ? 1 : 0, own }; this.next = rand(15, 26); return true;
  }
  callIn() {
    const g = this.game, s = g.story.s; if (!this.here) return; g.quiet = 0; g.fx.whistle(1);
    if (g.story.stage.id === 'gift') return g.toast('Nobody answers yet. Win her first, with fine fish', '#cfe6ea'); if (g.mate.cross > 0) { g.fx.alarm(); return g.toast('She is still cross about that fish. She turns her back', '#ffd27a'); }
    if (this.mateIn) return g.toast('She is here already', '#cfe6ea'); if (s.tired > 0) return g.toast(`She is out stretching her wings. Call again in ${Math.ceil(s.tired)} s`, '#cfe6ea');
    g.story.act('callin');
  }

  // ---------------------------------------------------------------- every frame, before the camera
  step(dt) {
    const g = this.game, b = g.bird, w = g.world, c = w.chamber, n = w.nest, st = g.story.stage.id, play = g.state === 'play'; this.free += dt; if (g.state === 'title') return;
    document.body.classList.toggle('nested', this.here && play); this.mateK = approach(this.mateK, this.mateIn ? 1 : 0, 1.5, dt);
    if (!this.here) { this.turn = this.gag = null; this.want = false; this.brood = 0; this.a = 0; this.p = 0.17; this.far = 1; this.push = 0; this.eggs(); this.others(c, false, dt); return; }
    const I = g.input; if (play) { if (I.once('sit')) this.toDoor(); if (I.once('eat') && !b.carrying && !this.turnEggs() && st !== 'eggs') g.toast(st === 'chicks' || st === 'flood' ? 'No eggs to turn now. The young want fish!' : 'No eggs yet', '#cfe6ea'); if (I.once('letgo') && !b.carrying) this.callIn(); }
    if (this.door) { this.doorway(dt, b, n); this.eggs(); this.others(c, false, dt); return; }
    b.pos.set(n.x - 0.55, n.y - 0.08, n.z); if (b.perched.at) b.perched.at.copy(b.pos);
    const sits = this.canTurn && (b.satFor || 0) > 0.8 && g.feedT > 2.2; this.brood = approach(this.brood, sits ? 1 : 0, 2.2, dt);
    if (play) { if (sits && !this.turn && this.want && this.brood >= 0.6) this.turnEggs(); else if (sits && !this.turn && (this.next -= dt) <= 0) this.turnEggs(false); if (!this.turn && !this.gag && (this.prank -= dt) <= 0) this.trouble(st); }
    if (g.inside > 0.5) this.pose(dt, b, c, st); this.eggs(); this.others(c, true, dt);
  }

  // The bird itself. k: how far it has settled on the eggs. Turning them: it rises, an egg rolls out, it reaches over
  // with the bill, draws it back under the breast in three tugs, and shuffles down again.
  pose(dt, b, c, st) {
    const g = this.game, t = g.feedT, k = smoothstep(0, 1, this.brood), wall = g.wall, reach = t < 2.2 ? Math.sin(clamp((t - 0.6) / 1.2, 0, 1) * Math.PI) : 0; let up = 0, bow = 0, back = 0, roll = 0, hop = 0; const T = this.turn;
    if (T) {
      T.t += dt; const q = T.t; up = smoothstep(0, 0.5, q) * (1 - smoothstep(2.4, 3.0, q)); bow = smoothstep(0.55, 1.0, q) * (1 - smoothstep(2.25, 2.6, q)); const pull = clamp((q - 1.05) / 1.2, 0, 1), n = Math.min(Math.floor(pull * 3), 2), f = pull * 3 - n, drawn = (n + smoothstep(0.1, 0.75, f)) / 3;
      T.out = smoothstep(0.15, 0.7, q) * (1 - drawn); back = Math.sin(clamp(f, 0, 1) * Math.PI) * (pull > 0 && pull < 1 ? 1 : 0); roll = q > 2.4 ? Math.sin((q - 2.4) * 17) * 0.13 * (1 - smoothstep(2.9, TURN, q)) : 0;
      if (pull > 0 && n + 1 > T.tugs) { T.tugs = n + 1; g.fx.step(); } if (T.runs && drawn > 0.62) { T.runs = 0; T.t = 0.42; T.tugs = 0; g.fx.chirp(0); this.once('runs', 'The egg rolls away again. Come back here, you!'); } // some eggs have ideas of their own
      if (T.t > TURN) { this.turn = null; g.story.act('tuck', { own: T.own }); }
    }
    const G = this.gag; if (G) { G.t += dt; const q = G.t; if (G.kind === 'sneeze') { bow = -0.5 * smoothstep(0, 0.7, q) * (1 - smoothstep(0.75, 0.85, q)) + 0.8 * smoothstep(0.75, 0.85, q) * (1 - smoothstep(0.95, 1.4, q)); if (q > 0.8 && !G.done) { G.done = true; g.fx.cough(0.35); const m = V(-0.24, 0.0, 0).applyEuler(new THREE.Euler(0, 0, 0)).add(b.group.position); g.particles.mud(m.x, m.y, m.z, 7); } } else if (G.kind === 'nibble') { hop = Math.abs(Math.sin(clamp(q / 0.7, 0, 1) * Math.PI * 2)) * 0.05; } if (q > G.for) this.gag = null; }
    this.push = approach(this.push, G && G.kind === 'shove' && G.t > 0.4 && G.t < 2.2 ? 1 : 0, 9, dt); if (G && G.kind === 'shove') roll += Math.sin(G.t * 13) * 0.1 * this.push;
    b.nestSit = lerp(0.5, 0.06, k * (1 - up * 0.6)); b.look.feet.visible = k * (1 - up) < 0.6;
    b.group.position.set(c.x + lerp(0.36 - reach * 0.12, -0.235, k) + back * 0.022 + up * 0.03, c.y + lerp(-0.27, -0.318, k) + up * 0.062 + hop + Math.sin(wall * 1.9) * 0.0025, c.z + lerp(-0.06, 0.0, k) + this.push * 0.07);
    b.group.rotation.set(lerp(-0.22 + reach * 0.34, -0.04, k) + bow * 0.52 + Math.sin(wall * 1.7) * 0.02, -Math.PI / 2 + lerp(0.18, 0.1, k) + this.push * 0.12, roll, 'YXZ');
  }
  // the eggs lie close together; the one that is being turned rolls out toward the bill and back
  eggs() {
    const T = this.turn; this.game.world.eggMeshes.forEach((e, i) => { const s = e.userData.spot, out = T && T.i === i ? T.out || 0 : 0, d = out * 0.225; e.position.set(s.x - d, s.y, s.z * (1 - out * 0.7) + (T ? T.side * 0.03 * out : 0)); e.rotation.set(0, e.userData.turn, 0); if (d) e.rotateOnWorldAxis(V(0, 0, 1), d / 0.04); });
  }

  // ---------------------------------------------------------------- the others in the nest
  others(c, show, dt) {
    const g = this.game, m = g.mate, at = g.story.stage.id === 'eggs' ? BESIDE : ROOMY; let i = 0; show = show && g.inside > 0.5;
    if ((this.mateIn || this.mateK > 0.02) && !m.kiss) {
      const [x, y, z, yaw] = this.here && !this.door ? at[i++] : [-0.235, -0.318, 0, -1.47], k = smoothstep(0, 1, this.mateK), walk = Math.sin(k * Math.PI), G = this.gag, shove = G && G.kind === 'shove' ? smoothstep(0.2, 0.6, G.t) * (1 - smoothstep(1.9, 2.5, G.t)) : 0, nuzzle = G && G.kind === 'nuzzle' ? smoothstep(0, 0.4, G.t) * (1 - smoothstep(1.8, 2.3, G.t)) : 0;
      m.group.visible = true; m.nestSit = this.here && !this.door ? 0.3 : 0.06; m.group.position.set(c.x + lerp(0.95, x, k), c.y + y + Math.abs(Math.sin(k * 14)) * 0.02 * walk, c.z + lerp(0, z, k) + shove * 0.055); m.group.rotation.set(-0.05 + nuzzle * (0.1 + Math.sin(g.wall * 11) * 0.08) + Math.sin(g.wall * 1.6 + 1) * 0.02, yaw + nuzzle * 0.75, shove * Math.sin(g.wall * 13) * 0.09, 'YXZ');
      m.pos.copy(m.group.position);
    }
    for (const f of g.friends.values()) if (f.perched && f.perched.kind === 'nest' && !f.perched.door) { f.group.visible = show && i < at.length; if (!f.group.visible) continue; const [x, y, z, yaw] = at[i++]; f.nestSit = 0.3; f.animate(dt, false, 0); f.group.position.set(c.x + x, c.y + y, c.z + z); f.group.rotation.set(-0.05 + Math.sin(g.wall * 1.5 + i) * 0.02, yaw, 0, 'YXZ'); }
  }

  // Small troubles: a sneeze from the dust, a mate who wants the warm side, a young one that takes your tail for a fish.
  trouble(st) {
    this.prank = rand(19, 38); const g = this.game, can = ['sneeze']; if (this.mateIn && this.mateK > 0.95) can.push('nuzzle', 'nuzzle'); if (this.mateIn && this.mateK > 0.95 && this.brood > 0.9) can.push('shove', 'shove'); if (st === 'chicks' && !g.bird.carrying && g.story.left) can.push('nibble', 'nibble');
    const kind = can[Math.floor(Math.random() * can.length)]; this.gag = { kind, t: 0, for: { sneeze: 1.5, nuzzle: 2.4, shove: 2.6, nibble: 0.8 }[kind] };
    if (kind === 'sneeze') this.once(kind, 'Dust! A nest in a mud wall is not for delicate noses', '#cfe6ea'); else if (kind === 'shove') { g.fx.chirp(0); this.once(kind, 'She wants the warm side. Move over!'); } else if (kind === 'nuzzle') { const p = g.mate.group.position; g.particles.hearts(p.x - 0.08, p.y + 0.14, p.z + 0.06, 1); this.once(kind, 'She puts your feathers in order', '#ff9ec4'); } else { g.fx.chirps(); this.once(kind, 'That is your tail, little one, not a fish!'); }
  }

  // ---------------------------------------------------------------- the two views
  // Round the nest, always inside the earth walls.
  camera(cam) {
    const c = this.game.world.chamber, wide = clamp(cam.aspect, 0.5, 1.7), k = this.game.story.stage.id === 'eggs' ? 1 : 0.35, tall = 1 - smoothstep(0.6, 1, wide), T = V(lerp(c.x + lerp(0.05, -0.2, k) - tall * 0.09, c.x + 0.14, tall * (1 - smoothstep(0, 1, this.brood))), c.y - 0.25, c.z - 0.02), a = this.a + Math.sin(this.game.wall * 0.3) * 0.03, cp = Math.cos(this.p), d0 = V(Math.sin(a) * cp, Math.sin(this.p), Math.cos(a) * cp);
    let d = 0.86 * this.far; const p = V(0, 0, 0), ok = () => { p.copy(T).addScaledVector(d0, d); const x = (p.x - c.x) / 0.95, y = (p.y - c.y) / 0.72, z = (p.z - c.z) / 1.1; return x * x + y * y + z * z < 0.80 && p.y > c.y - 0.34; }; while (d > 0.2 && !ok()) d -= 0.02; ok();
    cam.position.copy(p); cam.up.set(0, 1, 0); cam.lookAt(T.x, T.y + 0.07 - tall * 0.15, T.z); cam.fov = lerp(82, 54, (wide - 0.5) / 1.2) + tall * 10; // a tall screen sees little to the sides: aim at the bird until it sits on the eggs
    cam.updateProjectionMatrix(); this.game.camYaw = this.game.bird.yaw; this.game.camPitch = 0;
  }
  // In the mouth of the nest, looking out: over its shoulder, and closer the further you turn, since the tunnel is narrow.
  doorway(dt, b, n) {
    b.pos.set(n.x + 0.02, n.y - n.r + 0.115, n.z); if (b.perched.at) b.perched.at.copy(b.pos); b.nestSit = 0.8; b.yaw = Math.PI / 2 + clamp(this.yaw, -0.9, 0.9); b.group.position.copy(b.pos); b.group.rotation.set(0.02, b.yaw, 0, 'YXZ'); b.look.feet.visible = true;
  }
  doorCamera(cam) {
    const n = this.game.world.nest, h = V(n.x + 0.1, n.y - 0.09, n.z), a = Math.PI / 2 + this.yaw, f = Math.cos(this.tilt), dir = V(Math.sin(a) * f, Math.sin(this.tilt), Math.cos(a) * f); let d = 0.72 * Math.min(this.far, 1); const p = V(0, 0, 0);
    const ok = () => { p.copy(h).addScaledVector(dir, -d); p.y += 0.17 * smoothstep(0, 0.5, d); return p.x > W.wallX + 0.35 || Math.hypot(p.y - n.y, p.z - n.z) < n.r * 0.8; }; while (d > 0.02 && !ok()) d -= 0.02; ok();
    this.game.bird.group.visible = d > 0.36; cam.position.copy(p); cam.up.set(0, 1, 0); cam.lookAt(p.x + dir.x, p.y + dir.y - 0.05, p.z + dir.z); cam.fov = cam.aspect < 1 ? 82 : 64; cam.updateProjectionMatrix(); this.game.camYaw = a; this.game.camPitch = this.tilt; this.game.splitCam = false;
  }
}
