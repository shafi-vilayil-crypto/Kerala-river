// The net over the fish farm. Fish farmers hang one against kingfishers, egrets and cormorants, and so does this owner,
// once the Realm has come far enough. It has gaps, and they get fewer and narrower: see STAGES.
// Where the gaps are follows from the stage and from the owner's clock, so all friends see the same net.
import * as THREE from 'three';
import { TAU, clamp, mulberry32 } from './util.js';
import { U } from './materials.js';
import { terrainH } from './world.js';
import { channelCenter, channelHalf } from './river.js';
import { stick, plain } from './person.js';
import { FARM, POND, spot } from './dug.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), A = 7.3, B = 9.0, HIGH = 3.2, SAG = 0.55, BODY = 0.12, TEARS = 5; // half sizes; the edge above the water and how far the middle hangs; half a folded bird; bumps from inside until it gives way
// from: Realm level. sides: does it hang down to the ground? r: half the width of a gap. moves: he mends it, and it tears elsewhere
export const STAGES = [{ from: 4, gaps: 3, r: 1.5 }, { from: 7, gaps: 3, r: 1.25, sides: true }, { from: 10, gaps: 2, r: 1.0, sides: true }, { from: 14, gaps: 1, r: 0.85, sides: true, moves: true }];
export const stageAt = (level) => STAGES.reduce((n, s, i) => (level >= s.from ? i + 1 : n), 0);
const roof = (u, v) => HIGH - SAG * (1 - clamp(u / A, -1, 1) ** 2) * (1 - clamp(v / B, -1, 1) ** 2);
const put = (u, v, y) => V(spot(FARM, POND.d + u, v).x, y, FARM.z + v), across = (p) => FARM.side * (p.x - channelCenter(p.z)) - channelHalf(p.z) - POND.d;
export function gapsAt(stage, n) {
  const S = STAGES[stage - 1]; if (!S) return []; const rng = mulberry32(S.moves ? 9000 + (n % 100000) : 500 + stage), out = [];
  for (let k = 0; out.length < S.gaps && k < 200; k++) { const g = { u: (rng() * 2 - 1) * (A - S.r - 1), v: (rng() * 2 - 1) * (B - S.r - 1), r: S.r }; if (out.every((q) => Math.hypot(q.u - g.u, q.v - g.v) > q.r + g.r + 1.2)) out.push(g); } return out;
}

export class PondNet {
  constructor(world) { this.world = world; this.stage = 0; this.key = ''; this.gaps = []; this.g = null; this.last = null; this.bumps = 0; this.paid = null; }

  // ---- how it looks
  build(stage, n) {
    this.stage = stage; this.gaps = gapsAt(stage, n); if (this.g) { this.world.scene.remove(this.g); this.g.traverse((m) => m.geometry && m.geometry.dispose()); this.g = null; } if (!stage) return;
    const S = STAGES[stage - 1], g = this.g = new THREE.Group(), rope = 0xc9c2a4, parts = [], pos = [], uv = [], idx = [], NU = 48, NV = 60;
    if (!this.skin) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.strokeStyle = '#e2e6da'; x.lineWidth = 2.4; for (let i = -4; i <= 8; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32 + 128, 128); x.moveTo(i * 32, 128); x.lineTo(i * 32 + 128, 0); x.stroke(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; this.skin = new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }); }
    const cut = []; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { let u = (i / NU * 2 - 1) * A, v = (j / NV * 2 - 1) * B, out = false; for (const q of this.gaps) { const d = Math.hypot(u - q.u, v - q.v); if (d < q.r - 0.17) out = true; else if (d < q.r + 0.17) { u = q.u + (u - q.u) / d * q.r; v = q.v + (v - q.v) / d * q.r; } } const p = put(u, v, roof(u, v)); pos.push(p.x, p.y, p.z); uv.push(u * 2.2, v * 2.2); cut.push(out); }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1; for (const t of [[a, c, b], [b, c, d]]) if (!t.some((k) => cut[k])) idx.push(...t); }
    const edge = []; for (let i = 0; i <= 24; i++) edge.push([-A + i / 12 * A, -B]); for (let i = 1; i <= 30; i++) edge.push([A, -B + i / 15 * B]); for (let i = 1; i <= 24; i++) edge.push([A - i / 12 * A, B]); for (let i = 1; i <= 30; i++) edge.push([-A, B - i / 15 * B]);
    if (S.sides) { let run = 0; edge.forEach(([u, v], i) => { if (i) run += Math.hypot(u - edge[i - 1][0], v - edge[i - 1][1]); const p = put(u, v, 0), low = terrainH(p.x, p.z) + 0.02; for (let k = 0; k <= 4; k++) { const y = HIGH + (low - HIGH) * k / 4; pos.push(p.x, y, p.z); uv.push(run * 2.2, y * 2.2); if (i && k < 4) { const o = pos.length / 3 - 1; idx.push(o, o + 1, o - 5, o + 1, o - 4, o - 5); } } }); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx.filter((k) => k < pos.length / 3)); const m = new THREE.Mesh(geo, this.skin); m.renderOrder = 5; m.layers.set(1); g.add(m); // layer 1: drawn after the water, or it would look sunk
    for (let i = 1; i < edge.length; i++) parts.push(stick(put(...edge[i - 1], HIGH), put(...edge[i], HIGH), 0.016, 0.016, rope, 5));
    const rng = mulberry32(31 + stage); for (const q of this.gaps) { let was = null; for (let i = 0; i <= 26; i++) { const a = i / 26 * TAU, u = q.u + Math.cos(a) * q.r, v = q.v + Math.sin(a) * q.r, p = put(u, v, roof(u, v)); if (was) parts.push(stick(was, p, 0.013, 0.013, 0xe6dfc0, 5)); if (i % 2) parts.push(stick(p, p.clone().add(V((rng() - 0.5) * 0.14, -0.10 - rng() * 0.26, (rng() - 0.5) * 0.14)), 0.006, 0.004, 0xd5cfb2, 4)); was = p; } }
    g.add(plain(parts, { detail: 0.2, scale: 12 }));
    if (!this.poles) { const list = []; for (const [u, v] of [[-A, -B], [0, -B], [A, -B], [A, 0], [A, B], [0, B], [-A, B], [-A, 0]]) { const p = put(u, v, 0); list.push(stick(p.clone().setY(terrainH(p.x, p.z) - 0.6), p.clone().setY(HIGH + 0.14), 0.062, 0.05, 0x9a8654, 8)); } this.world.solid.parts(list, 'posts'); this.poles = plain(list, { detail: 0.3, scale: 8 }); this.world.scene.add(this.poles); this.world.solid.atWide.set(1e9, 0, 0); }
    this.world.scene.add(g);
  }

  // ---- how it feels
  // Did the way from p to q go through the net? null, or { gap } for a clean pass, or { n } for the side it hit
  through(p, q) {
    const S = STAGES[this.stage - 1], u0 = across(p), v0 = p.z - FARM.z, u1 = across(q), v1 = q.z - FARM.z, f0 = p.y - roof(u0, v0), f1 = q.y - roof(u1, v1);
    if ((f0 > 0) !== (f1 > 0)) { const t = f0 / (f0 - f1), u = u0 + (u1 - u0) * t, v = v0 + (v1 - v0) * t; if (Math.abs(u) < A && Math.abs(v) < B) { const gap = this.gaps.find((g) => Math.hypot(u - g.u, v - g.v) < g.r - BODY); return gap ? { gap, out: f1 > 0 } : { n: V(0, f0 > 0 ? 1 : -1, 0), inside: f0 < 0 }; } }
    if (S.sides && f1 < 0 && f0 < 0) { const a = Math.abs(u0) < A && Math.abs(v0) < B, b = Math.abs(u1) < A && Math.abs(v1) < B; if (a !== b) { const long = (Math.abs(u0) < A) !== (Math.abs(u1) < A), s = a ? -1 : 1; return { n: long ? V(FARM.side * Math.sign(u1 || 1) * s, 0, 0) : V(0, 0, Math.sign(v1 || 1) * s), inside: a }; } }
    return null;
  }
  update(dt, game, farm) {
    const stage = stageAt(game.spots.level), key = `${stage}:${STAGES[stage - 1]?.moves ? farm.plan.n : 0}`, b = game.bird, near = Math.abs(game.camera.position.z - FARM.z);
    if (key !== this.key && near < 260) { this.key = key; this.build(stage, farm.plan.n); } if (!this.g) { this.last = null; return; } this.g.visible = this.poles.visible = near < 150; this.skin.color.setScalar(0.2 + 0.72 * U.uDay.value);
    const was = this.last; this.last = b.pos.clone(); if (!was || game.state !== 'play' || b.perched || b.landing || b.homing || b.leaving > 0 || was.distanceToSquared(b.pos) > 9 || Math.hypot(b.pos.x - farm.mid.x, b.pos.z - farm.mid.z) > 16) return;
    if (!b.carrying) this.paid = null; game.lesson('pondnet'); const hit = this.through(was, b.pos); if (!hit) return;
    if (hit.gap) { this.bumps = 0; const c = b.carrying; if (hit.out && c && c.kind === 'thilapia' && this.paid !== c) { this.paid = c; game.fine(this.stage + 1, 'Out through the gap, with a fish'); } return; }
    if (hit.inside && ++this.bumps >= TEARS) { this.bumps = 0; game.struckT = 0; game.struck('pondnet', 0.14); game.toast('You tore yourself out of the net', '#ffd27a'); return; } // nobody stays shut in
    const into = b.vel.dot(hit.n); b.vel.multiplyScalar(0.45); b.vel.addScaledVector(hit.n, -into * 0.45 + 1.4); b.pos.copy(was).addScaledVector(hit.n, 0.06); this.last.copy(b.pos); b.tucked = false; game.skill?.touch(); game.fx.clack(); farm.owner.sus = Math.min(1, farm.owner.sus + 0.3); game.struck('pondnet', 0.04); // the poles shake, and he looks up
  }
  points(b, out) { if (this.stage < 1 || this.stage > 2 || b.perched || Math.abs(b.pos.z - FARM.z) > 22) return; let best = null, d = 24; for (const g of this.gaps) { const p = put(g.u, g.v, roof(g.u, g.v)), k = p.distanceTo(b.pos); if (k < d) { d = k; best = p; } } if (best) out.push({ at: best, kind: 'bin', color: '#ffe08a', label: 'Gap in the net' }); }
}
