// Fine flying. Slipping through a narrow gap, low under something over the water, or round a corner at speed,
// and touching nothing, is worth 1 to 5 points. How they are counted is in rules.js.
import { clamp } from './util.js';
import { U } from './materials.js';
import { terrainH } from './world.js';

const BODY = 0.15, REACH = 1.7, SLOW = 7, CLEAN = 0.4, AGAIN = 150; // metres from the middle to the feathers; how far we look; m/s; seconds without a touch; seconds before the same place counts again
// what a pass goes between or through, and what a crash goes into
const CALLED = { tree: ['Between the trees', 'a tree'], palm: ['Between the palms', 'a palm'], bamboo: ['Through the bamboo', 'the bamboo'], house: ['Through the house', 'the house'], home: ['Through the house', 'the house'], bridge: ['Through the bridge', 'the bridge'], hanging: ['Through the hanging bridge', 'the hanging bridge'], net: ['Through the hanging net', 'the net'], nests: ['Between the weaver nests', 'a weaver nest'], boat: ['Through the boat', 'a boat'], rock: ['Between the rocks', 'a rock'], log: ['Through the fallen tree', 'a fallen tree'], temple: ['Through the temple', 'the temple'], mosque: ['Past the minarets', 'the mosque'], factory: ['Through the factory', 'the factory'], farm: ['Through the fish farm', 'the farm'], posts: ['Between the posts', 'a post'], goal: ['Through the goal', 'the goal post'] };
export const called = (n) => (CALLED[n] || [0, 'the wall'])[1];
export class Skill {
  constructor() { this.time = 0; this.seen = new Map(); this.past = []; this.done = new Map(); this.best = null; this.wait = 0; this.touched = -9; this.turned = 0; this.yaw = null; }
  touch() { this.touched = this.time; this.best = null; this.past.length = 0; }

  // width: metres of room between the two sides; tight: to the nearer one alone; turn: radians in the last half second
  static worth({ width = 9, tight = 9, speed, turn }) {
    let n = width < 1.0 ? 3 : width < 1.7 ? 2 : width < 2.5 ? 1 : 0; const sharp = turn > 0.75; if (!n) n = sharp && tight < 0.75 ? 1 : 0; if (!n) return 0; if (sharp) n++; if (tight < 0.22) n++; if (speed > 12.5) n++; if (speed > 19) n++; return clamp(n, 1, 5);
  }

  update(dt, game) {
    this.time += dt; const b = game.bird, T = this.time, ok = game.state === 'play' && !b.perched && !b.landing && !b.homing && !b.netted && !b.inWater && b.blackout <= 0 && !(b.leaving > 0);
    if (this.yaw !== null) { let d = b.yaw - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.turned = this.turned * Math.exp(-dt / 0.5) + d; } this.yaw = b.yaw; if (b.perched || b.landing) this.best = null; // it stopped there: a landing, not a pass
    if (this.best && (this.wait -= dt) <= 0) { const q = this.best; this.best = null; if (T - this.touched > CLEAN) { for (const [k, t] of this.done) if (T - t > AGAIN) this.done.delete(k); if (!this.done.has(q.key)) { this.done.set(q.key, T); game.fine(q.n, q.text); } } }
    if (!ok || b.speed < SLOW || T - this.touched < 0.25) { this.seen.clear(); this.past.length = 0; return; }
    const p = b.pos, v = b.vel, s = b.speed, now = game.world.solid.around(p, REACH), over = game.water.over(p.x, p.z), low = p.y - (over ? U.uLevel.value : terrainH(p.x, p.z)), under = low < REACH ? { d: low, x: 0, y: -1, z: 0, name: over ? 'water' : 'ground', id: -1 } : null;
    for (const e of now.values()) if (e.name === 'nests') { game.journal.see('weaver'); break; }
    this.past = this.past.filter((e) => T - e.t < 0.3);
    for (const [id, e] of this.seen) { // which ones have we just gone by?
      const n = now.get(id); if (n && n.d < e.d) { Object.assign(e, n, { t: T, under, speed: s, turn: Math.abs(this.turned), along: Math.abs(n.x * v.x + n.y * v.y + n.z * v.z) / s, px: p.x, pz: p.z }); continue; }
      if (n && n.d < e.d + 0.12) continue; this.seen.delete(id); if (e.along < 0.6) { this.judge(e, now); this.past.push(e); }
    }
    for (const [id, n] of now) if (!this.seen.has(id) && (n.x * v.x + n.y * v.y + n.z * v.z) / s > -0.1) this.seen.set(id, { ...n, t: T, under, speed: s, turn: Math.abs(this.turned), along: 1, px: p.x, pz: p.z });
  }
  judge(e, now) {
    let other = null; const face = (q) => { if (!q || q.id === e.id || q.x * e.x + q.y * e.y + q.z * e.z > -0.45) return; if (!other || q.d < other.d) other = q; };
    face(e.under); for (const q of this.past) face(q); for (const q of now.values()) face(q); for (const q of this.seen.values()) if (q.along < 0.6) face(q);
    const tight = Math.max(0, Math.min(e.d, other ? other.d : 9) - BODY), n = Skill.worth({ width: other ? e.d + other.d : 9, tight, speed: e.speed, turn: e.turn }); if (!n) return;
    const wet = other && other.id === -1, key = `${e.name}${Math.round(e.px / 7)}:${Math.round(e.pz / 7)}`, it = called(e.name), text = !other ? `Sharp turn past ${it}` : wet ? `Under ${it}` : other.name === e.name ? (CALLED[e.name] || ['Through the gap'])[0] : other.name === 'ground' ? `Under ${it}` : `Between ${it} and ${called(other.name)}`;
    if (!this.best) this.wait = CLEAN; if (!this.best || n > this.best.n) this.best = { n, text, key };
  }
}
