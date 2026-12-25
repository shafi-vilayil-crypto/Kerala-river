// Chemmeen, the big river prawns, are luck. Nobody can say where they are: now and then a dive, or a long look at
// the water, shows a few of them on the bed. The finder's whole Realm then sees the place and how far it is, until
// they slip away, sooner or later. They flick away from a slow bird. Also here: the boulders in the deep holes,
// which hurt a fast one (mud only a little).
// Also here: the fish tray on the road bridge, where a team leaves food for a hurt friend.
import * as THREE from 'three';
import { TAU, clamp, mulberry32 } from './util.js';
import { reach, channelCenter } from './river.js';
import { surface, U } from './materials.js';
import { T, M } from './assets.js';
import { terrainH, merge } from './world.js';
import { CONFIG } from './config.js';
import { scatter } from './flora.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h), D = CONFIG.deep;
const BEDS = [145, 403, -76, -143, -327, -457], TRAY = { z: -166 + 3.82, y: 9.2 + 1.12 }; // the tray hangs on the railing of the Areekode–Maithra bridge

export function prawnGeometry() { // head at +z; a bent, jointed body, a tail fan, long blue claws and feelers
  const parts = [], add = (g, c) => { g.deleteAttribute('uv'); parts.push({ geo: g, color: C(c) }); }, rod = (a, b, r0, r1, c) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 5, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); const m = a.clone().add(b).multiplyScalar(0.5); g.translate(m.x, m.y, m.z); add(g, c); };
  add(new THREE.SphereGeometry(0.036, 12, 9).scale(0.85, 0.95, 1.7).translate(0, 0.012, 0.05), 0x6d8088); rod(V(0, 0.035, 0.10), V(0, 0.058, 0.18), 0.006, 0.001, 0x8a6a50);
  for (let i = 0; i < 6; i++) { const u = i / 5, a = u * 1.15; add(new THREE.SphereGeometry(0.031 - u * 0.013, 10, 7).scale(0.9, 1, 0.75).translate(0, 0.014 - (1 - Math.cos(a)) * 0.055, -0.012 - Math.sin(a) * 0.125), i % 2 ? 0x7c929a : 0x93a59a); }
  for (const s of [-1, 0, 1]) { const g = new THREE.CircleGeometry(0.026, 7).scale(0.55, 1.2, 1).rotateX(-1.15).rotateY(s * 0.55).translate(s * 0.017, -0.026, -0.15); add(g, 0xb8683c); }
  for (const s of [-1, 1]) { rod(V(s * 0.02, 0, 0.09), V(s * 0.06, 0.012, 0.16), 0.006, 0.006, 0x2f5fae); rod(V(s * 0.06, 0.012, 0.16), V(s * 0.035, 0.004, 0.27), 0.007, 0.003, 0x3a74cc); rod(V(s * 0.012, 0.03, 0.11), V(s * 0.12, 0.09, 0.30), 0.0022, 0.0006, 0xc77a50); for (let i = 0; i < 4; i++) rod(V(s * 0.018, -0.006, 0.07 - i * 0.022), V(s * 0.055, -0.04, 0.075 - i * 0.03), 0.0035, 0.0015, 0x9a7a5c); }
  return merge(parts);
}

export class Deep {
  constructor(world, held) {
    this.world = world; this.rocks = []; this.spots = new Map(); this.time = 0; this.t = 0; this.quiet = D.rest * 0.4; this.look = 0; const rng = mulberry32(909), o = new THREE.Object3D(), skin = surface({ mode: 'rock', map: T.rocks, normalMap: T.rocks_n, detail: 0.12, scale: 1.4, bump: 0.01, color: 0xcfc8ba }), by = [[], [], []];
    this.beds = BEDS.map((z, i) => {
      const x = channelCenter(z), y = terrainH(x, z); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + rng() * 0.4, d = 2.9 + rng() * 1.3, s = 1.3 + rng() * 1.3, q = by[k % 3], rx = x + Math.cos(a) * d, rz = z + Math.sin(a) * d, g = M[`rock${k % 3}`]; if (!g.boundingBox) g.computeBoundingBox(); o.position.set(rx, terrainH(rx, rz) - s * 0.12, rz); o.rotation.set(0, rng() * TAU, 0); o.scale.setScalar(s / g.size); o.updateMatrix(); q.push({ x: rx, y: o.position.y, z: rz, s: o.scale.x, rot: o.rotation.y }); const b = g.boundingBox.clone().applyMatrix4(o.matrix), c = b.getCenter(V(0, 0, 0)), e = b.getSize(V(0, 0, 0)); this.rocks.push({ p: c, r: V(e.x, e.y, e.z).multiplyScalar(0.44), bed: i }); }
      return { i, x, y, z };
    });
    by.forEach((l, k) => { scatter(world, M[`rock${k}`], skin, l, { far: 90, small: true }); }); // deep under water: only near ones, and none in the mirror
    this.held = held; this.mat = surface({ vertexColors: true, roughness: 0.25, detail: 0.1, scale: 50, bump: 0.0005, envMapIntensity: 1.1 }); this.geo = prawnGeometry(); this.mesh = new THREE.InstancedMesh(this.geo, this.mat, 12); this.mesh.count = 0; this.mesh.frustumCulled = false; world.scene.add(this.mesh);
    this.eyes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.011, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffb45a }), 24); this.eyes.count = 0; this.eyes.frustumCulled = false; world.scene.add(this.eyes); this.o = o; // their eyes glow in the dark
    // the tray: a winnowing basket (muram) tied to the railing
    const x = channelCenter(TRAY.z) + 1.25, cane = C(0xb08a52), parts = [{ geo: new THREE.CylinderGeometry(0.62, 0.56, 0.04, 26), color: cane }, { geo: new THREE.TorusGeometry(0.62, 0.035, 7, 30).rotateX(Math.PI / 2).translate(0, 0.045, 0), color: C(0x8a6638) }]; for (let i = -5; i <= 5; i++) parts.push({ geo: new THREE.BoxGeometry(0.02, 0.012, 1.18 * Math.sqrt(1 - (i / 5.6) ** 2)).translate(i * 0.105, 0.026, 0), color: C(i % 2 ? 0x9a7540 : 0xc49c60) }); for (const p of parts) { if (p.geo.attributes.uv) p.geo.deleteAttribute('uv'); }
    this.tray = new THREE.Mesh(merge(parts), surface({ vertexColors: true, roughness: 0.8, detail: 0.4, scale: 20 })); this.tray.position.set(x, TRAY.y, TRAY.z); this.tray.scale.set(1.35, 1, 0.75); this.tray.castShadow = true; world.scene.add(this.tray); this.trayAt = V(x, TRAY.y + 0.1, TRAY.z); this.onTray = []; this.shown = '';
  }
  atTray(b) { return !!b.perched && b.perched.kind !== 'nest' && Math.hypot(b.pos.x - this.trayAt.x, b.pos.z - this.trayAt.z) < 2.6 && Math.abs(b.pos.y - this.trayAt.y) < 1.6; }

  // How hard the bottom hits back. Rock hurts in proportion to speed; mud only when you come in fast.
  strike(b, game) {
    if (b.pos.y > -1.5) { this.was = null; return; } const now = b.pos.clone(), was = this.was && this.was.distanceTo(now) < 3 ? this.was : now, n = Math.ceil(was.distanceTo(now) / 0.2) || 1; // small steps, or the fastest dive would pass through
    for (let i = 1; i <= n; i++) { b.pos.lerpVectors(was, now, i / n); if (this.touch(b, game)) break; } this.was = b.pos.clone();
  }
  touch(b, game) {
    for (const k of this.rocks) {
      const d = V((b.pos.x - k.p.x) / (k.r.x + 0.12), (b.pos.y - k.p.y) / (k.r.y + 0.12), (b.pos.z - k.p.z) / (k.r.z + 0.12)), l = d.length(); if (l >= 1 || l < 1e-4) continue;
      const n = V(d.x / (k.r.x + 0.12), d.y / (k.r.y + 0.12), d.z / (k.r.z + 0.12)).normalize(), into = -b.vel.dot(n); b.pos.set(k.p.x + d.x / l * (k.r.x + 0.12), k.p.y + d.y / l * (k.r.y + 0.12), k.p.z + d.z / l * (k.r.z + 0.12)); if (into <= 0) return true; b.vel.addScaledVector(n, into * 1.35); if (into > D.rockFrom) game.struck('rock', clamp(0.22 + (into - D.rockFrom) * 0.035, 0, 0.6)); return true;
    }
    return false;
  }
  // Is it here? One roll of the dice for a dive, a smaller one now and then for a bird that watches the water.
  chance(z, game) { return (0.35 + 0.65 * game.litter.clean(z)) * (1 - game.hyacinth.choke(z)); } // hardly ever where the water is bad
  search(dt, game) {
    const b = game.bird; this.quiet -= dt; if (b.inWater && b.pos.y < U.uLevel.value - 0.9) { if (!this.under) { this.under = true; this.roll(D.dive, 2.5, 7, game); } return; } if (!b.inWater) this.under = false;
    const h = b.pos.y - U.uLevel.value; if (!b.inWater && h < 7 && (b.perched ? b.satFor > CONFIG.patience : h < 4) && (this.look += dt) > 10) { this.look = 0; this.roll(D.watch, 5, 15, game); }
  }
  roll(odds, from, to, game) {
    const b = game.bird, yaw = b.perched ? game.camYaw : b.yaw; if (this.quiet > 0 || this.spots.size || b.floating || Math.random() > odds * this.chance(b.pos.z, game)) return;
    for (let i = 0; i < 24; i++) { const a = yaw + (Math.random() - 0.5) * 2.4, d = from + Math.random() * (to - from), x = b.pos.x + Math.sin(a) * d, z = b.pos.z + Math.cos(a) * d, y = terrainH(x, z); if (y > -1.5 || y < -3.4 || this.rocks.some((r) => Math.hypot(r.p.x - x, r.p.z - z) < 2)) continue; return game.spotted({ k: Math.floor(Math.random() * 1e6), x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, stay: Math.round(D.stay[0] + Math.random() * (D.stay[1] - D.stay[0])) }); }
  }
  // word of a find, our own or a friend's
  open(d, by) {
    if (![d.k, d.x, d.z, d.stay].every(Number.isFinite) || d.z < -700 || d.z > reach.top || Math.abs(d.x - channelCenter(d.z)) > 60 || this.spots.size > 3) return false; const rng = mulberry32(d.k), prawns = [];
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + rng(), x = d.x + Math.cos(a) * 0.6, z = d.z + Math.sin(a) * 0.6, p = V(x, terrainH(x, z) + 0.07, z); prawns.push({ home: p, p: p.clone(), yaw: rng() * TAU, gone: false, hide: 0, ph: rng() * TAU }); }
    this.spots.set(d.k, { k: d.k, x: d.x, z: d.z, by, prawns, until: this.time + clamp(d.stay, 10, D.stay[1]) }); return true;
  }
  take(k, i) { const q = this.spots.get(k), p = q && q.prawns[i]; if (p) p.gone = true; if (q && q.prawns.every((o) => o.gone)) this.close(q); }
  close(q) { this.spots.delete(q.k); this.quiet = D.rest * (0.6 + Math.random() * 0.8); }

  update(dt, game) {
    this.time += dt; const b = game.bird, t = this.time, o = this.o, play = game.state === 'play'; if (play && !b.carrying && b.blackout <= 0 && !b.netted) this.search(dt, game);
    if ((this.t -= dt) <= 0) { this.t = 1.6 + Math.random() * 1.8; for (const q of this.spots.values()) if (Math.abs(q.z - b.pos.z) < 90) { game.particles.bubble(q.x + Math.random() - 0.5, U.uLevel.value - 0.5, q.z + Math.random() - 0.5); game.water.splash(q.x, q.z, 0.11); } } // small bubbles over them
    for (const q of [...this.spots.values()]) {
      if (q.until < t) { for (const p of q.prawns) if (!p.gone) game.particles.mud(p.p.x, p.p.y, p.p.z, 3); this.close(q); game.slipped(); continue; }
      if (!b.inWater || !play || b.carrying || b.blackout > 0) continue; const fast = b.entry >= D.entry;
      for (const p of q.prawns) {
        const d = p.p.distanceTo(b.pos); if (p.gone || d > 5 || p.hide > t) continue;
        if (fast && b.tucked && d > 0.5) { const sp = b.speed, to = p.p.clone().sub(b.pos).setLength(sp); if (to.dot(b.vel) > sp * sp * 0.6) { b.vel.lerp(to, 1 - Math.exp(-6 * dt)).setLength(sp); b.yaw = Math.atan2(b.vel.x, b.vel.z); } }
        if (fast && d < 0.75) { p.gone = true; b.vel.multiplyScalar(0.25); game.prawnCaught(q, q.prawns.indexOf(p)); break; }
        if (!fast && d < 1.9) { p.hide = t + 7; const a = Math.atan2(p.p.x - b.pos.x, p.p.z - b.pos.z); p.dart = V(Math.sin(a) * 5, 1.6, Math.cos(a) * 5); game.particles.mud(p.p.x, p.p.y, p.p.z, 5); game.flicked(); }
      }
    }
    let n = 0, e = 0; for (const q of this.spots.values()) if (Math.abs(q.z - b.pos.z) < 60) for (const p of q.prawns) {
      if (p.gone) continue; if (p.dart) { p.p.addScaledVector(p.dart, dt); p.dart.multiplyScalar(Math.exp(-4 * dt)); if (p.dart.length() < 0.3) p.dart = null; } else p.p.lerp(p.home, 1 - Math.exp(-(p.hide > t ? 0 : 1.2) * dt)); const h = terrainH(p.p.x, p.p.z) + 0.07; if (!p.dart || p.p.y < h) p.p.y = Math.max(h, p.p.y - dt);
      o.position.copy(p.p); o.rotation.set(Math.sin(t * 2 + p.ph) * 0.06, p.yaw + Math.sin(t * 0.4 + p.ph) * 0.35, 0); o.scale.setScalar(1.5); o.updateMatrix(); this.mesh.setMatrixAt(n++, o.matrix); const m = o.matrix.clone(); for (const s of [-1, 1]) { o.position.set(s * 0.024, 0.035, 0.10); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); this.eyes.setMatrixAt(e++, m.clone().multiply(o.matrix)); }
    }
    this.mesh.count = n; this.eyes.count = e; this.mesh.instanceMatrix.needsUpdate = this.eyes.instanceMatrix.needsUpdate = true;
    const S = game.story.s.shelf || [], key = S.map((f) => f[0] + (f[1] ? 'w' : '')).join(); if (key !== this.shown) { this.shown = key; for (const m of this.onTray) this.world.scene.remove(m); this.onTray = S.map(([k], i) => { const m = new THREE.Mesh(...this.held(k)); m.position.set(this.trayAt.x + (i - 2) * 0.24, TRAY.y + 0.07, TRAY.z + (i % 2 ? 0.05 : -0.05)); m.rotation.set(0, 0.25 - (i % 3) * 0.22, 1.35); this.world.scene.add(m); return m; }); }
  }
}
