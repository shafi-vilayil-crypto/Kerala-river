// The two places where fish are plenty, for a moment.
//
// The fish farm (z in places.js): a pond full of thilapia, a board that forbids fishing, and an owner who sits
// beside it with a slingshot. Now and then he throws feed and goes in to eat. Then the fish crowd at the top and
// nobody is there: chakara. Only a bird that sits by the house door sees him getting up again.
//
// The run (ooththakayattam): with the first rains of a season fish leave the river and climb the stream to lay
// eggs in the paddy. Somebody has closed the stream with a bamboo trap. A team can bite it open.
import * as THREE from 'three';
import { TAU, clamp, lerp, approach, rand, turnTo, smoothstep, mulberry32 } from './util.js';
import { U } from './materials.js';
import { terrainH } from './world.js';
import { Rail } from './perches.js';
import { Fish } from './creatures.js';
import { CONFIG } from './config.js';
import { Person, plain, ball, stick, lathe, HAIR } from './person.js';
import { FARM, STREAM, POND, RUN, bend, spot, inPond, inStream } from './dug.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h), F = CONFIG.farm, R = CONFIG.run;
const mix = (n) => { let t = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); t = Math.imul(t ^ (t >>> 12), 0x297a2d39); return (t ^ (t >>> 15)) >>> 0; };

// Where the owner is, from the clock alone, so a whole team sees the same. at: 0 on his stool, 1 inside the door.
// out: seconds until he comes out again, while he is inside. Some days he is not hungry.
export function plan(now) {
  const s = now / 1000, n = Math.floor(s / F.cycle), h = mix(n), t = s - n * F.cycle, goes = F.sits + h % 55, stays = F.short + (h >>> 7) % (F.long - F.short), back = goes + F.walk + stays, day = { n, at: 0, going: 0, out: 0, feed: false };
  if (h % F.skips === 0 || t < goes - 5) return day; if (t < goes) return { ...day, feed: true };
  if (t < goes + F.walk) return { ...day, at: (t - goes) / F.walk, going: 1 }; if (t < back) return { ...day, at: 1, out: back - t };
  return t < back + F.walk ? { ...day, at: 1 - (t - back) / F.walk, going: -1 } : day;
}

// The one short wave in a shower when the fish push against the trap: seconds left of it, or 0. Nobody can know when it
// comes. It follows from the season's own secret number and its clock, so all friends see the same. Showers: see weather() in story.js.
const SHOWERS = { eggs: [32, 139.6], chicks: [44, 1e9] };
export function wave(n, stage, t) {
  const W = SHOWERS[stage], k = W ? Math.floor((t - W[0]) / W[1]) : -1; if (k < 0) return 0; const h = mix(n * 131 + stage.length * 17 + k * 7 + 3); if (h % R.none === 0) return 0;
  const from = W[0] + k * W[1] + 3 + (h >>> 4) % R.late, till = from + R.short + (h >>> 11) % (R.long - R.short + 1); return t >= from && t < till ? till - t : 0;
}

class Owner extends Person {
  constructor(world) {
    super(); this.way = world.farm.way; this.sea = Math.atan2(-world.farm.side, 0); this.g = new THREE.Group(); world.scene.add(this.g); this.body(this.g, V(0, 0.30, 0), [0x7d543a, 0xd9d3c2, 0xcfc9b8, HAIR, 0xb5542e, 0x552820]); this.cum = [0]; for (let i = 1; i < this.way.length; i++) this.cum.push(this.cum[i - 1] + this.way[i].distanceTo(this.way[i - 1])); this.phase = 0; this.up = 0;
    // on his feet: a mundu folded up to the knee, and two legs that walk under it
    this.walk = new THREE.Group(); this.low.add(this.walk); const g = new THREE.LatheGeometry([[0.128, 0.13], [0.150, 0.02], [0.158, -0.12], [0.166, -0.27], [0.176, -0.43], [0.168, -0.43], [0.150, -0.25], [0.13, 0.0]].map(([r, y]) => new THREE.Vector2(r, y)), 48), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i), f = 1 + (Math.sin(a * 9 + y * 6) * 0.035 + Math.sin(a * 4 + 1) * 0.03) * smoothstep(0.1, -0.4, y); p.setXYZ(i, p.getX(i) * f, y, p.getZ(i) * f * 0.80); } g.computeVertexNormals();
    this.cloth = plain([{ geo: g, color: C(0xd9d3c2) }, { geo: new THREE.TorusGeometry(0.142, 0.016, 7, 40).rotateX(Math.PI / 2).scale(1, 1, 0.8).translate(0, 0.07, 0), color: C(0xc9c2ae) }], { side: THREE.DoubleSide, roughness: 0.85, detail: 0.16, scale: 60, bump: 0.0004 }); this.cloth0 = this.cloth.geometry.attributes.position.array.slice(); this.walk.add(this.cloth); const S = 0x7d543a;
    this.feet = [-1, 1].map((s) => { const l = new THREE.Group(); l.position.set(s * 0.075, 0, 0); l.add(plain([stick(V(0, -0.02, 0), V(0, -0.42, 0.012), 0.066, 0.050, S, 14), ball(0.052, 0, -0.42, 0.012, 0.95, 1.1, 1, S), stick(V(0, -0.42, 0.012), V(0, -0.60, 0), 0.050, 0.046, S, 14), ball(0.050, 0, -0.53, -0.014, 0.9, 1.7, 0.95, S), stick(V(0, -0.58, 0), V(0, -0.79, 0), 0.044, 0.028, S, 14), ball(0.036, 0, -0.805, -0.02, 0.9, 0.9, 1.15, S), ball(0.044, s * 0.006, -0.815, 0.075, 0.9, 0.5, 2.0, S), stick(V(0, -0.842, -0.05), V(0, -0.842, 0.16), 0.036, 0.036, 0x27303a, 10)], { roughness: 0.7 })); this.walk.add(l); return l; });
  }
  place(k) { // along his path from the stool to the door
    const L = this.cum[this.cum.length - 1], d = clamp(k, 0, 1) * L; let i = 0; while (i < this.way.length - 2 && this.cum[i + 1] < d) i++; const u = (d - this.cum[i]) / (this.cum[i + 1] - this.cum[i] || 1); this.g.position.lerpVectors(this.way[i], this.way[i + 1], u); return Math.atan2(this.way[i + 1].x - this.way[i].x, this.way[i + 1].z - this.way[i].z);
  }
  update(dt, game, P, farm) {
    const cam = game.camera.position, g = this.g, lv = U.uLevel.value, stirs = P.at === 1 && P.out < F.stirs * 0.6, walking = P.going !== 0 && P.at > 0 && P.at < 1; this.t = (this.t || 0) + dt; this.angry = Math.max(0, this.angry - dt); this.cool -= dt;
    g.visible = Math.abs(cam.z - g.position.z) < 170 && !farm.flooded && (P.at < 1 || stirs); if (farm.flooded || (P.at === 1 && !stirs)) { this.sus = this.draw = 0; this.target = null; this.place(1); return; }
    const way = this.place(P.at), sits = P.at === 0; this.up = approach(this.up, sits ? 0 : 1, 5, dt); const stand = this.up > 0.35; this.legs.visible = !stand; this.walk.visible = stand; this.far = cam.distanceToSquared(g.position) > 3600;
    const want = sits ? this.sea : P.at === 1 ? this.sea : P.going < 0 ? way + Math.PI : way, face = this.target ? this.ry : want; this.ry += turnTo(this.ry, face) * (1 - Math.exp(-7 * dt)); g.rotation.y = this.ry; if (walking) this.phase += dt * 6.4;
    const swing = walking ? Math.sin(this.phase) : 0; this.low.position.y = lerp(0.30, 0.86, this.up) + (walking ? Math.abs(Math.cos(this.phase)) * 0.022 : 0); this.feet[0].rotation.x = swing * 0.40; this.feet[1].rotation.x = -swing * 0.40; if (stand && !this.far && Math.abs(swing - (this.was || 0)) > 0.02) { this.was = swing; const p = this.cloth.geometry.attributes.position, q = this.cloth0; for (let i = 0; i < q.length / 3; i++) { const x = q[i * 3], y = q[i * 3 + 1], z = q[i * 3 + 2], k = smoothstep(0, -0.43, y); p.array[i * 3 + 2] = z * (1 + Math.abs(swing) * k * 0.95) + clamp(x / 0.15, -1, 1) * swing * k * 0.05; } p.needsUpdate = true; }
    g.updateMatrixWorld(); this.eye.set(0, this.low.position.y + 0.72, 0).applyMatrix4(g.matrixWorld);
    // He shoots at any kingfisher he sees at his pond: at once when it flies or dives there, after a longer look when it only sits.
    // Behind his back, by the house door, a bird that sits still is safe. That is the lookout's place.
    let who = null, near = this.angry > 0 ? F.far : F.sees; for (const b of game.flock) { if (b.netted || farm.atDoor(b)) continue; const over = b.pos.y < 9 && Math.hypot(b.pos.x - farm.mid.x, b.pos.z - farm.mid.z) < F.ground, loot = b.carrying && b.carrying.kind === 'thilapia' && b.pos.distanceTo(this.eye) < F.sees; if (!over && !loot) continue; const d = b.pos.distanceTo(this.eye); if (d < near) { near = d; who = b; } }
    if (who) { this.sus = Math.min(1, this.sus + dt * (this.angry > 0 ? 3 : who.perched ? 0.4 : 1.25)); this.angry = Math.max(this.angry, this.sus >= 1 ? 4 : 0); } else this.sus = Math.max(0, this.sus - dt * 0.6);
    if (who && this.sus > 0.3 && this.t > this.said) { this.said = this.t + 7; game.fx.shout(clamp(1.3 - game.bird.pos.distanceTo(this.eye) / 60, 0, 1)); if (who === game.bird) game.caughtFishing(); }
    const ready = this.ready(dt, who, game), arm = walking ? swing * 0.24 : 0, throws = P.feed ? Math.max(0, Math.sin(this.t * 3.4)) : 0; const rest = sits ? [V(-0.12, 0.13, 0.34), V(0.13, 0.13 + throws * 0.4, 0.36 + throws * 0.12)] : [V(-0.20, -0.12, 0.02 - arm), V(0.20, -0.12, 0.02 + arm)];
    this.pose(dt, who, ready, sits ? Math.sin(this.t * 0.23) * 0.9 : 0, sits ? 0.24 : 0.05, rest);
    if (throws > 0.95 && Math.random() < dt * 30 && Math.abs(cam.z - g.position.z) < 70) { const q = farm.feedAt; game.particles.spray(q.x + rand(-1.5, 1.5), lv + 0.02, q.z + rand(-1.5, 1.5), 0.5, 3, 0.5); }
  }
}

// A fish that keeps to the pond. It is one of the river's fish to everything else in the game.
const HOME = { tame: true };
class Farmed extends Fish {
  constructor(farm) { const a = rand(TAU), r = Math.sqrt(Math.random()); super('thilapia', farm.mid.x + Math.cos(a) * r * 5, -1.4, farm.mid.z + Math.sin(a) * r * 6, HOME); this.tame = true; this.farm = farm; this.a = a; this.k = r; this.w = rand(0.10, 0.22) * (Math.random() < 0.5 ? -1 : 1); this.low = rand(-0.2, 0.15); }
  update(dt) {
    const f = this.farm, c = f.crowd, lv = U.uLevel.value, p = this.pos, v = this.vel; this.t += dt; this.absent = f.flooded; this.a += this.w * dt * (1 + c * 5); const rx = lerp(5.4, 2.4, c) * this.k, rz = lerp(6.8, 2.6, c) * this.k, x = lerp(f.mid.x, f.feedAt.x, c) + Math.cos(this.a) * rx, z = lerp(f.mid.z, f.feedAt.z, c) + Math.sin(this.a) * rz, y = lerp(-1.5 + this.low, lv - 0.13 + this.low * 0.35 + Math.sin(this.t * 1.7) * 0.05, c);
    const top = lerp(0.8, 2.0, c), k = 1 - Math.exp(-3 * dt); v.x += (clamp((x - p.x) * 1.4, -top, top) - v.x) * k; v.z += (clamp((z - p.z) * 1.4, -top, top) - v.z) * k; v.y += (clamp((y - p.y) * 1.2, -0.7, 0.7) - v.y) * k; p.addScaledVector(v, dt); p.y = clamp(p.y, terrainH(p.x, p.z) + 0.12, lv - 0.03);
  }
}
// One of the fish on the run: from the river, up the stream, over the fall and into the paddy.
class Runner extends Fish {
  constructor(farm, kind) { super(kind, 0, -2, 0, HOME); this.tame = true; this.farm = farm; this.side = rand(-0.8, 0.8); this.go = rand(1.7, 2.8); this.wait = rand(0, 7); this.d = -14; this.absent = true; this.hop = 0; }
  update(dt) {
    const f = this.farm, p = this.pos, lv = U.uLevel.value; this.t += dt;
    if (this.absent) { if (f.flow < 0.3 || (this.wait -= dt) > 0) return; this.absent = false; this.d = rand(-16, -10); this.bound = false; const q = spot(STREAM, this.d, bend(this.d) + this.side * 3); p.set(q.x, lv - rand(0.4, 1), q.z); }
    const shut = f.shut && this.d < RUN.trap, stop = (f.push ? RUN.trap - 0.5 : Math.min(RUN.trap - 4, -5)) - Math.abs(this.side) * 2.6 - (this.id % 7) * 0.35; // they hang back until the wave comes
     let go = this.go * (1 + 0.35 * Math.sin(this.t * 2 + this.id)); if (shut && this.d > stop) go = Math.sin(this.t * 1.6 + this.id) * 0.5 - (this.d - stop) * 0.8; this.d += go * dt;
    const d = this.d, wide = d < 0 ? lerp(1, 2.6, clamp(-d / 12, 0, 1)) : d > RUN.end - 3 ? 1.1 : 1.05, q = spot(STREAM, d, bend(d) + (this.side + Math.sin(this.t * 1.3 + this.id) * 0.18) * wide * (d > RUN.end + 0.4 ? 0.4 : 1)), bed = terrainH(q.x, q.z), old = p.clone(); let y;
    if (d > RUN.end + 0.6) { const u = ((d - RUN.end - 0.6) / 1.25) % 1; y = Math.max(bed + 0.06, lv - 0.1) + Math.sin(u * Math.PI) * 0.62; if (!this.air && Math.random() < 0.5) f.wet(q); this.air = true; } // up the fall in leaps
    else { this.air = false; y = clamp(lv - 0.16 - (this.id % 5) * 0.09, bed + 0.1, lv - 0.05); if (this.hop > 0 || (Math.random() < dt * (shut ? 0.16 : 0.05) && d > -5)) { this.hop = this.hop > 0 ? this.hop - dt : 0.5; if (this.hop > 0) y = lv + Math.sin(this.hop / 0.5 * Math.PI) * 0.45; else f.wet(q); } }
    p.set(approach(p.x, q.x, 9, dt), approach(p.y, y, 14, dt), approach(p.z, q.z, 9, dt)); this.vel.subVectors(p, old).multiplyScalar(1 / Math.max(dt, 1e-3)); if (this.vel.lengthSq() < 0.05) this.vel.set(STREAM.side * 0.3, 0, 0);
    if (d > RUN.top + 1.5) { this.absent = true; this.wait = rand(0, 5); f.through++; }
  }
}

export class Farm {
  constructor(world, creatures) {
    this.time = 0; this.skew = 0; this.crowd = 0; this.flow = 0; this.gnaws = 0; this.cool = 0; this.open = 0; this.through = 0; this.fish = []; this.near = false; this.here = !!(FARM && world.farm); this.runs = !!(STREAM && world.stream); this.plan = plan(Date.now());
    if (this.here) { Object.assign(this, { mid: world.farm.mid, door: world.farm.door, board: world.farmBoard, pipe: world.farmPipe }); this.feedAt = V(this.mid.x + FARM.side * 2.4, 0, this.mid.z + 1.6); this.owner = new Owner(world); this.jet = this.water(world, Array.from({ length: 9 }, (_, i) => { const t = i / 8 * 0.36; return V(this.pipe.x - FARM.side * 1.0 * t, this.pipe.y - 4.9 * t * t, this.pipe.z); }), (i) => 0.05 + i * 0.006, true); }
    if (this.runs) {
      this.fall = this.water(world, Array.from({ length: 30 }, (_, i) => { const d = RUN.end + 1.0 + i / 29 * (RUN.top + 2.2 - RUN.end - 1.0), q = spot(STREAM, d, bend(d)), y = terrainH(q.x, q.z); return V(q.x, Math.max(y + 0.07 + Math.sin(i * 1.7) * 0.03, -0.05), q.z); }).reverse(), (i) => 0.52 + Math.sin(i * 0.9) * 0.10, false); { const d = RUN.end + 1.2, q = spot(STREAM, d, bend(d)); this.foot = V(q.x, 0, q.z); }
      // the trap: a fence of split bamboo from bank to bank, a cone of canes behind it, and the cord that holds it
      const q = spot(STREAM, RUN.trap, bend(RUN.trap)), s = STREAM.side, rng = mulberry32(5), bank = [], gate = [], W = 2.3, top = 0.78; this.trap = new THREE.Group(); this.trap.position.set(q.x, 0, q.z); this.trap.visible = false; world.scene.add(this.trap); this.gate = new THREE.Group(); this.gate.position.y = -0.9; this.trap.add(this.gate);
      for (const e of [-1, 1]) bank.push(stick(V(0, -1.4, e * W), V(0.02, 1.15, e * W), 0.05, 0.042, 0x9a8048)); bank.push(stick(V(-0.05, top + 0.12, -W - 0.35), V(-0.05, top + 0.12, W + 0.35), 0.036, 0.032, 0xa88c50)); for (const e of [-1, 0, 1]) for (let i = 0; i < 4; i++) bank.push({ geo: new THREE.TorusGeometry(0.052, 0.011, 5, 12).rotateX(e ? 0 : Math.PI / 2).translate(-0.03, top + 0.06 + i * 0.022, e * W * 0.985), color: C(0xc9b070) }); this.trap.add(plain(bank, { detail: 0.3, scale: 12 }));
      for (let i = 0; i < 46; i++) { const z = (i / 45 - 0.5) * W * 1.96; if (Math.abs(z) < 0.42) continue; gate.push(stick(V(0.02, Math.max(-0.35, terrainH(q.x, q.z + z) + 0.7), z), V(0.02 + rng() * 0.03, 0.9 + top + rng() * 0.12, z + (rng() - 0.5) * 0.05), 0.016, 0.013, [0xb89a58, 0xa1854a, 0x8c7440][i % 3], 5)); } for (const y of [0.55, 1.05, 1.5]) for (const e of [-1, 1]) gate.push(stick(V(-0.02, y, e * 0.42), V(-0.02, y, e * W * 0.97), 0.015, 0.014, 0x7d6638, 5)); const cone = (u) => [0.46 * (1 - u * 0.72), s * u * 1.9]; for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, [r0, x0] = cone(0), [r1, x1] = cone(1); gate.push(stick(V(x0, 0.78 + Math.sin(a) * r0, Math.cos(a) * r0), V(x1, 0.70 + Math.sin(a) * r1, Math.cos(a) * r1), 0.012, 0.009, i % 2 ? 0xb89a58 : 0x94793f, 5)); } for (const u of [0, 0.22, 0.45, 0.7, 1]) { const [r, x] = cone(u); gate.push({ geo: new THREE.TorusGeometry(r, 0.014, 5, 26).rotateY(Math.PI / 2).translate(x, 0.78 - u * 0.08, 0), color: C(0x7d6638) }); }
      this.gate.add(plain(gate, { detail: 0.3, scale: 12 })); world.rails.push(new Rail([V(-0.05, top + 0.155, -W - 0.25), V(-0.05, top + 0.155, W + 0.25)], { frame: this.trap })); this.cord = V(q.x, top + 0.1, q.z);
    }
    this.stock(creatures);
  }
  water(world, path, half, thin) { // a strip of falling water along a path
    const n = path.length, m = 6, p = [], uv = [], id = []; let l = 0; path.forEach((q, j) => { if (j) l += q.distanceTo(path[j - 1]); const a = path[Math.max(0, j - 1)], b = path[Math.min(n - 1, j + 1)], T = V(b.x - a.x, 0, b.z - a.z).normalize(); for (let i = 0; i <= m; i++) { const e = i / m * 2 - 1, w = half(j) * e; p.push(q.x - T.z * w, q.y + (thin ? (1 - e * e) * 0.04 : (1 - e * e) * 0.05 - 0.02), q.z + T.x * w); uv.push(e * half(j) * 0.8 + 0.5, -l * 0.5); if (i < m && j < n - 1) { const o = j * (m + 1) + i; id.push(o, o + m + 1, o + 1, o + 1, o + m + 1, o + m + 2); } } });
    if (!this.map) { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), rng = mulberry32(7); g.fillStyle = 'rgba(120,128,104,0.42)'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 330; i++) { const x = rng() * 256, y = rng() * 256, h = 20 + rng() * 90, b = rng(); g.strokeStyle = b < 0.6 ? `rgba(236,240,230,${0.15 + rng() * 0.6})` : 'rgba(78,84,58,0.35)'; g.lineWidth = 0.8 + rng() * 3.4; for (const o of [0, -256]) { g.beginPath(); g.moveTo(x, y + o); g.bezierCurveTo(x + rng() * 8, y + o + h * 0.3, x - rng() * 8, y + o + h * 0.6, x, y + o + h); g.stroke(); } } this.map = new THREE.CanvasTexture(c); this.map.wrapS = this.map.wrapT = THREE.RepeatWrapping; this.map.colorSpace = THREE.SRGBColorSpace; this.map.anisotropy = 4; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.map, transparent: true, side: THREE.DoubleSide, depthWrite: false })); mesh.renderOrder = 3; world.scene.add(mesh); return mesh;
  }
  wet(q) { if (this.near && Math.random() < 0.5) { this.game.water.splash(q.x, q.z, 0.09); this.game.particles.spray(q.x, U.uLevel.value + 0.05, q.z, 0.8, 4, 0.6); } }
  // Fill the pond, and have fish ready for the run. Called again whenever the river's fish are made anew.
  stock(creatures) {
    const list = creatures.fish, have = new Set(list), add = (f) => { this.fish.push(f); list.push(f); }; this.fish = this.fish.filter((f) => have.has(f));
    if (this.here) for (let i = this.fish.filter((f) => f instanceof Farmed).length; i < F.fish; i++) add(new Farmed(this)); if (this.runs) for (const [k, n] of [['paral', 46], ['manjakoori', 13], ['varaal', 9]]) for (let i = this.fish.filter((f) => f instanceof Runner && f.kind === k).length; i < n; i++) add(new Runner(this, k));
  }
  soft(p) { return (this.here && inPond(p.x, p.z)) || (this.runs && inStream(p.x, p.z)); } // shallow mud: no harm in it
  atDoor(b) { return this.here && !!b.perched && b.perched.kind !== 'nest' && Math.hypot(b.pos.x - this.door.x, b.pos.z - this.door.z) < F.door; }
  get watcher() { const g = this.game; return g ? g.flock.find((b) => this.atDoor(b)) || null : null; }
  planned(f) { const w = f instanceof Farmed && this.watcher; return !!w && w !== this.game.bird; } // a friend at the door makes it a planned catch
  // ---- the trap
  gnawed(d, mine) { this.gnaws++; const g = this.game; if (Math.abs(g.bird.pos.z - this.cord.z) < 50) { g.fx.clack(); g.particles.spray(this.cord.x, this.cord.y, this.cord.z, 0.8, 4, 0.5); } if (mine) { if (this.gnaws >= R.bites) g.story.act('open'); else g.toast(`Bite the cord! ${this.gnaws} of ${R.bites}`, '#9be7ff'); } }
  opened() { this.gnaws = 0; this.free = this.game.story.s.n; if (this.near) for (let i = 0; i < 5; i++) this.game.particles.spray(this.cord.x, 0.1, this.cord.z + rand(-1.5, 1.5), 1.6, 10); }

  update(dt, game) {
    this.game = game; this.time += dt; const b = game.bird, lv = U.uLevel.value, cam = game.camera.position, play = game.state === 'play', day = 0.22 + 0.78 * U.uDay.value, st = game.story.stage.id, S = game.story.s; if (this.map) this.map.offset.y = (this.time * 1.5) % 1;
    if (this.here) {
      const P = this.plan = plan(Date.now() + this.skew), was = this.flooded; this.flooded = lv > 0.95; if (P.n !== this.cycle) { this.cycle = P.n; if (!this.flooded) this.stock(game.creatures); } const D = Math.abs(cam.z - FARM.z) < 90, d = Math.hypot(b.pos.x - this.mid.x, b.pos.z - this.mid.z);
      this.alone = P.at === 1 && !this.flooded; this.crowd = approach(this.crowd, this.alone || P.feed || P.going > 0 ? 1 : 0, P.feed || P.going > 0 ? 0.5 : 0.8, dt); this.owner.update(dt, game, P, this); this.jet.visible = D && lv < this.pipe.y - 0.1; this.jet.material.color.setScalar(day * 1.05);
      if (D && this.crowd > 0.4 && !this.flooded && Math.random() < dt * 7 * this.crowd) { const a = rand(TAU), r = rand(2.2), x = this.feedAt.x + Math.cos(a) * r, z = this.feedAt.z + Math.sin(a) * r; if (Math.random() < 0.4) game.water.splash(x, z, 0.09); game.particles.spray(x, lv + 0.02, z, 0.8, 2, 0.6); if (d < 40 && Math.random() < 0.25) game.fx.plop(); } if (D && this.jet.visible && Math.random() < dt * 1.2) game.water.splash(this.pipe.x - FARM.side * 0.36, this.pipe.z, 0.10);
      if (play && d < 24 && game.time > 5) { if (!game.lesson('board') && this.alone && this.told !== P.n) { this.told = P.n; if (!game.lesson('chakara')) game.toast('ചാകര! Nobody is at the pond', '#b6f09c'); } } if (play && this.flooded && !was && Math.abs(b.pos.z - FARM.z) < 160) game.lesson('escaped');
      // the lookout: what only a bird by the door can see and hear
      this.watching = play && this.atDoor(b); const stirs = this.alone && P.out < F.stirs; if (stirs && this.stir !== P.n) { this.stir = P.n; if (Math.hypot(b.pos.x - this.door.x, b.pos.z - this.door.z) < F.door + 3) { game.fx.cough(); setTimeout(() => game.fx.cough(), 1500); } if (this.watching) game.toast(game.net.together ? `He is getting up! Warn them: ${game.input.touchSeen ? 'Call, Be careful' : 'press 7'}` : 'He is getting up! He will be at the pond in a moment', '#ff9a8a'); }
    }
    if (this.runs) {
      const first = st === 'eggs' || (st === 'chicks' && S.t < 130), rain = first && game.story.rain > 0.06; this.flow = approach(this.flow, rain ? 1 : 0, rain ? 0.5 : R.fades, dt); const on = this.on = this.flow > 0.3, done = S.ran === S.n || this.free === S.n; this.near = Math.abs(cam.z - STREAM.z) < 70; this.shut = on && !done; const was = this.push; this.push = this.shut ? wave((S.seed || 0) + S.n, st, S.t) : 0; if (play && !was && this.push && b.pos.distanceTo(this.cord) < 90) { game.fx.plop(); game.toast('They are pushing at the trap! Bite it now, they will not wait', '#9be7ff'); } if (was && !this.push && !done) { this.gnaws = 0; if (play && b.pos.distanceTo(this.cord) < 90) game.toast('They have turned back. Maybe with the next rain', '#ffd27a'); } if (!on) { this.gnaws = 0; if (this.free !== S.n) this.free = 0; }
      this.trap.visible = this.near && (this.shut || (done && this.flow > 0.05)); this.open = approach(this.open, this.shut ? 0 : 1, 2.2, dt); this.gate.rotation.z = -STREAM.side * this.open * 1.42; this.gate.position.y = -0.9 - this.open * 0.12;
      this.fall.visible = this.near && this.flow > 0.02; this.fall.material.opacity = Math.min(1, this.flow * 1.3); this.fall.material.color.setScalar(day); if (this.near && this.flow > 0.3 && Math.random() < dt * 16) { game.particles.spray(this.foot.x + rand(-0.3, 0.3), lv + 0.04, this.foot.z + rand(-0.6, 0.6), 0.9, 3, 0.7); if (Math.random() < 0.12) game.water.splash(this.foot.x, this.foot.z, 0.14); }
      if (play && on && this.said !== S.n * 10 + S.stage && game.time > 4) { this.said = S.n * 10 + S.stage; this.stock(game.creatures); if (!game.lesson('run')) game.toast(`ഊത്തകയറ്റം! The fish are climbing the paddy stream${done ? '' : ', and a trap is in their way'}`, '#9be7ff'); game.journal.see('run'); }
      this.cool -= dt; if (this.shut && play && !b.netted && this.cool <= 0 && b.pos.distanceTo(this.cord) < R.reach) { this.cool = R.bite; if (this.push) game.story.act('gnaw'); else if (this.time > (this.looseT || 0)) { this.looseT = this.time + 8; game.toast('The cord hangs loose. It gives way only while the fish push. Be ready!', '#ffd27a'); } }
    }
  }
  // pointers for updateMarkers
  points(b, out) {
    const lv = U.uLevel.value; if (this.here && !this.flooded) {
      const P = this.plan, d = Math.hypot(b.pos.x - this.mid.x, b.pos.z - this.mid.z), red = '#ff9a8a', green = '#b6f09c'; if (this.owner.target === b) out.push({ at: this.owner.eye.clone().setY(this.owner.eye.y + 0.5), kind: 'crab', label: 'Aiming at you!' });
      if (this.watching) out.push({ at: this.door.clone().setY(this.door.y + 2.3), kind: P.at === 1 && P.out < F.stirs ? 'crab' : 'bin', color: P.at === 1 && P.out >= F.stirs ? green : red, label: P.at === 1 ? (P.out < F.stirs ? 'He is getting up!' : 'He is eating. Keep watching the door') : P.going > 0 ? 'He is coming in to eat' : P.going < 0 ? 'He is on his way to the pond' : 'He is still at the pond. Wait' });
      else if (d < 46 && !b.inWater && !b.carrying) { const w = this.watcher; out.push({ at: V(this.feedAt.x, lv + 0.3, this.feedAt.z), kind: 'prawn', color: P.at === 1 ? green : red, label: P.at === 1 ? (w ? `Chakara! ${w.name || 'A friend'} is watching the door` : 'Chakara! But nobody watches the door') : P.going > 0 ? 'He is leaving…' : P.going < 0 ? 'He is coming back!' : P.feed ? 'He is feeding the fish' : 'Fish farm · he will shoot if he sees you' }); }
    }
    if (this.runs && this.on) { const d = b.pos.distanceTo(this.cord); if (this.shut && d < 150) out.push({ at: this.cord.clone().setY(this.cord.y + 0.25), kind: 'prawn', color: '#9be7ff', label: this.push ? (d < 16 ? `Bite! ${this.gnaws} of ${R.bites} · ${Math.ceil(this.push)} s` : `Fish at the trap, now! ${Math.round(d)} m`) : `Fish are gathering${d < 16 ? '. Wait…' : ` ${Math.round(d)} m`}` }); else if (!this.shut && d > 12 && d < 70 && !b.carrying) out.push({ at: this.cord.clone(), kind: 'prawn', color: '#9be7ff', label: `Fish run ${Math.round(d)} m` }); }
  }
}
