// The first flight: six small steps for somebody who has never flown here. Each one waits until it has been done,
// however long that takes. Meanwhile the river is kind: the first fish cannot slip away and the eagle stays off.
import { keep, teams } from './net.js';
import { terrainH } from './world.js';
import { channelCenter, channelHalf } from './river.js';
import { U } from './materials.js';
import { VALUE } from './rules.js';

const LATE = 22; // seconds on one step before a second piece of advice
const STEPS = [
  { id: 'fly', big: 'Take off', key: 'Space', tap: '▲', do: (t) => (t ? 'Tap' : 'Press'), press: 'flap' },
  { id: 'turn', big: 'Turn', key: '← →', tap: '◀ ▶', do: () => 'Hold', press: 'left right', late: 'Hold it a little longer and look round the river' },
  { id: 'climb', big: 'Climb', key: '↑', tap: '▲', do: (t) => (t ? 'Tap again and again:' : 'Press again and again:'), press: 'flap', late: 'Every beat of the wings lifts you a little. Beat quickly' },
  { id: 'dive', big: 'Catch the marked fish', key: '↓', tap: '▼', do: () => 'Fly over it, then hold', press: 'dive', late: 'Point your bill at the fish and keep holding until you are in the water' },
  { id: 'land', big: 'It wriggles! Stun it', key: 'E', tap: 'Sit', do: (t) => `Fly near a branch and ${t ? 'tap' : 'press'}`, press: 'sit', late: 'Fly slowly past the trees on the bank. A mark shows where you can land' },
  { id: 'home', big: 'Take it to your mate', key: 'E', tap: 'Sit', do: (t) => `Follow the arrow, then ${t ? 'tap' : 'press'}`, press: 'sit', late: 'She waits on the stick below the nest hole. Fly close and land beside her, or go into the nest' },
];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

export class First {
  constructor(game) {
    this.game = game; this.on = false; this.n = 0; this.box = el('div'); this.box.id = 'first'; this.box.setAttribute('role', 'status'); this.box.hidden = true;
    this.dots = el('div', 'dots'); this.dots.append(...STEPS.map(() => el('i'))); this.big = el('b'); this.small = el('span'); this.skip = el('button', '', 'Skip'); this.skip.type = 'button'; this.skip.setAttribute('aria-label', 'Skip the first flight');
    this.skip.addEventListener('click', (e) => { e.stopPropagation(); this.skip.blur(); this.end(false); }); this.box.append(this.dots, this.big, this.small, this.skip); document.getElementById('hud').append(this.box);
  }
  // Asked before the bird joins a Realm: has this browser ever flown?
  get fresh() { return !keep.read('flown', 0) && (!!keep.read('first', 0) || (!teams().length && !Object.keys(keep.read('lessons', {})).length)); } // or left halfway through
  begin() { keep.write('first', 1); this.on = true; this.fish = this.not = null; this.look = this.held = 0; this.go(0); }
  get step() { return STEPS[this.n]; }
  go(n) { this.n = n; this.t = 0; this.turned = 0; this.yaw = this.game.bird.yaw; this.low = this.game.bird.pos.y; this.drawn = ''; }
  end(done) {
    const g = this.game; this.on = false; this.fish = null; this.box.hidden = true; document.body.classList.remove('guided'); this.glow(''); keep.write('flown', 1);
    if (!done) return void g.stageBegan(g.story.stage); g.fx.win(); g.cheer(); const s = g.story, left = s.stage.id === 'gift' ? s.stage.need - (s.s.gifts[g.net.me] || 0) : 0;
    g.hud.banner('You fly like a ponman!', left > 0 ? `${left === 1 ? 'One more fine fish' : `${left === 2 ? 'Two' : 'Three'} more fine fish`}, worth 3 or more, and she is yours. Sit still on a branch, and the river shows you what each fish is worth.` : 'Sit still on a branch, and the river shows you what each fish is worth.', 11);
    setTimeout(() => { if (g.state === 'play' && !g.net.together) g.toast('It is more fun together: Invite brings a friend to this river', '#9be7ff'); }, 14000);
  }
  glow(keys) { if (keys === this.lit) return; this.lit = keys; for (const b of document.querySelectorAll('#touch [data-action]')) b.classList.toggle('glow', keys.split(' ').includes(b.dataset.action)); }

  // Nothing over it: the houseboat drifts, and other boats and roots are only known near the bird.
  clear(f) { const g = this.game, H = g.world.houseboat, p = f.pos, y = U.uLevel.value; if (H && Math.hypot(H.g.position.x - p.x, H.g.position.z - p.z) < 14) return false; return g.bird.pos.distanceTo(p) > 14 || !(g.world.solid.open(p.clone().setY(y + 5), p.clone().setY(y + 0.1)) < 1); }
  // One good fish close by, not too deep. The bird that keeps the animals may bring one; a guest takes what is there.
  mark(dt) {
    const g = this.game, b = g.bird, C = g.creatures, top = U.uLevel.value, host = !g.net.guest, good = (f) => !f.absent && !f.school && !f.weak && !f.age && !f.big && !f.tame && VALUE[f.kind] === 3 && Math.hypot(f.pos.x - b.pos.x, f.pos.z - b.pos.z) < 70; this.look -= dt; this.held += dt;
    if (this.fish && C.fish.includes(this.fish) && good(this.fish) && (b.inWater || this.look > 0 || (this.held < 40 && this.clear(this.fish)))) { const f = this.fish; if (this.look <= 0) this.look = 0.5; if (host) { f.panic = 0; const low = Math.max(top - 0.9, terrainH(f.pos.x, f.pos.z) + 0.25); f.pos.y += (low - f.pos.y) * 0.05; } return; }
    if (this.fish && this.held >= 40) this.not = this.fish; this.fish = null; if (this.look > 0) return; this.look = 0.5; this.held = 0; // forty seconds on one fish are enough: try another
    let best = null, far = 1e9; for (const f of C.fish) if (f !== this.not && good(f) && f.pos.y > top - (host ? 3.5 : 2.2)) { const d = f.pos.distanceTo(b.pos); if (d < far && this.clear(f)) { far = d; best = f; } }
    if ((!best || far > 45) && host) { this.side = -(this.side || 1); const z = b.pos.z + (Math.cos(b.yaw) < 0 ? -1 : 1) * (20 + 8 * this.side), x = channelCenter(z) + channelHalf(z) * 0.25 * this.side; C.add('karimeen', z); const f = C.fish.at(-1); f.pos.set(x, Math.max(top - 0.9, terrainH(x, z) + 0.25), z); if (this.clear(f)) best = f; else C.fish.pop(); }
    this.fish = best;
  }
  // A beginner folds the wings too soon or too late. While the dive is held near the marked fish, the bird leans to it.
  lean(b, dt) {
    const f = this.fish; if (!f || b.perched || !(b.tucked || (b.inWater && this.wet < 1))) return; const x = f.pos.x - b.pos.x, z = f.pos.z - b.pos.z, y = b.pos.y - f.pos.y, d = Math.hypot(x, z); if (d > 11 || d < 0.05) return;
    const k = 1 - Math.exp(-6 * dt), v = Math.min(d / Math.max(y / Math.max(-b.vel.y, 5), 0.18), 12); b.vel.x += (x / d * v - b.vel.x) * k; b.vel.z += (z / d * v - b.vel.z) * k; if (b.inWater) b.vel.y += (-y * 5 - b.vel.y) * k;
    if (d > 0.6) { let t = Math.atan2(x, z) - b.yaw; t = Math.atan2(Math.sin(t), Math.cos(t)); if (Math.abs(t) < 1.9) b.yaw += t * k * 0.7; }
  }
  // With the fish for her, only her own stick or the nest will do: a twig beside it looks the same to a beginner.
  aim() { const g = this.game, t = g.perches.target, n = g.world.nest; if (this.on && this.step.id === 'home' && t && !(t.rail.spot && t.rail.spot.mate) && Math.hypot(t.at.x - n.x, t.at.z - n.z) < 14) g.perches.target = null; }
  points(b, pts) { if (!this.on || this.step.id !== 'dive' || b.inWater) return; const f = this.fish; if (f) pts.push({ at: f.pos.clone().setY(U.uLevel.value + 0.35), kind: 'bin', label: `Fish ${Math.round(f.pos.distanceTo(b.pos))} m`, color: '#ffd166' }); }

  update(dt) {
    if (!this.on) return; const g = this.game, b = g.bird, id = this.step.id, c = b.carrying && !b.carrying.litter ? b.carrying : null, show = g.state === 'play' && !b.netted && !b.floating; this.box.hidden = !show; document.body.classList.toggle('guided', show); if (!show) return this.glow('');
    this.t += dt; g.eagle.idle = Math.max(g.eagle.idle || 0, 60); let d = b.yaw - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw = b.yaw; if (!b.perched) this.turned += Math.abs(d); this.low = Math.min(this.low, b.pos.y);
    if (id === 'dive') this.mark(dt); this.wet = b.inWater && !c ? (this.wet || 0) + dt : 0; if (id === 'dive') this.lean(b, dt);
    if (id === 'home' && !c && g.feedT < 1) return this.end(true);
    const next = c ? (c.alive > 0 ? 4 : 5) : id === 'fly' ? (b.perched ? 0 : 1) : id === 'turn' ? (this.turned > 0.9 ? 2 : 1) : id === 'climb' ? (b.pos.y - this.low > 2.5 ? 3 : 2) : 3;
    if (next !== this.n) { const lost = next < this.n; if (!lost) g.fx.chirp(80); this.go(next); if (lost) this.gone = 6; } if (this.gone > 0) this.gone -= dt;
    this.draw();
  }
  draw() {
    const s = this.step, touch = this.game.input.touchSeen || this.game.pad.on, sat = this.game.bird.perched, late = this.t > LATE && !(this.wet > 0.9) ? s.late || '' : '', rise = this.wet > 0.9 && s.id === 'dive', up = rise || sat && this.n > 0 && !(s.id === 'land' && this.game.bird.whack > 0), key = rise ? (touch ? '▲' : '↑') : up ? (touch ? '▲' : 'Space') : touch ? (s.press === 'sit' && this.game.bird.goHome ? 'Home' : s.tap) : s.key, say = this.gone > 0 && s.id === 'dive' ? 'It got away. Here is another. ' : '', is = [s.id, touch, late, key, say, up, rise].join(); this.glow(up ? 'flap' : s.press);
    if (is === this.drawn) return; this.drawn = is; [...this.dots.children].forEach((e, i) => { e.className = i < this.n ? 'done' : i === this.n ? 'now' : ''; }); this.big.textContent = rise ? 'Missed? Come up for air' : s.big;
    this.small.replaceChildren(late && !up ? late : `${rise ? '' : say}${rise ? `Let go of ${touch ? '▼' : '↓'}, then ${touch ? 'tap' : 'press'}` : up ? (touch ? 'First fly off: tap' : 'First fly off: press') : s.do(touch)} `, ...(late && !up ? [] : [el('kbd', '', key)]));
  }
}
