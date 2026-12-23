// People who live from the same river. Fishermen sit in their canoes with the day's catch in a basket
// behind them: a bird may steal from it, but he guards it with a slingshot. And gill nets, set in a few
// places that change through the day. A bird that swims into one hangs there until a friend bites it free.
import * as THREE from 'three';
import { TAU, clamp, lerp, approach, rand, turnTo, smoothstep } from './util.js';
import { channelCenter, channelHalf } from './river.js';
import { surface, U } from './materials.js';
import { terrainH, merge } from './world.js';
import { canoe } from './shore.js';
import { Rail } from './perches.js';
import { CONFIG } from './config.js';
import { MAN } from './assets.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h), UP = V(0, 1, 0), F = CONFIG.fishers, N = CONFIG.nets;
const MEN = [[252, 0.30, 0.5, 0xa9a18c, 0x8f5244], [-238, -0.35, 2.7, 0x5f3a3c, 0xd9b24a], [-512, 0.30, 0.2, 0x46585a, 0xe6e0d6]]; // z, how far toward a bank, heading, cloth, towel
const NETS = [[208, 1], [84, -1], [-106, 1], [-262, 1], [-372, -1], [-590, -1]]; // z, bank
const plain = (parts, extra = {}) => { for (const p of parts) if (p.geo.attributes.uv) p.geo.deleteAttribute('uv'); const m = new THREE.Mesh(merge(parts), surface({ vertexColors: true, roughness: 0.75, detail: 0.08, scale: 14, bump: 0.001, ...extra })); m.castShadow = m.receiveShadow = true; return m; };
const ball = (r, x, y, z, sx, sy, sz, c, n = 16) => ({ geo: new THREE.SphereGeometry(r, n, Math.round(n * 0.7)).scale(sx, sy, sz).translate(x, y, z), color: C(c) });
const stick = (a, b, r0, r1, c, n = 8) => { const d = b.clone().sub(a), L = d.length(); return { geo: new THREE.CylinderGeometry(r1, r0, L, n), color: C(c), matrix: new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), V(1, 1, 1)) }; };
const lathe = (pts, c, sz = 1, n = 22) => ({ geo: new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n).scale(1, 1, sz), color: C(c) });
const SKIN = 0x6e4630, HAIR = 0x17120f, SHIRTS = [0xb9b29c, 0x5d7486, 0xa8895e];
export function flesh(part, tone, flip = false) { // one sculpted part, coloured: what a point is made of, times how much light reaches it
  const q = MAN[part], g = new THREE.BufferGeometry(), col = new Float32Array(q.v * 3), c = tone.map(C); for (let i = 0; i < q.v; i++) { const o = i * 7, light = (part === 'head' ? 0.55 : 0.42) + (part === 'head' ? 0.45 : 0.58) * q.w[o + 6] / 255; for (let k = 0; k < 6; k++) { const w = q.w[o + k] / 255 * light; col[i * 3] += c[k].r * w; col[i * 3 + 1] += c[k].g * w; col[i * 3 + 2] += c[k].b * w; } }
  g.setAttribute('position', new THREE.BufferAttribute(q.p.slice(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(q.n.slice(), 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const id = q.i.slice(); if (flip) for (let i = 0; i < id.length; i += 3) [id[i], id[i + 1]] = [id[i + 1], id[i]]; g.setIndex(new THREE.BufferAttribute(id, 1));
  const m = new THREE.Mesh(g, surface({ vertexColors: true, roughness: 0.72, detail: 0.06, scale: 90, bump: 0.00025 })); m.castShadow = m.receiveShadow = true; if (part === 'arm') m.frustumCulled = false; return m;
}

// thoppikuda, the palm-leaf hat: dry leaves stitched over split bamboo, wide enough to shade the shoulders
function hat(seed) {
  const parts = [], N = 40, R = 0.285, rise = (r) => 0.205 + 0.075 * Math.pow(Math.max(0, 1 - r / 0.115), 0.55) - 0.085 * Math.pow(r / R, 1.35), tones = [0xc2a468, 0xa98a52, 0xd0b67c, 0x94783f, 0xb59a60]; let q = seed * 7 + 3; const rnd = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
  for (let i = 0; i < N; i++) { const a = i / N * TAU, w = TAU / N * 0.62, end = R * (0.96 + rnd() * 0.07), p = [], id = []; for (let k = 0; k <= 9; k++) { const r = end * k / 9 + 0.001; for (const s of [-1, 0, 1]) p.push(Math.sin(a + s * w) * r, rise(r) + (s === 0 ? 0.004 : -0.0015) + (i % 2) * 0.0022, Math.cos(a + s * w) * r); if (k < 9) for (const o of [0, 1]) { const u = k * 3 + o; id.push(u, u + 3, u + 1, u + 1, u + 3, u + 4); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); parts.push({ geo: g, color: C(tones[Math.floor(rnd() * 5)]) }); }
  for (const r of [0.06, 0.118, 0.17, 0.225, 0.283]) parts.push({ geo: new THREE.TorusGeometry(r, r > 0.28 ? 0.0055 : 0.0028, 5, 60).rotateX(Math.PI / 2).translate(0, rise(r) + 0.005, 0), color: C(r > 0.28 ? 0x7a5c30 : 0x8a6a3a) }); parts.push({ geo: new THREE.CylinderGeometry(0.086, 0.088, 0.045, 24, 1, true).scale(0.95, 1, 1.12).translate(0, 0.172, -0.012), color: C(0x8f7240) });
  const m = plain(parts, { side: THREE.DoubleSide, roughness: 0.85, detail: 0.22, scale: 45, bump: 0.0008 }); m.rotation.x = 0.05; return m;
}

class Man {
  constructor(world, held, i) {
    const [z, k, ry, cloth, towel] = MEN[i]; this.i = i; this.z = z; this.x = channelCenter(z) + k * channelHalf(z); this.g = new THREE.Group(); this.g.position.set(this.x, 0, z); this.g.rotation.y = ry; world.scene.add(this.g); this.ry = ry;
    const parts = [], w = { rails: [], perches: [] }; canoe({ add: (geo, color, matrix) => parts.push({ geo, color: C(color), matrix }) }, w, 0, 0, 0, 0); this.g.add(plain(parts, { detail: 0.5, scale: 2.4, bump: 0.02 })); for (const r of w.rails) world.rails.push(new Rail(r.p, { frame: this.g }));
    // the basket, behind his back
    const B = this.basketAt = V(0, 0.16, -0.95), reed = []; reed.push(lathe([[0.02, 0], [0.22, 0], [0.27, 0.10], [0.31, 0.25], [0.29, 0.25], [0.25, 0.10], [0.02, 0.03]], 0x9c7a46)); for (let q = 0; q < 5; q++) reed.push({ geo: new THREE.TorusGeometry(0.235 + q * 0.018, 0.012, 5, 26).rotateX(Math.PI / 2).translate(0, 0.03 + q * 0.05, 0), color: C(q % 2 ? 0x7d5f34 : 0xb8935a) }); for (let q = 0; q < 14; q++) { const a = q / 14 * TAU; reed.push(stick(V(Math.cos(a) * 0.225, 0, Math.sin(a) * 0.225), V(Math.cos(a) * 0.318, 0.255, Math.sin(a) * 0.318), 0.008, 0.008, 0x86673a, 5)); } const basket = plain(reed, { detail: 0.4, scale: 20 }); basket.position.copy(B); this.g.add(basket);
    this.catch = new THREE.Group(); this.catch.position.copy(B); this.g.add(this.catch); ['varaal', 'karimeen', 'varaal', 'manjakoori'].forEach((f, q) => { const m = new THREE.Mesh(...held(f)); m.position.set((q % 2 - 0.5) * 0.14, 0.17 + q * 0.022, (q > 1 ? 1 : -1) * 0.05); m.rotation.set(0.2 - q * 0.15, q * 1.9, 1.3); this.catch.add(m); });
    // the man: legs stay on the seat, the rest turns
    this.low = new THREE.Group(); this.low.position.set(0, 0.36, 0.34); this.g.add(this.low); this.top = new THREE.Group(); this.top.position.y = 0.06; this.low.add(this.top); const tone = [SKIN, cloth, SHIRTS[i], HAIR, towel, 0x5a2c22];
    this.low.add(flesh('low', tone)); this.top.add(flesh('top', tone)); this.head = new THREE.Group(); this.head.position.set(0, 0.545, 0.006); this.top.add(this.head); this.head.add(flesh('head', tone));
    const eyes = []; for (const s of [-1, 1]) eyes.push(ball(0.0118, s * 0.0305, 0.098, 0.0705, 1, 1, 1, 0xd9d2c4, 14), ball(0.0058, s * 0.0305, 0.098, 0.0775, 1, 1, 0.85, 0x1c0f08, 12)); const look = plain(eyes, { roughness: 0.12, detail: 0 }); look.castShadow = false; this.head.add(look); this.head.add(hat(i));
    this.arms = [-1, 1].map((s) => { const m = flesh('arm', tone, s < 0); this.top.add(m); return { s, m }; });
    this.sling = new THREE.Group(); this.top.add(this.sling); this.sling.add(plain([stick(V(0, -0.11, 0), V(0, 0.02, 0), 0.013, 0.013, 0x6a4526), stick(V(0, 0.02, 0), V(-0.05, 0.10, 0), 0.011, 0.009, 0x6a4526), stick(V(0, 0.02, 0), V(0.05, 0.10, 0), 0.011, 0.009, 0x6a4526)])); this.bands = [0, 1].map(() => { const m = plain([{ geo: new THREE.CylinderGeometry(0.004, 0.004, 1, 5).translate(0, 0.5, 0), color: C(0xa03a2a) }]); this.top.add(m); return m; });
    const rod = plain([stick(V(0.16, 0.36, 0.62), V(0.95, 1.75, 3.6), 0.0095, 0.0025, 0xb89a5a, 7)]); this.g.add(rod); const tip = V(0.95, 1.75, 3.6), line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([tip, V(1.05, 0, 4.1)]), new THREE.LineBasicMaterial({ color: 0xdfe6e4, transparent: true, opacity: 0.35 })); this.g.add(line);
    this.back = 0; this.sus = 0; this.angry = 0; this.draw = 0; this.cool = 0; this.yaw = 0; this.pitch = 0; this.aim = 0; this.said = 0; this.basket = V(); this.eye = V();
  }
  span(m, a, b) { const d = V().subVectors(b, a), l = d.length(); m.position.copy(a); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / (l || 1))); }
  reach(arm, hand) { // bend one arm so its fist is at the hand's place
    const A = 0.285, B = 0.265, sh = V(arm.s * 0.156, 0.400, -0.008), d = V().subVectors(hand, sh), l = clamp(d.length(), 0.12, 0.545), y = d.normalize(), c = clamp((A * A + l * l - B * B) / (2 * A * l), -1, 1), pole = V(arm.s * 0.75, -1, -0.25); pole.addScaledVector(y, -pole.dot(y)).normalize(); const el = sh.clone().addScaledVector(y, A * c).addScaledVector(pole, A * Math.sqrt(1 - c * c)), fist = sh.clone().addScaledVector(y, l);
    if (this.far) return fist; const frame = (a, b) => { const Y = V().subVectors(b, a).normalize(), X = pole.clone().addScaledVector(Y, -pole.dot(Y)).normalize().negate(), Z = V().crossVectors(X, Y).multiplyScalar(arm.s); return [X, Y, Z]; }, u = frame(sh, el), f = frame(el, fist), g = arm.m.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, p = MAN.arm.p, n = MAN.arm.n;
    for (let i = 0; i < P.length; i += 3) { const x = p[i], t = p[i + 1], z = p[i + 2], k = smoothstep(0.255, 0.315, t), q = 1 - k; for (let a = 0; a < 3; a++) { const e = a === 0 ? 'x' : a === 1 ? 'y' : 'z'; P[i + a] = q * (sh[e] + u[0][e] * x + u[1][e] * t + u[2][e] * z) + k * (el[e] + f[0][e] * x + f[1][e] * (t - A) + f[2][e] * z); N[i + a] = q * (u[0][e] * n[i] + u[1][e] * n[i + 1] + u[2][e] * n[i + 2]) + k * (f[0][e] * n[i] + f[1][e] * n[i + 1] + f[2][e] * n[i + 2]); } }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; return fist;
  }

  update(dt, game, clock) {
    const lv = U.uLevel.value, t = this.t = (this.t || 0) + dt, g = this.g, cam = game.camera.position; g.visible = Math.abs(cam.z - this.z) < 170; this.far = cam.distanceToSquared(g.position) > 3600; g.position.y = lv + 0.02 + Math.sin(t * 0.9 + this.i) * 0.02; g.rotation.z = Math.sin(t * 0.7 + this.i * 2) * 0.018; if (!g.visible) { this.sus = this.angry = this.draw = 0; return; }
    g.updateMatrixWorld(); this.basket.copy(this.basketAt).setY(0.42).applyMatrix4(g.matrixWorld); this.eye.set(0, 1.1, 0.34).applyMatrix4(g.matrixWorld); this.catch.visible = this.stock;
    const phase = (clock / 1000 + this.i * 3.7) % F.round, alert = phase > F.round * 0.6; this.watch = alert || this.angry > 0 || this.sus > 0.2; this.angry = Math.max(0, this.angry - dt); this.cool -= dt;
    let who = null, near = this.angry > 0 ? F.far : F.sees; for (const b of game.flock) { const d = b.pos.distanceTo(this.eye); if (d < near && b.pos.y > lv - 0.4 && !(b.perched && b.perched.kind === 'nest') && !b.netted) { near = d; who = b; } } // the nearest bird: so one can draw him off while another steals
    if (who && (alert || this.angry > 0)) this.sus = Math.min(1, this.sus + dt * (this.angry > 0 ? 2.5 : lerp(2.2, 0.9, near / F.sees))); else this.sus = Math.max(0, this.sus - dt * 0.6);
    if (who && this.sus > 0.35 && t > this.said) { this.said = t + 9; if (who === game.bird || near < 20) game.fx.shout(clamp(1.2 - game.bird.pos.distanceTo(this.eye) / 45, 0, 1)); if (who === game.bird) game.warned(this); }
    const ready = who && this.sus >= 1; this.target = ready ? who : null; this.aim = approach(this.aim, ready || this.draw > 0.05 ? 1 : 0, 6, dt); if (ready && this.cool <= 0) { this.draw = Math.min(1, this.draw + dt / F.draw); if (this.draw >= 1) { this.draw = 0; this.cool = F.reload; this.shoot(who, game); } } else if (!ready) this.draw = Math.max(0, this.draw - dt * 2);
    // where he looks
    const at = who && this.sus > 0.1 ? who.pos : null; let yaw = alert ? Math.sin((phase / F.round - 0.6) * 2.5 * TAU) * 1.5 : 0.12, tilt = alert ? 0 : 0.42; if (at) { yaw = turnTo(this.ry, Math.atan2(at.x - this.eye.x, at.z - this.eye.z)); tilt = -Math.atan2(at.y - this.eye.y, Math.hypot(at.x - this.eye.x, at.z - this.eye.z)); }
    this.yaw = approach(this.yaw, yaw, at ? 7 : 3, dt); this.pitch = approach(this.pitch, clamp(tilt, -1.1, 0.6), 6, dt); const body = this.aim > 0.05 ? this.yaw : this.yaw * 0.45; this.low.rotation.y = clamp(body * 0.3, -0.55, 0.55); this.top.rotation.y = clamp(body - this.low.rotation.y, -2, 2); this.head.rotation.set(this.pitch * (this.aim > 0.5 ? 0.8 : 1), clamp(this.yaw - this.low.rotation.y - this.top.rotation.y, -1.2, 1.2), 0, 'YXZ'); this.top.rotation.x = (1 - this.aim) * 0.10;
    // hands: on the rod, or on the slingshot
    const a = smoothstep(0, 1, this.aim), dir = V(0, 0, 1).applyAxisAngle(V(1, 0, 0), this.pitch), front = V(-0.03, 0.50, 0).addScaledVector(dir, 0.50), pull = V(0.05, 0.55, 0.03).addScaledVector(dir, lerp(0.42, 0.06, this.draw)); const l = this.reach(this.arms[0], V(-0.02, 0.15, 0.34).lerp(front, a)), r = this.reach(this.arms[1], V(0.13, 0.13, 0.36).lerp(pull, a));
    const on = this.aim > 0.15; this.sling.visible = on; this.bands.forEach((m) => { m.visible = on; }); if (on) { this.sling.position.copy(l); this.sling.rotation.x = this.pitch; this.bands.forEach((m, i) => this.span(m, V(i ? 0.05 : -0.05, 0.10, 0).applyAxisAngle(V(1, 0, 0), this.pitch).add(l), r)); }
  }
  shoot(b, game) {
    const from = this.eye.clone(), d = b.pos.distanceTo(from), fly = d / F.stone, to = b.pos.clone().addScaledVector(b.vel, fly), off = F.wild * (1 + d * 0.09); to.x += rand(-off, off); to.y += rand(-off, off) + 4.9 * fly * fly; to.z += rand(-off, off); from.addScaledVector(to.clone().sub(from).normalize(), 0.6); game.fishers.stones.push({ p: from, v: to.sub(from).setLength(F.stone), t: 0 }); game.fx.twang(clamp(1.1 - game.bird.pos.distanceTo(this.eye) / 40, 0, 1));
  }
}

class Net {
  constructor(world, i, skin) {
    const [z, side] = NETS[i]; this.i = i; this.z = z; const c = channelCenter(z), h = channelHalf(z), out = c + side * (h - 2.5), len = Math.min(h * 0.95, 17), inn = out - side * len; this.x0 = Math.min(out, inn); this.x1 = Math.max(out, inn); this.g = new THREE.Group(); this.g.position.set(0, 0, z); world.scene.add(this.g); this.g.visible = false;
    const parts = [], n = Math.round(len / 0.9), dip = (u) => Math.sin(u * Math.PI) * 0.22; for (const x of [this.x0, this.x1]) { parts.push(stick(V(x, terrainH(x, z) - 1, 0), V(x + 0.03, 1.15, 0.02), 0.045, 0.036, 0xa08a58)); for (let q = 0; q < 4; q++) parts.push(ball(0.05, x + 0.02, 0.9 - q * 0.42, 0.01, 1, 0.3, 1, 0x7d6a40, 8)); world.rails.push(new Rail([V(x + 0.03, 1.15, 0.02)], { frame: this.g })); }
    for (let q = 0; q < n; q++) { const u = (q + 0.5) / n, x = lerp(this.x0, this.x1, u); parts.push(ball(0.075, x, 0.01, dip(u), 1.5, 0.8, 0.8, q % 4 ? 0xe8e4d8 : 0xd8663a, 9)); if (q) parts.push(stick(V(lerp(this.x0, this.x1, (q - 0.5) / n), 0, dip((q - 0.5) / n)), V(x, 0, dip(u)), 0.007, 0.007, 0x3f6a5a, 4)); } this.g.add(plain(parts));
    this.deep = Math.min(3.2, -terrainH((this.x0 + this.x1) / 2, z) - 0.2); const w = new THREE.PlaneGeometry(len, this.deep, 24, 6), p = w.attributes.position; for (let q = 0; q < p.count; q++) { const u = p.getX(q) / len + 0.5, v = 0.5 - p.getY(q) / this.deep; p.setZ(q, dip(u) * (1 + v * 1.6) + Math.sin(u * 19 + v * 4) * 0.05); } w.translate((this.x0 + this.x1) / 2, -this.deep / 2, 0); w.computeVertexNormals(); const uv = w.attributes.uv; for (let q = 0; q < uv.count; q++) uv.setXY(q, uv.getX(q) * len * 1.6, uv.getY(q) * this.deep * 1.6); this.g.add(new THREE.Mesh(w, skin));
  }
  covers(x, y) { return x > this.x0 && x < this.x1 && y < U.uLevel.value - 0.08 && y > U.uLevel.value - this.deep; }
}

export class Fishers {
  constructor(world, held) {
    this.world = world; this.men = MEN.map((_, i) => new Man(world, held, i)); this.stones = []; this.empty = MEN.map(() => 0); this.time = 0; this.cool = 0; this.wasZ = 0;
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'); x.clearRect(0, 0, 128, 128); x.strokeStyle = '#cfe0d6'; x.lineWidth = 2.6; for (let i = -4; i <= 8; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32 + 128, 128); x.moveTo(i * 32, 128); x.lineTo(i * 32 + 128, 0); x.stroke(); } const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8; this.skin = new THREE.MeshBasicMaterial({ map: tex, color: 0x9fb8aa, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
    this.nets = NETS.map((_, i) => new Net(world, i, this.skin)); this.stoneMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 7, 5), new THREE.MeshBasicMaterial({ color: 0x4a443c }), 12); this.stoneMesh.count = 0; this.stoneMesh.frustumCulled = false; world.scene.add(this.stoneMesh); this.o = new THREE.Object3D();
  }
  // Which two nets are out now. Every player's clock says the same, so a team sees the same nets.
  set(i, now = Date.now()) { const k = Math.floor(now / (N.minutes * 6e4)); return i === k % NETS.length || i === (k * 5 + 2 + Math.floor(k / 6)) % NETS.length; }
  taken(i) { this.empty[i] = this.time + F.restock; const m = this.men[i]; if (m) setTimeout(() => { m.angry = F.anger; m.sus = Math.max(m.sus, 0.4); }, F.slow * 1000); }

  // ---- hanging in a net
  trap(b, net, game) {
    const near = b.pos.x - net.x0 < net.x1 - b.pos.x ? net.x0 + 0.7 : net.x1 - 0.7; b.netted = { net: net.i, x: near, z: net.z, t: 0, pull: 0 }; b.tucked = false; b.landing = null; if (b.carrying) b.dropFish(); game.caughtInNet();
  }
  hold(b, dt, input, game) {
    const n = b.netted, alone = !game.friends.size; if (game.state === 'play' || game.net.together) n.t += dt; b.inWater = true; b.vel.set(0, 0, 0); b.breath = CONFIG.bird.breathSeconds; b.pos.x = approach(b.pos.x, n.x, 2.2, dt); b.pos.z = approach(b.pos.z, n.z + 0.05, 5, dt); b.pos.y = approach(b.pos.y, U.uLevel.value - 0.05 + Math.sin(b.time * 2.3) * 0.02, 3, dt);
    if (game.state === 'play' && (input.once('flap') || input.once('up'))) { b.lastFlap = 0; game.fx.flap(); game.particles.spray(b.pos.x, U.uLevel.value, b.pos.z, 1.2, 6); if (alone) { n.pull++; b.wound = Math.min(0.9, b.wound + 0.016); if (n.pull >= N.pulls) return game.freed(null); } else game.tighter(); }
    if (n.t > N.seconds) game.drowned();
  }
  left(b) { return Math.max(0, Math.ceil(N.seconds - b.netted.t)); }

  update(dt, game) {
    this.time += dt; this.cool -= dt; const b = game.bird, clock = Date.now(), lv = U.uLevel.value, play = game.state === 'play';
    for (const m of this.men) { m.stock = this.empty[m.i] < this.time; m.update(dt, game, clock); if (play && m.g.visible && m.stock && !b.carrying && !b.inWater && !b.netted && !b.perched && b.blackout <= 0 && b.pos.distanceTo(m.basket) < F.grab) game.stole(m); }
    // stones in the air
    for (const s of this.stones) { const was = s.p.clone(); s.t += dt; s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt); if (s.p.y < lv && this.world && game.water.over(s.p.x, s.p.z)) { game.water.splash(s.p.x, s.p.z, 0.12); game.fx.plop(); s.t = 9; continue; } const d = s.p.clone().sub(was), k = clamp(b.pos.clone().sub(was).dot(d) / (d.lengthSq() || 1), 0, 1); if (!b.netted && !b.inWater && was.addScaledVector(d, k).distanceTo(b.pos) < F.hit) { s.t = 9; b.vel.addScaledVector(s.v, 0.12); game.struck('stone', F.harm); } }
    this.stones = this.stones.filter((s) => s.t < 3).slice(-12); this.stones.forEach((s, i) => { this.o.position.copy(s.p); this.o.updateMatrix(); this.stoneMesh.setMatrixAt(i, this.o.matrix); }); this.stoneMesh.count = this.stones.length; this.stoneMesh.instanceMatrix.needsUpdate = true;
    // nets
    const held = new Set(game.flock.filter((f) => f.netted).map((f) => (f.netted.net ?? this.nets.reduce((p, q) => (Math.abs(q.z - f.pos.z) < Math.abs(p.z - f.pos.z) ? q : p)).i))); // one with a bird in it is not taken up
    for (const n of this.nets) { n.on = held.has(n.i) || this.set(n.i, clock); n.g.visible = n.on && Math.abs(game.camera.position.z - n.z) < 170; n.g.position.y = lv; if (!n.on) continue; if (Math.abs(b.pos.z - n.z) < 26 && play && game.time > 5) game.lesson('nets'); if (play && b.inWater && !b.netted && !(b.free > this.time) && n.covers(b.pos.x, b.pos.y) && (Math.abs(b.pos.z - n.z) < 0.25 || (this.wasZ - n.z) * (b.pos.z - n.z) < 0) && Math.abs(this.wasZ - b.pos.z) < 3) this.trap(b, n, game); } this.wasZ = b.pos.z;
    // biting a friend free: from the pole beside them, or in passing
    if (!b.netted && play && this.cool <= 0) for (const f of game.friends.values()) if (f.netted && f.pos.distanceTo(b.pos) < N.reach) { this.cool = N.bite; f.bites = (f.bites || 0) + 1; game.fx.clack(); game.particles.spray(f.pos.x, lv, f.pos.z, 1, 6); b.free = this.time + 4; if (f.bites >= N.bites) { f.bites = 0; f.netted = null; f.deaf = this.time + 2; game.story.act('cut', { who: f.id }); } else game.toast(`Bite the cord! ${f.bites} of ${N.bites}`, '#9be7ff'); break; }
  }
}
