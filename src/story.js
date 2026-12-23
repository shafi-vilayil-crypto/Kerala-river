// One monsoon season, over and over, for one team: win a mate, guard the eggs, feed the brood, and
// lead the young out before the river takes the nest. One browser (the host) keeps it; the others
// are told. Losing is never the end: kingfishers simply lay again.
import { clamp, approach, lerp, rand } from './util.js';
import { U } from './materials.js';
import { VALUE, RUN_POINTS } from './rules.js';

const SAFE = 16; // metres from the nest
export const STAGES = [
  { id: 'gift', name: 'Win a mate', need: 3, unit: 'gifts', tell: 'Bring three fish to your mate. She waits on the stick below the nest hole.' },
  { id: 'eggs', name: 'Guard the eggs', need: 4, unit: 'meals', tell: 'Three eggs! Rat snakes cross the grass for them. Peck a snake twice: far out it bites back, at the wall it may dart for the eggs.' },
  { id: 'chicks', name: 'Feed the young', need: 24, unit: 'points', tell: 'They have hatched, and they are hungry. Big fish fill them faster. Crabs swim over and climb up: meet them on the water, or at the wall.' },
  { id: 'flood', name: 'The river is rising', need: 3, unit: 'led out', tell: 'Go into the nest, then fly out slowly. A young one will follow you to a safe perch.' },
];
const FLOOD = { time: 260, high: 2.25 };

export class Story {
  constructor(game) { this.game = game; this.s = this.begin(); this.rain = 0; this.keepT = 0; this.shown = -1; this.lead = null; }
  begin(season = 1) { return { n: season, stage: 0, got: 0, eggs: 3, out: 0, t: 0, by: {}, rest: 0 }; }
  get stage() { return STAGES[this.s.stage]; }
  marked(bed) { return !!(this.s.beds && this.s.beds[bed]); }
  get hatched() { return this.s.stage >= 2; }
  get left() { return Math.max(this.s.eggs - this.s.out - (this.lead ? 1 : 0), 0); } // still in the nest
  load(s) {
    const ok = s && Number.isInteger(s.stage) && s.stage >= 0 && s.stage < 4; this.s = ok ? { ...this.begin(), ...s, eggs: clamp(s.eggs | 0, 0, 3), by: s.by || {} } : this.begin(); if (this.s.eggs === 0) this.s.eggs = 3; this.shown = this.s.stage;
  }
  share(keep) { const g = this.game; if (!g.net.guest) { g.net.send({ t: 's', s: this.s, keep }); if (keep) g.keepSeason(this.s); } }

  // something a bird did, on this browser or a friend's
  act(what, d = {}) { const g = this.game; g.net.act(what, d); this.happened(g.net.me, what, d, true); }
  happened(who, what, d, mine = false) {
    const g = this.game, name = mine ? 'You' : g.nameOf(who), s = this.s;
    if (what === 'feed') g.fed(who, d, mine);
    else if (what === 'out') { this.lead = { who, t: 0 }; g.young.begin(g.world.nest); g.toast(mine ? 'A young one is following. Fly gently!' : `${name} is leading a young one out`, '#ffe08a'); g.fx.chirps(); }
    else if (what === 'back') { this.lead = null; g.young.end(); g.toast(mine ? 'Too fast! It turned back to the nest' : 'The young one turned back', '#ffd27a'); }
    else if (what === 'safe') { this.lead = null; g.young.end(); g.toast(mine ? 'First flight! It is safe with you  +15' : `${name} brought a young one to safety  +15`, '#9be7ff'); g.fx.win(); g.cheer(); }
    else if (what === 'crab' && !mine) g.toast(`${name} struck a crab!`, '#ffe08a');
    else if (what === 'snake' && !mine) g.toast(`${name} pecked the snake!`, '#ffe08a');
    else if (what === 'mark') g.toast(mine ? 'Chemmeen! The place is marked for your team' : `${name} found chemmeen, and marked the place`, '#9be7ff');
    else if (what === 'prawn') { g.deep.take(d.b, d.i); if (!mine) g.toast(`${name} brought up a chemmeen!`, '#ffe08a'); }
    else if (what === 'hurt' && !mine) g.toast(`${name} is hurt. A fish left on the bridge would help`, '#ffd27a');
    else if (what === 'shelve') g.toast(mine ? 'You leave it on the bridge for a friend' : `${name} left a ${(g.fishName(d.k) || 'fish').toLowerCase()} on the bridge`, '#b6f09c');
    else if (what === 'unshelve' && !mine) g.toast(`${name} took a fish from the bridge`, '#b6f09c');
    else if (what === 'steal') { g.fishers.taken(d.m); if (!mine) g.toast(`${name} stole from the fisherman!`, '#ffe08a'); }
    else if (what === 'trap' && !mine) { g.fx.alarm(); g.toast(`${name} is caught in a net! Sit on the pole beside them and bite`, '#ff9a8a'); }
    else if (what === 'cut') { if (d.who === g.net.me) g.freed(name); else g.toast(mine ? `You bit ${g.nameOf(d.who)} free!` : `${name} bit ${g.nameOf(d.who)} free`, '#9be7ff'); if (mine) g.fx.win(); }
    else if (what === 'gnaw') g.farm.gnawed(d, mine);
    else if (what === 'open') { if (s.ran === s.n || g.farm.free === s.n) return; g.farm.opened(); if (mine) g.fx.win(); if (!(mine && g.lesson('spawn'))) g.toast(`${mine ? 'You' : name} opened the trap. They are through! +${RUN_POINTS}`, '#9be7ff'); }
    else if (what === 'lost' && !mine) g.toast(`Nobody reached ${name} in time`, '#ff9a8a');
    if (g.net.guest) return; // the host does the sums
    if (what === 'open') { s.ran = s.n; return this.share(true); }
    if (what === 'mark') { s.beds = { ...(s.beds || {}), [d.b]: who }; return this.share(true); }
    if (what === 'shelve') { s.shelf = [...(s.shelf || []), [d.k, d.w ? 1 : 0]].slice(0, 5); return this.share(true); }
    if (what === 'unshelve') { const L = [...(s.shelf || [])], i = L.findIndex((q) => q[0] === d.k); if (i >= 0) L.splice(i, 1); s.shelf = L; return this.share(true); }
    if (what === 'feed' && d.weak) { if (this.stage.id !== 'flood') s.got = Math.max(0, s.got - 1); return this.share(true); } // she counts it against you
    if (what === 'feed') { s.by[who] = (s.by[who] || 0) + 1; const st = this.stage; if (st.id === 'flood') return; s.got += st.id === 'chicks' ? VALUE[d.k] || 1 : 1; if (s.got >= st.need) this.next(); this.share(true); }
    if (what === 'safe') { s.out++; if (s.out >= s.eggs) this.finish(); this.share(true); }
    if (what === 'snake' && !mine) { const q = g.creatures.snakes.list[d.i]; if (q) g.creatures.snakes.hit(q, g); }
    if (what === 'crab' || what === 'peck') { const c = g.creatures.crabs.list[d.i]; if (c && c.raider && who !== g.net.me) g.creatures.crabs.hit(c, g); }
  }
  next() { const s = this.s; s.stage++; s.got = 0; s.t = 0; this.crabT = 14; }
  loseEgg() {
    const s = this.s; if (s.stage < 1 || s.stage > 2) return; s.eggs--; this.game.fx.eggLost(); this.game.shake = 0.8; this.game.toast(s.stage === 1 ? 'The snake swallowed an egg!' : 'A crab took a young one!', '#ff9a8a');
    if (s.eggs <= 0) { Object.assign(s, { stage: 0, got: 1, eggs: 3, t: 0 }); this.game.toast('The nest is quiet. But the rains have only begun, and she is still here.', '#ffe0b0'); }
    this.share(true);
  }
  finish() { const s = this.s, g = this.game; g.net.act('season', { young: s.out }); g.seasonDone({ n: s.n, young: s.out, by: { ...s.by } }); g.net.send({ t: 'a', a: 'done', d: { n: s.n, young: s.out, by: s.by } }); const n = s.n + 1, shelf = s.shelf || []; Object.keys(s).forEach((k) => delete s[k]); Object.assign(s, this.begin(n), { rest: 45, shelf }); this.share(true); }

  // the river's height and the rain follow from the stage, so nobody needs to send them
  weather(dt) {
    const s = this.s, k = clamp(s.t / FLOOD.time, 0, 1), st = this.stage.id, shower = st === 'eggs' ? clamp(Math.sin(s.t * 0.045 - 1) * 1.6 - 0.5, 0, 0.55) : st === 'chicks' ? clamp(Math.sin(s.t * 0.035 - 1.2) * 1.8 - 0.4, 0, 0.8) : 0;
    this.rain = approach(this.rain, st === 'flood' ? lerp(0.75, 1, k) : shower, 0.35, dt); U.uRain.value = this.rain; const target = st === 'flood' ? 0.35 + (FLOOD.high - 0.35) * k : st === 'chicks' ? 0.3 * clamp(s.got / this.stage.need, 0, 1) : 0;
    U.uLevel.value = approach(U.uLevel.value, target, st === 'flood' ? 0.5 : 0.12, dt);
  }
  update(dt) {
    const g = this.game, s = this.s, b = g.bird; s.t += dt; if (s.rest > 0) s.rest -= dt; this.weather(dt);
    if (this.shown !== s.stage) { this.shown = s.stage; g.stageBegan(this.stage); }
    // leading a young one out
    const st = this.stage.id;
    if (st === 'flood' && !this.lead && b.leftNest && this.left > 0 && !b.carrying) this.act('out'); b.leftNest = false;
    if (this.lead) {
      this.lead.t += dt; const mine = this.lead.who === g.net.me, leader = mine ? b : g.friends.get(this.lead.who); if (!leader) { this.lead = null; g.young.end(); } else {
        const ok = g.young.lead(dt, leader, U.uLevel.value), far = Math.hypot(leader.pos.x - g.world.nest.x, leader.pos.z - g.world.nest.z);
        if (mine && this.lead.t > 1.5) { if (!ok) this.act('back'); else if (b.perched && b.perched.kind !== 'nest' && far > SAFE && g.young.lag < 1.2 && b.pos.y > U.uLevel.value + 0.5) this.act('safe'); }
      }
    }
    if (g.net.guest) return;
    // ---- only the host from here
    const foe = st === 'eggs' ? g.creatures.snakes : g.creatures.crabs, on = st === 'eggs' || st === 'chicks'; // snakes for eggs, crabs for the young
    this.crabT = (this.crabT ?? 14) - dt;
    if (on && s.rest <= 0 && this.crabT <= 0) { const n = Math.min(1 + Math.floor(g.flock.length / 2) + (st === 'chicks' && Math.random() < 0.4 ? 1 : 0), st === 'eggs' ? 2 : 3); if (foe.climbers.length < n && foe.raid(1)) g.raidNews(st === 'eggs' ? 'snake' : 'crab'); this.crabT = foe.climbers.length < n ? rand(4, 9) : rand(34, 55); }
    if (st === 'flood' && s.t > FLOOD.time + 25 && !this.lead) { g.toast('Your mate led the last ones out', '#ffe08a'); g.net.send({ t: 'a', a: 'mate', d: {} }); this.finish(); }
    if ((this.keepT += dt) > 3) { this.keepT = 0; this.share(false); if ((this.saves = (this.saves || 0) + 1) % 10 === 0) this.share(true); }
  }
}
