// A person of the river bank: a sculpted body (tools/build_man.mjs) whose head, trunk and arms move, who looks
// at what interests him and can use a slingshot. The fishermen and the owner of the fish farm are made of this.
import * as THREE from 'three';
import { TAU, clamp, lerp, approach, rand, turnTo, smoothstep } from './util.js';
import { surface } from './materials.js';
import { merge } from './world.js';
import { CONFIG } from './config.js';
import { MAN } from './assets.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h), UP = V(0, 1, 0), F = CONFIG.fishers;
export const plain = (parts, extra = {}) => { for (const p of parts) if (p.geo.attributes.uv) p.geo.deleteAttribute('uv'); const m = new THREE.Mesh(merge(parts), surface({ vertexColors: true, roughness: 0.75, detail: 0.08, scale: 14, bump: 0.001, ...extra })); m.castShadow = m.receiveShadow = true; return m; };
export const ball = (r, x, y, z, sx, sy, sz, c, n = 16) => ({ geo: new THREE.SphereGeometry(r, n, Math.round(n * 0.7)).scale(sx, sy, sz).translate(x, y, z), color: C(c) });
export const stick = (a, b, r0, r1, c, n = 8) => { const d = b.clone().sub(a), L = d.length(); return { geo: new THREE.CylinderGeometry(r1, r0, L, n), color: C(c), matrix: new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), V(1, 1, 1)) }; };
export const lathe = (pts, c, sz = 1, n = 22) => ({ geo: new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n).scale(1, 1, sz), color: C(c) });
export const SKIN = 0x6e4630, HAIR = 0x17120f, SHIRTS = [0xb9b29c, 0x5d7486, 0xa8895e];
export function flesh(part, tone, flip = false) { // one sculpted part, coloured: what a point is made of, times how much light reaches it
  const q = MAN[part], g = new THREE.BufferGeometry(), col = new Float32Array(q.v * 3), c = tone.map(C); for (let i = 0; i < q.v; i++) { const o = i * 7, light = (part === 'head' ? 0.55 : 0.42) + (part === 'head' ? 0.45 : 0.58) * q.w[o + 6] / 255; for (let k = 0; k < 6; k++) { const w = q.w[o + k] / 255 * light; col[i * 3] += c[k].r * w; col[i * 3 + 1] += c[k].g * w; col[i * 3 + 2] += c[k].b * w; } }
  g.setAttribute('position', new THREE.BufferAttribute(q.p.slice(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(q.n.slice(), 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const id = q.i.slice(); if (flip) for (let i = 0; i < id.length; i += 3) [id[i], id[i + 1]] = [id[i + 1], id[i]]; g.setIndex(new THREE.BufferAttribute(id, 1));
  const m = new THREE.Mesh(g, surface({ vertexColors: true, roughness: 0.72, detail: 0.06, scale: 90, bump: 0.00025 })); m.castShadow = m.receiveShadow = true; if (part === 'arm') m.frustumCulled = false; return m;
}

// thoppikuda, the palm-leaf hat: dry leaves stitched over split bamboo, wide enough to shade the shoulders
export function hat(seed) {
  const parts = [], N = 40, R = 0.285, rise = (r) => 0.205 + 0.075 * Math.pow(Math.max(0, 1 - r / 0.115), 0.55) - 0.085 * Math.pow(r / R, 1.35), tones = [0xc2a468, 0xa98a52, 0xd0b67c, 0x94783f, 0xb59a60]; let q = seed * 7 + 3; const rnd = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
  for (let i = 0; i < N; i++) { const a = i / N * TAU, w = TAU / N * 0.62, end = R * (0.96 + rnd() * 0.07), p = [], id = []; for (let k = 0; k <= 9; k++) { const r = end * k / 9 + 0.001; for (const s of [-1, 0, 1]) p.push(Math.sin(a + s * w) * r, rise(r) + (s === 0 ? 0.004 : -0.0015) + (i % 2) * 0.0022, Math.cos(a + s * w) * r); if (k < 9) for (const o of [0, 1]) { const u = k * 3 + o; id.push(u, u + 3, u + 1, u + 1, u + 3, u + 4); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); parts.push({ geo: g, color: C(tones[Math.floor(rnd() * 5)]) }); }
  for (const r of [0.06, 0.118, 0.17, 0.225, 0.283]) parts.push({ geo: new THREE.TorusGeometry(r, r > 0.28 ? 0.0055 : 0.0028, 5, 60).rotateX(Math.PI / 2).translate(0, rise(r) + 0.005, 0), color: C(r > 0.28 ? 0x7a5c30 : 0x8a6a3a) }); parts.push({ geo: new THREE.CylinderGeometry(0.086, 0.088, 0.045, 24, 1, true).scale(0.95, 1, 1.12).translate(0, 0.172, -0.012), color: C(0x8f7240) });
  const m = plain(parts, { side: THREE.DoubleSide, roughness: 0.85, detail: 0.22, scale: 45, bump: 0.0008 }); m.rotation.x = 0.05; return m;
}

const BEND = [];
export class Person {
  constructor() { this.back = 0; this.sus = 0; this.angry = 0; this.draw = 0; this.cool = 0; this.yaw = 0; this.pitch = 0; this.aim = 0; this.said = 0; this.eye = V(); this.ry = 0; }
  // parent: what he sits or stands on. seat: where his hips are. tone: skin, cloth, shirt, hair, towel, lips
  body(parent, seat, tone, hatted = null) {
    this.low = new THREE.Group(); this.low.position.copy(seat); parent.add(this.low); this.top = new THREE.Group(); this.top.position.y = 0.06; this.low.add(this.top);
    this.legs = flesh('low', tone); this.low.add(this.legs); this.top.add(flesh('top', tone)); this.head = new THREE.Group(); this.head.position.set(0, 0.545, 0.006); this.top.add(this.head); this.head.add(flesh('head', tone));
    const eyes = []; for (const s of [-1, 1]) eyes.push(ball(0.0118, s * 0.0305, 0.098, 0.0705, 1, 1, 1, 0xd9d2c4, 14), ball(0.0058, s * 0.0305, 0.098, 0.0775, 1, 1, 0.85, 0x1c0f08, 12)); const look = plain(eyes, { roughness: 0.12, detail: 0 }); look.castShadow = false; this.head.add(look); if (hatted) this.head.add(hatted);
    this.arms = [-1, 1].map((s) => { const m = flesh('arm', tone, s < 0); this.top.add(m); return { s, m }; });
    this.sling = new THREE.Group(); this.top.add(this.sling); this.sling.add(plain([stick(V(0, -0.11, 0), V(0, 0.02, 0), 0.013, 0.013, 0x6a4526), stick(V(0, 0.02, 0), V(-0.05, 0.10, 0), 0.011, 0.009, 0x6a4526), stick(V(0, 0.02, 0), V(0.05, 0.10, 0), 0.011, 0.009, 0x6a4526)])); this.bands = [0, 1].map(() => { const m = plain([{ geo: new THREE.CylinderGeometry(0.004, 0.004, 1, 5).translate(0, 0.5, 0), color: C(0xa03a2a) }]); this.top.add(m); return m; });
  }
  // legs to stand and walk on, under a cloth folded up to the knee
  standing(cloth, S) {
    this.walk = new THREE.Group(); this.low.add(this.walk); const g = new THREE.LatheGeometry([[0.128, 0.13], [0.150, 0.02], [0.158, -0.12], [0.166, -0.27], [0.176, -0.43], [0.168, -0.43], [0.150, -0.25], [0.13, 0.0]].map(([r, y]) => new THREE.Vector2(r, y)), 48), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i), f = 1 + (Math.sin(a * 9 + y * 6) * 0.035 + Math.sin(a * 4 + 1) * 0.03) * smoothstep(0.1, -0.4, y); p.setXYZ(i, p.getX(i) * f, y, p.getZ(i) * f * 0.80); } g.computeVertexNormals();
    this.cloth = plain([{ geo: g, color: C(cloth) }, { geo: new THREE.TorusGeometry(0.142, 0.016, 7, 40).rotateX(Math.PI / 2).scale(1, 1, 0.8).translate(0, 0.07, 0), color: C(0xc9c2ae) }], { side: THREE.DoubleSide, roughness: 0.85, detail: 0.16, scale: 60, bump: 0.0004 }); this.cloth0 = this.cloth.geometry.attributes.position.array.slice(); this.walk.add(this.cloth);
    this.feet = [-1, 1].map((s) => { const l = new THREE.Group(); l.position.set(s * 0.075, 0, 0); l.add(plain([stick(V(0, -0.02, 0), V(0, -0.42, 0.012), 0.066, 0.050, S, 14), ball(0.052, 0, -0.42, 0.012, 0.95, 1.1, 1, S), stick(V(0, -0.42, 0.012), V(0, -0.60, 0), 0.050, 0.046, S, 14), ball(0.050, 0, -0.53, -0.014, 0.9, 1.7, 0.95, S), stick(V(0, -0.58, 0), V(0, -0.79, 0), 0.044, 0.028, S, 14), ball(0.036, 0, -0.805, -0.02, 0.9, 0.9, 1.15, S), ball(0.044, s * 0.006, -0.815, 0.075, 0.9, 0.5, 2.0, S), stick(V(0, -0.842, -0.05), V(0, -0.842, 0.16), 0.036, 0.036, 0x27303a, 10)], { roughness: 0.7 })); this.walk.add(l); return l; });
  }
  span(m, a, b) { const d = V().subVectors(b, a), l = d.length(); m.position.copy(a); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / (l || 1))); }
  reach(arm, hand) { // bend one arm so its fist is at the hand's place
    const A = 0.285, B = 0.265, sh = V(arm.s * 0.156, 0.400, -0.008), d = V().subVectors(hand, sh), l = clamp(d.length(), 0.12, 0.545), y = d.normalize(), c = clamp((A * A + l * l - B * B) / (2 * A * l), -1, 1), pole = V(arm.s * 0.75, -1, -0.25); pole.addScaledVector(y, -pole.dot(y)).normalize(); const el = sh.clone().addScaledVector(y, A * c).addScaledVector(pole, A * Math.sqrt(1 - c * c)), fist = sh.clone().addScaledVector(y, l);
    if (this.far) return fist; const frame = (a, b) => { const Y = V().subVectors(b, a).normalize(), X = pole.clone().addScaledVector(Y, -pole.dot(Y)).normalize().negate(), Z = V().crossVectors(X, Y).multiplyScalar(arm.s); return [X, Y, Z]; }, u = frame(sh, el), f = frame(el, fist), g = arm.m.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, p = MAN.arm.p, n = MAN.arm.n;
    if (!BEND.length) for (let i = 0; i < p.length; i += 3) BEND.push(smoothstep(0.255, 0.315, p[i + 1])); // how far each point belongs to the forearm
    const flat = (m) => m.flatMap((v) => [v.x, v.y, v.z]), [a0, a1, a2, b0, b1, b2, c0, c1, c2] = flat(u), [d0, d1, d2, e0, e1, e2, f0, f1, f2] = flat(f), { x: sx, y: sy, z: sz } = sh, { x: ex, y: ey, z: ez } = el; // plain numbers: this runs for every point of every arm
    for (let i = 0, j = 0; i < P.length; i += 3, j++) {
      const k = BEND[j], q = 1 - k, x = p[i], t = p[i + 1], z = p[i + 2], w = t - A, l = n[i], m = n[i + 1], o = n[i + 2];
      P[i] = q * (sx + a0 * x + b0 * t + c0 * z) + k * (ex + d0 * x + e0 * w + f0 * z); P[i + 1] = q * (sy + a1 * x + b1 * t + c1 * z) + k * (ey + d1 * x + e1 * w + f1 * z); P[i + 2] = q * (sz + a2 * x + b2 * t + c2 * z) + k * (ez + d2 * x + e2 * w + f2 * z);
      N[i] = q * (a0 * l + b0 * m + c0 * o) + k * (d0 * l + e0 * m + f0 * o); N[i + 1] = q * (a1 * l + b1 * m + c1 * o) + k * (d1 * l + e1 * m + f1 * o); N[i + 2] = q * (a2 * l + b2 * m + c2 * o) + k * (d2 * l + e2 * m + f2 * o);
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; return fist;
  }
  // Draws the slingshot at who once he is sure (sus 1), and lets go when it is drawn. True while he aims.
  ready(dt, who, game) {
    const ready = !!who && this.sus >= 1; this.target = ready ? who : null; this.aim = approach(this.aim, ready || this.draw > 0.05 ? 1 : 0, 6, dt); if (ready && this.cool <= 0) { this.draw = Math.min(1, this.draw + dt / F.draw * (1 + 0.4 * game.tough)); if (this.draw >= 1) { this.draw = 0; this.cool = F.reload; this.shoot(who, game); } } else if (!ready) this.draw = Math.max(0, this.draw - dt * 2);
    return ready;
  }
  // Turns head and trunk to who, or to (yaw, tilt) when nobody is there; rest: where his hands are when not aiming.
  pose(dt, who, ready, yaw, tilt, rest) {
    // where he looks
    const at = who && this.sus > 0.1 ? who.pos : null; if (at) { yaw = turnTo(this.ry, Math.atan2(at.x - this.eye.x, at.z - this.eye.z)); tilt = -Math.atan2(at.y - this.eye.y, Math.hypot(at.x - this.eye.x, at.z - this.eye.z)); }
    this.yaw = approach(this.yaw, yaw, at ? 7 : 3, dt); this.pitch = approach(this.pitch, clamp(tilt, -1.1, 0.6), 6, dt); const body = this.aim > 0.05 ? this.yaw : this.yaw * 0.45; this.low.rotation.y = clamp(body * 0.3, -0.55, 0.55); this.top.rotation.y = clamp(body - this.low.rotation.y, -2, 2); this.head.rotation.set(this.pitch * (this.aim > 0.5 ? 0.8 : 1), clamp(this.yaw - this.low.rotation.y - this.top.rotation.y, -1.2, 1.2), 0, 'YXZ'); this.top.rotation.x = (1 - this.aim) * 0.10;
    // hands: on the rod, or on the slingshot
    const a = smoothstep(0, 1, this.aim), dir = V(0, 0, 1).applyAxisAngle(V(1, 0, 0), this.pitch), front = V(-0.03, 0.50, 0).addScaledVector(dir, 0.50), pull = V(0.05, 0.55, 0.03).addScaledVector(dir, lerp(0.42, 0.06, this.draw)); const l = this.reach(this.arms[0], rest[0].lerp(front, a)), r = this.reach(this.arms[1], rest[1].lerp(pull, a));
    const on = this.aim > 0.15; this.sling.visible = on; this.bands.forEach((m) => { m.visible = on; }); if (on) { this.sling.position.copy(l); this.sling.rotation.x = this.pitch; this.bands.forEach((m, i) => this.span(m, V(i ? 0.05 : -0.05, 0.10, 0).applyAxisAngle(V(1, 0, 0), this.pitch).add(l), r)); }
  }
  shoot(b, game) {
    const from = this.eye.clone(), d = b.pos.distanceTo(from), fly = d / F.stone, to = b.pos.clone().addScaledVector(b.vel, fly), off = F.wild * (1 + d * 0.09); to.x += rand(-off, off); to.y += rand(-off, off) + 4.9 * fly * fly; to.z += rand(-off, off); from.addScaledVector(to.clone().sub(from).normalize(), 0.6); game.fishers.stones.push({ p: from, v: to.sub(from).setLength(F.stone), t: 0 }); game.fx.twang(clamp(1.1 - game.bird.pos.distanceTo(this.eye) / 40, 0, 1));
  }
}
