// The year of one Realm. It begins with the monsoon, told here: win a mate, build, warm the eggs, feed the brood, and
// lead the young out before the river takes the nest. The three other seasons are in tales.js. One browser (the host) keeps it; the others
// are told. Losing is never the end: kingfishers simply lay again.
import { clamp, approach, lerp, rand, smoothstep } from './util.js';
import { U } from './materials.js';
import { TALES, Tasks, dice } from './tales.js';
import { VALUE, RUN_POINTS, BUILD_POINTS, WARM_POINTS, KEEPER_POINTS, grand } from './rules.js';

const SAFE = 16; // metres from the nest
const STAGES = TALES[0].stages = [
  { id: 'gift', name: 'Win a mate', need: 3, unit: 'fine fish', tell: 'Bring your mate three fine fish, worth 3 or more. She waits on the stick below the nest hole. The first of you to do it keeps the family this season.' },
  { id: 'nest', name: 'Build the nest', need: 8, unit: 'pieces', tell: 'Gather twigs and leaves, under the trees and on the water. Fly slowly through one to take it, then bring it into the nest.' },
  { id: 'eggs', name: 'Keep the eggs warm', need: 200, unit: 'warm', tell: 'Three eggs! Sit with them often, in turns. Eggs left cold too long will not hatch. And watch the grass for snakes.' },
  { id: 'chicks', name: 'Feed the angry young', need: 24, unit: 'points', tell: 'They are hungry, and hungry means angry! Every fish makes them grow, and well-fed young grow faster. Crabs swim over for them: meet them on the water, or at the wall.' },
  { id: 'flood', name: 'The river is rising', need: 3, unit: 'led out', tell: 'Go into the nest, then fly out slowly. A young one will follow you to a safe perch.' },
];
const HEAT = { full: 7, cool: 95, live: 0.4, cold: 25, fish: 0.2, mate: 60, rest: 45 }; // seconds to warm them through, seconds to lose it all, how warm they must be to grow, seconds stone cold before one is lost; how long the mate sits when called, and rests after
const HUNGER = { lasts: 110, angry: 0.35 }; // seconds a full meal lasts. Hungry young stop growing faster, but nobody ever loses what was fed
const FLOOD = { time: 260, high: 2.25 };

export class Story {
  constructor(game) { this.game = game; this.s = this.begin(); this.tasks = new Tasks(game); this.rain = this.shower = 0; this.keepT = 0; this.shown = -1; this.lead = null; }
  begin(season = 1, tale = 0) { return { v: 2, seed: Math.floor(Math.random() * 1e6), n: season, tale, done: 0, trees: 0, stage: 0, got: 0, gifts: {}, keeper: null, heat: 0, cold: 0, food: 0, eggs: 3, out: 0, t: 0, by: {}, rest: 0 }; }
  get tale() { return TALES[this.s.tale || 0]; }
  get stage() { return this.tale.stages[this.s.stage]; }
  get hatched() { return !this.s.tale && this.s.stage >= 3; }
  get nursery() { return !this.s.tale; } // is there a family in the nest this season
  get usual() { return [0, 0.1, -0.2, -1.1][this.s.tale || 0]; } // where the river stands
  get keeping() { return this.s.stage >= 1 && this.s.keeper === this.game.net.me; } // you keep the family
  get angry() { return this.stage.id === 'chicks' && this.s.food < HUNGER.angry; }
  get left() { return Math.max(this.s.eggs - this.s.out - (this.lead ? 1 : 0), 0); } // still in the nest
  load(s) { this.s = this.fit(s); this.shown = this.s.n * 10 + this.s.stage; }
  // Is this season further on than that one? A season only ever moves forward: by its number, by how often she laid, by stage, by time.
  ahead(a, b) { const k = (s) => [s.n || 1, s.again || 0, s.stage || 0, s.t || 0], A = k(a), B = k(b), i = A.findIndex((v, j) => v !== B[j]); return i >= 0 && A[i] > B[i] + (i === 3 ? 1 : 0); }
  // The line is back. What happened here while it was down counts, if nobody else took the season further.
  joined(theirs, code) { const mine = this.s, keep = theirs && this.of === code && this.ahead(mine, this.fit(theirs)); this.of = code; if (!keep) this.load(theirs || mine); return keep; }
  fit(s) { // a season from the server, a friend or this device, made whole
    if (!(s && Number.isInteger(s.stage) && s.stage >= 0 && s.stage < 5)) return this.begin();
    if (s.v !== 2) { const by = Object.entries(s.by || {}).sort((a, b) => b[1] - a[1])[0]; s = { ...s, v: 2, stage: Math.min(4, s.stage && s.stage + 1), got: s.stage === 2 ? s.got : 0, heat: 0.8, food: 0.7, built: s.stage > 0, keeper: s.stage && by ? by[0] : null, gifts: {} }; } // from before there was a nest to build
    return { ...this.begin(), ...s, tale: [1, 2, 3].includes(s.tale) ? s.tale : 0, done: s.done | 0, trees: clamp(s.trees | 0, 0, 40), got: Number(s.got) || 0, eggs: clamp(s.eggs | 0, 0, 3) || 3, by: s.by || {}, gifts: s.gifts || {} };
  }
  // a new Realm takes over the season this browser began alone
  mine(me) { const s = this.s, sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0); s.by = sum(s.by) ? { [me]: sum(s.by) } : {}; s.gifts = sum(s.gifts) ? { [me]: Math.max(...Object.values(s.gifts)) } : {}; if (s.keeper) s.keeper = me; }
  // how it stands, for the panel and the small buttons: a line, a few letters, and how full the bar is
  tell() {
    const s = this.s, st = this.stage, g = this.game, pc = (v) => `${Math.round(clamp(v, 0, 1) * 100)}%`; if (st.kind) return this.tasks.tell();
    if (st.id === 'gift') { const me = s.gifts[g.net.me] || 0, best = Object.entries(s.gifts).filter(([id]) => id !== g.net.me).sort((a, b) => b[1] - a[1])[0]; return { text: best ? `You ${me} · ${g.nameOf(best[0])} ${best[1]} of ${st.need}` : `${me} / ${st.need} ${st.unit}`, chip: `${me}/${st.need}`, full: me / st.need }; }
    if (st.id === 'eggs') return { text: `Heat ${pc(s.heat)} · hatching ${pc(s.got / st.need)}`, chip: pc(s.heat), full: s.got / st.need, warn: s.heat < HEAT.live };
    if (st.id === 'chicks') return { text: `Grown ${pc(s.got / st.need)} · ${this.angry ? 'hungry!' : 'well fed'}`, chip: pc(s.got / st.need), full: s.got / st.need, warn: this.angry };
    const got = st.id === 'flood' ? s.out : s.got, need = st.id === 'flood' ? s.eggs : st.need; return { text: `${Math.min(got, need)} / ${need} ${st.unit}`, chip: `${Math.min(got, need)}/${need}`, full: got / need };
  }
  share(keep) { const g = this.game; if (!g.net.guest) { g.net.send({ t: 's', s: this.s, keep }); if (keep) g.keepSeason(this.s); } }

  // something a bird did, on this browser or a friend's
  act(what, d = {}) { const g = this.game; if (this.keeping) d.kp = 1; g.net.act(what, d); this.happened(g.net.me, what, d, true); }
  happened(who, what, d, mine = false) {
    const g = this.game, name = mine ? 'You' : g.nameOf(who), s = this.s;
    if (what === 'spot') this.tasks.told(who, d, mine);
    else if (what === 'feed') g.fed(who, d, mine);
    else if (what === 'out') { this.lead = { who, t: 0 }; g.young.begin(g.world.nest); g.toast(mine ? 'A young one is following. Fly gently!' : `${name} is leading a young one out`, '#ffe08a'); g.fx.chirps(); }
    else if (what === 'back') { this.lead = null; g.young.end(); g.toast(mine ? 'Too fast! It turned back to the nest' : 'The young one turned back', '#ffd27a'); }
    else if (what === 'safe') { this.lead = null; g.young.end(); g.toast(mine ? 'First flight! It is safe with you  +15' : `${name} brought a young one to safety  +15`, '#9be7ff'); g.fx.win(); g.cheer(); }
    else if (what === 'twig') g.twigs.pick(d.id);
    else if (what === 'build') { g.fx.clack(); g.toast(mine ? `You lay it in place. +${BUILD_POINTS + (d.kp ? KEEPER_POINTS : 0)}` : `${name} brought a ${d.k === 'leaf' ? 'leaf' : 'twig'} for the nest`, '#b6f09c'); }
    else if (what === 'callin') { if (mine || g.home.here) g.fx.whistle(1.12); g.toast(mine ? 'She answers, and comes in to sit with you' : `${name} called your mate in to the nest`, '#ff9ec4'); }
    else if (what === 'tuck') { if (mine && d.own && s.heat < 0.995) g.fx.chirp(0); }
    else if (what === 'warm') g.toast(mine ? `The eggs are warm under you. +${WARM_POINTS + (d.kp ? KEEPER_POINTS : 0)}` : `${name} is keeping the eggs warm`, '#ffd9a0');
    else if (what === 'crab' && !mine) g.toast(`${name} struck a crab!`, '#ffe08a');
    else if (what === 'snake' && !mine) g.toast(`${name} pecked the snake!`, '#ffe08a');
    else if (what === 'mark') { if (g.deep.open(d, who)) { g.toast(mine ? 'Chemmeen spotted! Your Realm can see the place' : `Chemmeen spotted by ${name}!`, '#ffb98a'); if (!mine) g.fx.chirp(80); } }
    else if (what === 'prawn') { g.deep.take(d.k, d.i); if (!mine) g.toast(`${name} brought up a chemmeen!`, '#ffe08a'); }
    else if (what === 'hurt' && !mine) g.toast(`${name} is hurt. A fish left on the bridge would help`, '#ffd27a');
    else if (what === 'shelve') g.toast(mine ? 'You leave it on the bridge for a friend' : `${name} left a ${(g.fishName(d.k) || 'fish').toLowerCase()} on the bridge`, '#b6f09c');
    else if (what === 'unshelve' && !mine) g.toast(`${name} took a fish from the bridge`, '#b6f09c');
    else if (what === 'steal') { g.fishers.taken(d.m); if (!mine) g.toast(`${name} stole from the fisherman!`, '#ffe08a'); }
    else if (what === 'trap' && !mine) { g.fx.alarm(); g.toast(`${name} is caught in a net! Sit on the pole beside them and bite`, '#ff9a8a'); }
    else if (what === 'cut') { if (d.who === g.net.me) g.freed(name); else g.toast(mine ? `You bit ${g.nameOf(d.who)} free!` : `${name} bit ${g.nameOf(d.who)} free`, '#9be7ff'); if (mine) g.fx.win(); }
    else if (what === 'gnaw') g.farm.gnawed(d, mine);
    else if (what === 'open') { if (s.ran === s.n || g.farm.free === s.n) return; g.farm.opened(); if (mine) g.fx.win(); if (!(mine && g.lesson('spawn'))) g.toast(`${mine ? 'You' : name} opened the trap. They are through! +${RUN_POINTS}`, '#9be7ff'); }
    else if (what === 'grew') { if (Number.isFinite(d.n)) this.grew(clamp(Math.round(d.n), 0, 100), !!d.well); }
    else if (what === 'took') { if (['cold', 'snake', 'crab', 'saved'].includes(d.how)) this.took(d.how, clamp(d.left | 0, 0, 3)); }
    else if (what === 'lost' && !mine) g.toast(`Nobody reached ${name} in time`, '#ff9a8a');
    if (g.net.guest) return; // the host does the sums
    if (what === 'spot') return this.tasks.count(d);
    if (what === 'open') { s.ran = s.n; return this.share(true); }
    if (what === 'shelve') { s.shelf = [...(s.shelf || []), [d.k, clamp(Number(d.w) || 0, 0, 3)]].slice(0, 5); return this.share(true); }
    if (what === 'unshelve') { const L = [...(s.shelf || [])], at = L.findIndex((q) => q[0] === d.k && q[1] === d.w), i = at < 0 ? L.findIndex((q) => q[0] === d.k) : at; if (i >= 0) L.splice(i, 1); s.shelf = L; return this.share(true); }
    if (what === 'callin') { if (this.stage.id !== 'gift' && !(s.sit > 0) && !(s.tired > 0)) { s.sit = HEAT.mate; this.share(true); } return; }
    if (what === 'tuck') { if (this.stage.id === 'eggs' && g.wall - (this.tuckAt ?? -99) > 11) { this.tuckAt = g.wall; s.heat = Math.min(1, s.heat + 0.05); s.got += 2; } return; } // turned eggs warm evenly
    if (what === 'build') { if (this.stage.id === 'nest' && ++s.got >= this.stage.need) this.next(); return this.share(true); }
    if (what === 'feed' && d.young && !d.weak) return; // too small to fill anybody
    if (what === 'feed') {
      const st = this.stage.id; if (d.weak) { if (st === 'gift') s.gifts[who] = Math.max(0, (s.gifts[who] || 0) - 1); else if (st === 'chicks') s.got = Math.max(0, s.got - 1); return this.share(true); } // she counts it against you
      s.by[who] = (s.by[who] || 0) + 1; if (this.stage.kind === 'feed') { s.got += VALUE[d.k] || 1; if (s.got >= this.stage.need) this.next(); }
      if (st === 'gift' && grand(d)) { s.gifts[who] = (s.gifts[who] || 0) + 1; if (s.gifts[who] >= this.stage.need) { s.keeper = who; this.next(); } }
      if (st === 'eggs') { s.heat = Math.min(1, s.heat + HEAT.fish); s.got += 8; } // a fed mate sits tighter
      if (st === 'chicks') { const v = VALUE[d.k] || 1, well = s.food >= HUNGER.angry; s.food = Math.min(1, s.food + 0.25 + v * 0.1); s.got += v + 1 + (well ? 1 : 0); const grown = Math.min(100, Math.round(s.got / this.stage.need * 100)); if (s.got >= this.stage.need) this.next(); else { this.grew(grown, well); g.net.send({ t: 'a', a: 'grew', d: { n: grown, well } }); } }
      return this.share(true);
    }
    if (what === 'safe') { s.out++; if (s.out >= s.eggs) this.finish(); this.share(true); }
    if (what === 'snake' && !mine) { const q = g.creatures.snakes.list[d.i]; if (q) g.creatures.snakes.hit(q, g); }
    if (what === 'crab' || what === 'peck') { const c = g.creatures.crabs.list[d.i]; if (c && c.raider && who !== g.net.me) g.creatures.crabs.hit(c, g); }
  }
  next() {
    const s = this.s; if (s.tale) { if (s.stage >= 4) return this.finish(); Object.assign(s, { stage: s.stage + 1, got: 0, done: 0, t: 0 }); if (this.stage.what === 'seed') s.from = (s.trees || 0) % 40; return this.game.net.act('step', { to: s.stage }); }
    if (this.stage.id === 'nest') s.built = true; s.stage += s.stage === 0 && s.built ? 2 : 1; s.got = 0; s.t = 0; s.cold = 0; this.crabT = 14;
    if (this.stage.id === 'eggs') s.heat = 0.85; if (this.stage.id === 'chicks') s.food = 0.7; this.game.net.act('step', { to: s.stage });
  }
  grew(n, well) { this.game.toast(`The young are ${n}% grown.${well ? ' Well fed, they grow faster!' : ''}`, '#b6f09c'); }
  // what every bird of the Realm sees and hears when an egg or a young one is lost, or nearly
  took(how, left) {
    const g = this.game, more = left === 1 ? ' One egg is left' : left > 1 ? ` ${left} eggs are left` : ''; if (how === 'saved') g.fx.alarm(); else g.fx.eggLost(); g.shake = 0.8;
    g.toast({ cold: `An egg went cold and will not hatch.${more}`, snake: `The snake swallowed an egg!${more}`, crab: 'A crab took a young one!', saved: 'Your mate threw the crab off the last young one! Stay close to them' }[how] || '', how === 'saved' ? '#ffd27a' : '#ff9a8a');
    if (left <= 0 && how !== 'saved') g.toast('All the eggs are lost. But she is still here: bring her one more fine fish, and she will lay again.', '#ffe0b0');
  }
  // cause: 'cold', or nothing when an animal took it
  loseEgg(cause) {
    const s = this.s, st = this.stage.id, cold = cause === 'cold' && st === 'eggs'; if (st !== 'eggs' && st !== 'chicks') return;
    // Once they have hatched there is no way back to eggs: the mate never gives up the last young one, but the fright makes it hungry.
    const how = cold ? 'cold' : st === 'eggs' ? 'snake' : s.eggs > 1 ? 'crab' : 'saved'; if (how === 'saved') s.food *= 0.5; else s.eggs--; // the fright makes them hungry
    this.took(how, s.eggs); this.game.net.send({ t: 'a', a: 'took', d: { how, left: s.eggs } });
    if (s.eggs <= 0) { Object.assign(s, { stage: 0, again: (s.again || 0) + 1, got: 0, eggs: 3, t: 0, gifts: s.keeper ? { [s.keeper]: 2 } : {}, keeper: null }); }
    this.share(true);
  }
  // One season ends and the next one has another story.
  finish() { const s = this.s, g = this.game, tale = s.tale || 0, d = { n: s.n, tale, young: s.out, by: { ...s.by } }; g.net.act('season', { young: s.out }); g.seasonDone(d); g.net.send({ t: 'a', a: 'done', d }); const n = s.n + 1, shelf = s.shelf || [], trees = s.trees || 0; Object.keys(s).forEach((k) => delete s[k]); Object.assign(s, this.begin(n, (tale + 1) % TALES.length), { rest: 45, shelf, trees }); this.share(true); }

  // Lightning: rare, and only in real rain. It follows from the season's clock, so the whole Realm sees the same one.
  bolt() {
    const s = this.s, w = Math.floor(s.t / 60), id = s.stage * 1000 + w; if (id === this.struck || this.rain < 0.3 || s.t < w * 60 + 8 + 44 * dice(s.n, s.stage, w + 900)) return null;
    this.struck = id; return dice(s.n, s.stage, w + 1300) < (this.stage.id === 'flood' ? 0.4 : 0.16) ? { far: 0.35 + 0.65 * dice(s.n, s.stage, w + 1700) } : null;
  }
  // the river's height and the rain follow from the stage, so nobody needs to send them
  weather(dt) {
    const s = this.s, u4 = this.stage, part = clamp(s.got / (u4.need || 1), 0, 1), T = s.tale || 0, storm = u4.id === 'storm'; this.look(dt, T, u4, part);
    if (T) { // clear days after the rain, still ones in the mist, and none at all in the dry months until the storm
      const w = Math.floor(s.t / 150), u = s.t / 150 - w, light = T === 1 && dice(s.n, s.stage, w) < 0.3 ? smoothstep(0.1, 0.3, u) * (1 - smoothstep(0.6, 0.9, u)) * 0.2 : 0; this.shower = 0; this.rain = approach(this.rain, storm ? 0.12 + 0.8 * part : light, 0.25, dt); U.uRain.value = this.rain; U.uLevel.value = approach(U.uLevel.value, storm ? lerp(this.usual, 0, part) : this.usual, 0.12, dt); return;
    }
    const k = clamp(s.t / FLOOD.time, 0, 1), st = this.stage.id, shower = st === 'nest' || st === 'eggs' ? clamp(Math.sin(s.t * 0.045 - 1) * 1.6 - 0.5, 0, 0.55) : st === 'chicks' ? clamp(Math.sin(s.t * 0.035 - 1.2) * 1.8 - 0.4, 0, 0.8) : 0;
    // Besides the big showers there is a light, quiet rain now and then. It never starts the fish run.
    this.shower = approach(this.shower, st === 'flood' ? 1 : shower, 0.35, dt); const w = Math.floor(s.t / 140), u = s.t / 140 - w, light = dice(s.n, s.stage, w) < 0.45 ? smoothstep(0.08, 0.3, u) * (1 - smoothstep(0.68, 0.92, u)) * (0.14 + 0.18 * dice(s.n, s.stage, w + 500)) : 0;
    this.rain = approach(this.rain, st === 'flood' ? lerp(0.75, 1, k) : Math.max(shower, light), 0.35, dt); U.uRain.value = this.rain; const target = st === 'flood' ? 0.35 + (FLOOD.high - 0.35) * k : st === 'chicks' ? 0.3 * clamp(s.got / this.stage.need, 0, 1) : 0;
    U.uLevel.value = approach(U.uLevel.value, target, st === 'flood' ? 0.5 : 0.12, dt);
  }
  // Mist, dry grass and flowering trees. The mist is thickest at sunrise and thin at noon.
  look(dt, T, st, part) {
    const day = this.game.dayT, dawn = Math.max(1 - smoothstep(0.1, 0.26, day), smoothstep(0.9, 0.99, day)), mist = T === 2 ? (st.id === 'sun' ? lerp(0.030, 0.004, part) : st.id === 'vee' ? 0.004 : st.id === 'voices' ? 0.016 + 0.012 * dawn : 0.005 + 0.016 * dawn) : T === 1 ? 0.004 * dawn : 0;
    this.now = this.now === undefined ? 1 : 0; const go = (u, to, k) => { u.value = this.now ? to : approach(u.value, to, k, dt); }; go(U.uMist, mist * (1 - 0.6 * this.rain), 0.35); go(U.uDry, T === 3 ? 1 - (st.id === 'storm' ? 0.3 * part : 0) : T === 2 ? 0.3 : 0, 0.2);
  }
  update(dt) {
    const g = this.game, s = this.s, b = g.bird; s.t += dt; if (s.rest > 0) s.rest -= dt; this.weather(dt); this.tasks.update(dt);
    if (this.shown !== s.n * 10 + s.stage) { this.shown = s.n * 10 + s.stage; g.stageBegan(this.stage); }
    // leading a young one out
    const st = this.stage.id;
    if (st === 'flood' && !this.lead && b.leftNest && this.left > 0 && !b.carrying) this.act('out'); b.leftNest = false;
    if (this.lead) {
      this.lead.t += dt; const mine = this.lead.who === g.net.me, leader = mine ? b : g.friends.get(this.lead.who); if (!leader) { this.lead = null; g.young.end(); } else {
        const ok = g.young.lead(dt, leader, U.uLevel.value), far = Math.hypot(leader.pos.x - g.world.nest.x, leader.pos.z - g.world.nest.z);
        if (mine && this.lead.t > 1.5) { if (!ok) this.act('back'); else if (b.perched && b.perched.kind !== 'nest' && far > SAFE && g.young.lag < 1.2 && b.pos.y > U.uLevel.value + 0.5) this.act('safe'); }
      }
    }
    if (s.keeper !== this.keeperSeen) { const first = this.keeperSeen === undefined; this.keeperSeen = s.keeper; if (s.keeper && s.stage >= 1 && !first) g.toast(s.keeper === g.net.me ? `You keep the family this season: +${KEEPER_POINTS} for every fish, twig and warm visit` : `${g.nameOf(s.keeper)} keeps the family this season. Help them!`, '#ffd9a0'); g.hud.team(g); }
    // sitting on the eggs
    const home = b.perched && b.perched.kind === 'nest'; if (!home || b.perched.door || st !== 'eggs') { this.sat = 0; } else { if (!this.sat) this.found = s.heat; this.sat += dt; if (this.sat > 3 && this.sat - dt <= 3 && this.found < 0.8 && g.wall - (this.warmT ?? -99) > 26) { this.warmT = g.wall; this.act('warm'); } }
    const cry = this.angry ? 2 : st === 'eggs' && s.heat < HEAT.live ? 1 : 0; if (cry !== this.cry) { this.cry = cry; if (cry && g.state !== 'title') { g.toast(cry === 2 ? 'The young are hungry, and very angry!' : s.eggs === 1 ? 'The last egg is getting cold! Someone must sit with it' : 'The eggs are getting cold! Someone must sit with them', '#ff9a8a'); g.fx.alarm(); } }
    if (cry === 2 && b.pos.distanceTo(g.world.nest) < 30 && (this.cryT = (this.cryT || 0) - dt) <= 0) { this.cryT = home ? 1.1 : 2.6; g.fx.chirps(); }
    const sitting = s.sit > 0; if (sitting !== this.sitSeen) { if (this.sitSeen && st !== 'gift' && (home || st === 'eggs')) g.toast(st === 'eggs' ? 'She goes out to stretch her wings. The eggs are yours now' : 'She goes out to fish', '#ffd9a0'); this.sitSeen = sitting; }
    if (g.net.guest) return;
    // ---- only the host from here
    if (s.sit > 0) { s.sit -= dt; if (s.sit <= 0) { s.sit = 0; s.tired = HEAT.rest; this.share(false); } } else if (s.tired > 0) s.tired = Math.max(0, s.tired - dt);
    if (st === 'eggs') {
      const n = g.flock.filter((q) => q.perched && q.perched.kind === 'nest' && !q.perched.door).length + (s.sit > 0 ? 1 : 0); s.heat = clamp(s.heat + (n ? dt / HEAT.full * (1 + (n - 1) * 0.4) : -dt / HEAT.cool * (1 + this.rain * 0.6)), 0, 1); if (s.heat > HEAT.live) s.got += dt;
      s.cold = s.heat > 0 ? 0 : s.cold + dt; if (s.cold > HEAT.cold) { s.cold = 0; s.heat = 0.25; this.loseEgg('cold'); } else if (s.got >= this.stage.need) { this.next(); this.share(true); }
    }
    if (st === 'chicks') { s.food = Math.max(0, s.food - dt / HUNGER.lasts); }
    if (s.keeper && s.stage >= 1 && !g.flock.some((q) => q.id === s.keeper)) { if ((this.gone = (this.gone || 0) + dt) > 60) { this.gone = 0; s.keeper = g.flock.map((q) => q.id).sort((p, q) => (s.by[q] || 0) - (s.by[p] || 0))[0]; this.share(true); } } else this.gone = 0; // the family cannot wait for someone who flew home
    const foe = st === 'eggs' ? g.creatures.snakes : g.creatures.crabs, on = st === 'eggs' || st === 'chicks'; // snakes for eggs, crabs for the young
    this.crabT = (this.crabT ?? 14) - dt;
    if (on && s.rest <= 0 && this.crabT <= 0) { const n = Math.min(1 + Math.floor(g.flock.length / 2) + (st === 'chicks' && Math.random() < 0.4 ? 1 : 0), st === 'eggs' ? 2 : 3); if (foe.climbers.length < n && foe.raid(1)) g.raidNews(st === 'eggs' ? 'snake' : 'crab'); this.crabT = foe.climbers.length < n ? rand(4, 9) : rand(34, 55); }
    if (st === 'flood' && s.t > FLOOD.time + 25 && !this.lead) { g.toast('Your mate led the last ones out', '#ffe08a'); g.net.send({ t: 'a', a: 'mate', d: {} }); this.finish(); }
    if ((this.keepT += dt) > 3) { this.keepT = 0; if (g.net.together) this.share(false); /* alone, there is nobody to tell */ if ((this.saves = (this.saves || 0) + 1) % 10 === 0) this.share(true); }
  }
}
