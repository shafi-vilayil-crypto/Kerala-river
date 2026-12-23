// The rat snake, chera: long, quick, a fine climber, no danger to people and a friend to every paddy
// farmer. It also likes eggs. It crosses the grass on top of the bank, comes down the wall, and must be pecked twice:
// out in the grass it bites back; at the wall it hardly can, but it may dart for the nest.
import * as THREE from 'three';
import { TAU, clamp, lerp, approach, rand, smoothstep } from './util.js';
import { surface, U } from './materials.js';
import { CONFIG } from './config.js';
import { terrainH, bankX } from './world.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), W = CONFIG.world, L = 2.4, FAT = 0.037, RINGS = 88, SIDES = 12, GAP = 0.025;
const SHAPE = [[0, 0.16], [0.012, 0.44], [0.035, 0.66], [0.07, 0.84], [0.10, 0.80], [0.14, 0.60], [0.24, 0.66], [0.7, 0.95], [1.2, 1], [1.7, 0.72], [2.1, 0.36], [2.4, 0.03]];
const girth = (s) => { let i = 0; while (i < SHAPE.length - 2 && SHAPE[i + 1][0] < s) i++; const [a, p] = SHAPE[i], [b, q] = SHAPE[i + 1]; return lerp(p, q, smoothstep(a, b, s)); };

function skin() { // u runs round the body with the back in the middle, v from nose to tail
  const c = document.createElement('canvas'), w = c.width = 256, h = c.height = 2048, x = c.getContext('2d'), g = x.createLinearGradient(0, 0, w, 0);
  for (const [t, k] of [[0, '#d9cda0'], [0.17, '#cdbd86'], [0.27, '#8a7440'], [0.5, '#5a4a26'], [0.73, '#8a7440'], [0.83, '#cdbd86'], [1, '#d9cda0']]) g.addColorStop(t, k); x.fillStyle = g; x.fillRect(0, 0, w, h);
  const R = 150, N = 16; for (let r = 0; r < R; r++) for (let i = 0; i <= N; i++) { const px = (i + (r % 2) / 2) / N * w, py = (r + 0.5) / R * h, back = 1 - Math.abs(px / w - 0.5) * 2, band = smoothstep(0.35, 0.8, r / R) * (Math.sin(r * 0.9 + Math.sin(i * 1.7) * 0.9) > 0.25 ? 1 : 0) * smoothstep(0.25, 0.5, back); x.beginPath(); x.moveTo(px, py - 9); x.lineTo(px + 7.5, py); x.lineTo(px, py + 9); x.lineTo(px - 7.5, py); x.closePath(); x.fillStyle = `rgba(18,13,6,${0.10 + 0.72 * band})`; x.fill(); x.strokeStyle = `rgba(24,18,8,${0.25 + back * 0.4})`; x.lineWidth = 1.6; x.stroke(); x.strokeStyle = 'rgba(255,238,190,0.16)'; x.beginPath(); x.moveTo(px, py - 6); x.lineTo(px, py + 5); x.stroke(); }
  for (let k = 0; k < 5; k++) for (const s of [0.27, 0.73]) { x.fillStyle = 'rgba(20,14,6,0.6)'; x.fillRect(s * w - 8, 30 + k * 12, 16, 2.5); } // dark lip seams
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

class Snake {
  constructor(scene, mat, i) {
    this.i = i; this.state = 'gone'; this.trail = []; this.head = V(); this.t = rand(9); this.cool = 0; this.bulge = 0; const n = (RINGS + 1) * (SIDES + 1), g = this.geo = new THREE.BufferGeometry(), uv = [], idx = [];
    for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    for (let r = 0; r <= RINGS; r++) for (let s = 0; s <= SIDES; s++) { uv.push(s / SIDES, 1 - this.along(r) / L); if (r < RINGS && s < SIDES) { const q = r * (SIDES + 1) + s; idx.push(q, q + 1, q + SIDES + 1, q + 1, q + SIDES + 2, q + SIDES + 1); } } g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.visible = false; scene.add(this.mesh);
    this.face = new THREE.Group(); const eye = surface({ color: 0x0a0704, roughness: 0.06, detail: 0, bump: 0, envMapIntensity: 1.8 }), iris = surface({ color: 0xb07a1c, roughness: 0.2, detail: 0, bump: 0 }); for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.0066, 12, 10), iris), e = new THREE.Mesh(new THREE.SphereGeometry(0.0052, 12, 10), eye); o.position.set(s * 0.0215, 0.010, -0.040); e.position.set(s * 0.0238, 0.0105, -0.039); this.face.add(o, e); }
    this.tongue = new THREE.Group(); const red = surface({ color: 0x3a0c10, roughness: 0.4, detail: 0, bump: 0 }); for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0016, 0.034, 5), red), b = new THREE.Mesh(new THREE.CylinderGeometry(0.0004, 0.0011, 0.022, 5), red); a.rotation.x = b.rotation.x = Math.PI / 2; a.position.z = 0.015; b.position.set(s * 0.004, 0, 0.041); b.rotation.z = -s * 0.36; this.tongue.add(a, b); } this.face.add(this.tongue); this.mesh.add(this.face);
  }
  along(r) { return r < 16 ? r * 0.01 : 0.16 + (r - 16) / (RINGS - 16) * (L - 0.16); } // more rings at the head
  get busy() { return this.state === 'come' || this.state === 'steal' || this.state === 'shy'; }

  // route: points to pass, each with the way out of the surface there: 'top' or 'wall' or 'water'
  go(state, route, speed) { this.state = state; this.route = route; this.leg = 0; this.d = 0; this.speed = speed; this.from = this.base ? this.base.clone() : route[0].p.clone(); }
  lay(p, dir) { this.trail = Array.from({ length: Math.ceil(L / GAP) + 4 }, (_, i) => ({ p: p.clone().addScaledVector(dir, i * GAP), up: V(0, 1, 0) })); } // a body already lying behind the head
  put(p, up) { // the head moves; the body will follow the very same path
    this.head.copy(p); const T = this.trail; if (!T.length || T[0].p.distanceTo(p) > GAP) { T.unshift({ p: p.clone(), up: up.clone() }); if (T.length > L / GAP + 30) T.length = Math.ceil(L / GAP + 30); }
  }
  walk(dt) { // true at the end of the route
    const to = this.route[this.leg]; if (!to) return true; const seg = V().subVectors(to.p, this.from), len = seg.length() || 1e-3; const v = this.speed * (to.v || 1); this.d += v * dt * (0.75 + 0.25 * Math.sin(this.t * 1.7)); this.dist = (this.dist || 0) + v * dt;
    const u = Math.min(this.d / len, 1), b = this.base = V().lerpVectors(this.from, to.p, u); seg.normalize(); const up = to.on === 'wall' ? V(1, 0, 0) : V(0, 1, 0), side = V().crossVectors(up, seg).normalize(), calm = to.calm ? 1 - u : 1; this.sway = approach(this.sway || 0, calm, 4, dt);
    const p = b.clone().addScaledVector(side, Math.sin(this.dist * 7.5) * 0.115 * this.sway); if (to.on === 'wall') p.x = bankX(p.y, p.z) + FAT; else if (to.on === 'top') { const g = terrainH(p.x, p.z) + FAT; p.y = lerp(Math.max(p.y, g), g, smoothstep(0.4, 1.4, W.wallX - p.x)); } this.put(p, up);
    if (u >= 1) { this.leg++; this.d = 0; this.from = to.p.clone(); } return this.leg >= this.route.length;
  }
  shape(dt) {
    this.mesh.visible = this.state !== 'gone' && this.trail.length > 4; if (!this.mesh.visible) return; const T = this.trail, P = this.geo.attributes.position.array, N = this.geo.attributes.normal.array, c = V(), q = V(), f = V(), up = V(0, 1, 0), x = V(), o = this.o || (this.o = []); let k = 0, run = 0, a = this.head.clone(), i = 0; const u = V(0, 1, 0);
    for (let r = 0; r <= RINGS; r++) { // walk back along the trail to where each ring lies
      const s = this.along(r); while (i < T.length && run + a.distanceTo(T[i].p) < s) { run += a.distanceTo(T[i].p); a = T[i].p; i++; } if (i < T.length) { const l = a.distanceTo(T[i].p) || 1e-4; c.lerpVectors(a, T[i].p, clamp((s - run) / l, 0, 1)); u.copy(T[i].up); } else c.copy(a); (o[r] || (o[r] = { c: V(), u: V() })).c.copy(c); o[r].u.copy(u);
    }
    for (let r = 0; r <= RINGS; r++) {
      const A = o[Math.max(r - 2, 0)], B = o[Math.min(r + 2, RINGS)]; f.subVectors(A.c, B.c); if (f.lengthSq() < 1e-8) f.set(0, 0, 1); f.normalize(); c.set(0, 0, 0); up.set(0, 0, 0); let n = 0; for (let j = -2; j <= 2; j++) { const e = o[r + j]; if (!e || !o[r - j]) continue; c.add(e.c); up.add(e.u); n++; } c.multiplyScalar(1 / n); up.addScaledVector(f, -up.dot(f)); if (up.lengthSq() < 1e-4) up.set(f.y, -f.x, 0.01); up.normalize(); x.crossVectors(up, f).normalize();
      const s = this.along(r), R = FAT * girth(s) * (1 + this.bulge * Math.exp(-Math.pow((s - 0.55) / 0.09, 2)) * 1.1), wide = s < 0.12 ? 1.22 : 1.04, tall = s < 0.12 ? 0.74 : 0.94; if (r === 0) { this.face.position.copy(c); this.face.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, f)); }
      for (let j = 0; j <= SIDES; j++) { const g = j / SIDES * TAU, sn = -Math.sin(g), cs = -Math.cos(g); q.copy(x).multiplyScalar(sn * wide).addScaledVector(up, cs * tall); P[k] = c.x + q.x * R; P[k + 1] = c.y + q.y * R; P[k + 2] = c.z + q.z * R; q.normalize(); N[k] = q.x; N[k + 1] = q.y; N[k + 2] = q.z; k += 3; }
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true; const lick = this.t % 1.9; this.tongue.visible = lick < 0.55; this.tongue.scale.z = Math.max(0.05, Math.sin(clamp(lick / 0.55, 0, 1) * Math.PI)); this.tongue.rotation.x = Math.sin(this.t * 34) * 0.35;
  }
}

export class Snakes {
  constructor(scene, world) { this.world = world; const m = surface({ map: skin(), roughness: 0.34, detail: 0.06, scale: 30, bump: 0.0004, envMapIntensity: 0.9 }); this.list = [0, 1].map((i) => new Snake(scene, m, i)); }
  get climbers() { return this.list.filter((s) => s.busy); }
  down(s) { const n = this.world.nest; return [{ p: V(W.wallX + 0.2, n.y + 0.55, n.z), on: 'wall' }, { p: V(W.wallX + 0.12, n.y, n.z), on: 'wall', calm: true }]; }
  open(p) { return p.x < W.wallX - CONFIG.fight.near; } // still out in the grass
  path(s) { // from wherever it is to the nest
    const b = s.base; if (b.x > W.wallX - 0.3) return this.down(s); const z = clamp(b.z * 0.7, -6, 6);
    return [{ p: V(W.wallX + 0.02, terrainH(W.wallX - 0.5, z) + 0.12, z), on: 'top', v: s.dart ? 1 : 2.4 }, { p: V(W.wallX + 0.3, 5.7, z * 0.95), on: 'wall' }, ...this.down(s)];
  }
  raid() {
    const s = this.list.find((q) => q.state === 'gone'); if (!s) return 0; const z0 = (Math.random() < 0.5 ? -1 : 1) * rand(4, 11), x0 = W.wallX - rand(14, 17); s.hp = 2; s.dart = false; s.bulge = 0; s.dist = 0; s.sway = 1; s.cool = 0; s.base = V(x0, terrainH(x0, z0) + FAT, z0); s.head.copy(s.base); s.lay(s.base, V(-0.8, -0.35, 0.2)); // out of the grass
    s.go('come', this.path(s), 0.30); return 1;
  }
  leave(s, speed = 0.75) {
    const b = s.base || s.head; if (b.x < W.wallX - 0.3) { const z = b.z * 1.2; return s.go('leave', [{ p: V(b.x - 7, terrainH(b.x - 7, z), z), on: 'top' }, { p: V(b.x - 10, 3.2, z), on: 'under' }], speed * 1.6); } const z = b.z + (b.z >= 0 ? 1 : -1) * 2.2; s.go('leave', [{ p: V(W.wallX + 0.25, Math.min(b.y + 0.5, 5.6), b.z + (z - b.z) * 0.35), on: 'wall' }, { p: V(W.wallX + 0.3, 5.75, z), on: 'wall' }, { p: V(W.wallX - 0.2, 6.55, z), on: 'top' }, { p: V(W.wallX - 2.4, 6.5, z * 1.15), on: 'top' }, { p: V(W.wallX - 5.4, 3.4, z * 1.2), on: 'under' }], 0.75); }
  // A peck: the first makes it draw back, or, close to the nest, sometimes dart for the eggs. The second is enough.
  hit(s, game) {
    if (!s.busy) return ''; s.hp--; game.fx.hiss(); const b = s.base, out = this.open(b);
    if (s.hp > 0 && out) { s.rest = 2.4; const x = b.x - 1.5, z = b.z + (b.z >= 0 ? 0.6 : -0.6); s.go('shy', [{ p: V(x, terrainH(x, z), z), on: 'top' }], 1.3); return 'back'; }
    if (s.hp > 0 && Math.random() < CONFIG.fight.dart) { s.dart = true; if (s.state === 'steal') s.timer = Math.min(s.timer, 2.2); else s.go('come', this.path(s), 0.85); game.darted('snake'); return 'dart'; }
    if (s.hp <= 0 && b.x < W.wallX - 0.1) { this.leave(s, 1); return 'off'; } // on top of the bank it turns and runs
    if (s.hp > 0) { s.rest = 2.4; s.go('shy', [{ p: V(b.x, Math.min(b.y + 1.0, 5.6), b.z + (b.z >= 0 ? 0.5 : -0.5)), on: 'wall' }], 1.3); return 'back'; }
    s.state = 'fall'; s.v = V(rand(1.8, 2.6), 1.6, rand(-0.8, 0.8)); game.particles.mud(s.head.x, s.head.y, s.head.z, 4); return 'off';
  }
  // friends' screens: the host tells where the head is, the body follows by itself. 0 coming, 1 at the eggs, 2 falling, 3 going, 4 swimming, 5 darting for the nest
  tell(r) { return this.list.filter((s) => s.state !== 'gone').map((s) => [100 + s.i, r(s.head.x), r(s.head.y), r(s.head.z), { steal: 1, fall: 2, leave: 3, swim: 4 }[s.state] || (s.dart ? 5 : 0), s.bulge > 0.5 ? 1 : 0]); }
  hear(list, game) {
    const on = new Set(); for (const [k, x, y, z, st, full] of list) { const s = this.list[k - 100]; if (!s) continue; on.add(s.i); const p = V(x, y, z), was = s.state; s.told = p; s.bulge = full ? 1 : 0; if (st === 5 && !s.dart) game.darted('snake'); s.dart = st === 5 || (s.dart && st === 1); s.state = ['come', 'steal', 'fall', 'leave', 'swim'][st] || 'come'; if (was === 'gone') { s.cool = 0; s.head.copy(p); s.lay(p, st === 4 ? V(0, -1, 0) : y > 5.8 ? V(-0.8, -0.35, 0.2) : V(0, 1, 0)); if (st === 0) game.raidNews('snake'); } if (st === 2 && was !== 'fall') game.fx.hiss(); }
    for (const s of this.list) if (!on.has(s.i)) { s.state = 'gone'; s.told = null; }
  }
  alone() { for (const s of this.list) { s.told = null; if (s.state === 'gone') continue; s.base = s.head.clone(); s.hp = 2; s.dist = s.dist || 0; if (s.busy) s.go('come', this.path(s), 0.3); else s.state = 'gone'; } } // this browser became the host
  clear() { for (const s of this.list) s.state = 'gone'; }

  update(dt, birds, game) {
    const me = birds[0], n = this.world.nest, guest = game.net.guest, eggs = game.story.stage.id === 'eggs';
    for (const s of this.list) {
      if (s.state === 'gone') { s.mesh.visible = false; continue; } s.t += dt; s.cool -= dt;
      if (guest) { if (s.told) { const p = s.head.clone(); p.lerp(s.told, 1 - Math.exp(-5 * dt)); s.put(p, s.state === 'swim' || p.y > 5.9 ? V(0, 1, 0) : V(1, 0, 0)); } }
      else if (s.state === 'come') { if (!eggs) this.leave(s); else if (s.walk(dt)) { s.state = 'steal'; s.timer = s.dart ? 2 : 4; } }
      else if (s.state === 'shy') { if (s.walk(dt) && (s.rest -= dt) <= 0) s.go('come', this.path(s), 0.34); }
      else if (s.state === 'steal') { s.timer -= dt; const k = clamp(1 - s.timer / 4, 0, 1); s.put(V(n.x + 0.10 - k * 0.95, n.y - 0.16 * k + Math.sin(s.t * 2) * 0.02, n.z + Math.sin(s.t * 1.6) * 0.05), V(0, 1, 0)); if (s.timer <= 0) { s.bulge = 1; s.base = V(W.wallX + 0.1, n.y, n.z); s.put(s.base, V(1, 0, 0)); this.leave(s); game.story.loseEgg(s); } }
      else if (s.state === 'leave') { if (s.walk(dt)) s.state = 'gone'; }
      else if (s.state === 'swim') { if (s.base) s.base.y = U.uLevel.value + 0.005; if (s.walk(dt)) s.state = 'gone'; }
      if (s.state === 'fall') { // all of it at once, twisting; then it swims off, cross but unharmed
        if (!s.v) s.v = V(2, 1.5, 0); s.v.y -= 11 * dt; s.head.addScaledVector(s.v, dt); s.trail.forEach((q, i) => { q.p.addScaledVector(s.v, dt); q.p.x += Math.sin(s.t * 13 + i * 0.12) * 0.5 * dt; q.p.z += Math.cos(s.t * 11 + i * 0.1) * 0.5 * dt; });
        if (!guest && s.head.y < U.uLevel.value) { const p = s.head.clone().setY(U.uLevel.value + 0.005); game.water.splash(p.x, p.z, 0.7); game.particles.spray(p.x, p.y, p.z, 2.6, 18); game.fx.plop(); s.v = null; s.base = p; s.head.copy(p); s.lay(p, V(0, -1, 0)); s.go('swim', [{ p: V(p.x + 5, p.y, p.z + 3), on: 'water' }, { p: V(p.x + 7, p.y, p.z + 13), on: 'water' }, { p: V(p.x + 8, p.y - 2.5, p.z + 16), on: 'under' }], 1.15); }
      } else s.v = guest ? null : s.v;
      if (s.busy && s.cool <= 0) { // peck it in passing, or from the doorway
        const home = me.perched && me.perched.kind === 'nest'; let d = me.pos.distanceTo(s.head); for (let i = 0; i < s.trail.length * 0.7; i += 5) d = Math.min(d, me.pos.distanceTo(s.trail[i].p));
        if ((d < 0.6 && me.speed > 1.5) || (home && s.head.distanceTo(V(n.x, n.y, n.z)) < 0.75)) { const out = this.open(s.head); s.cool = 1.3; if (out && me.wound >= CONFIG.fight.weak) { game.tooWeak('snake'); s.shape(dt); continue; } game.fought('snake', out, guest ? '' : this.hit(s, game), s.i); if (!home) { me.vel.multiplyScalar(0.5); if (out) me.vel.y = Math.abs(me.vel.y) + 1.5; else me.vel.x = Math.abs(me.vel.x) * 0.4 + 1.5; } }
      }
      s.shape(dt);
    }
  }
}
