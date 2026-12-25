// Boot, game loop and cameras. Start reading here. How a frame is drawn is in render.js.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { clamp, lerp, approach, rand, smoothstep, turnTo } from './util.js';
import { Input } from './input.js';
import { AudioFx } from './audio.js';
import { HUD } from './hud.js';
import { Water } from './water.js';
import { Particles } from './particles.js';
import { World, terrainH, groundH, dayLabel } from './world.js';
import { Bird } from './bird.js';
import { Creatures } from './creatures.js';
import { U } from './materials.js';
import { Pipeline, LEVELS } from './render.js';
import { APP } from './device.js';
import { breath, device, firstQuality, keepQuality, pace, twins, warm, warmNest } from './ready.js';
import { loadAssets, sharpen } from './assets.js';
import { Net, keep } from './net.js';
import { door } from './door.js';
import { Story } from './story.js';
import { Spots } from './spots.js';
import { Friend, Mate, Fledgling, pack, COLORS } from './friends.js';
import { Journal } from './journal.js';
import { Litter, NAMES } from './litter.js';
import { points, today, zoneOf, fishShare, WORKS, LITTER_POINTS, FREE_POINTS, STEAL_POINTS, SPAWN_POINTS, SPAWN_REST, SMALL_COST, crash, KEEPER_POINTS, levelName, levelOf, grand, toughAt } from './rules.js';
import { gorge, reach, channelCenter, channelHalf } from './river.js';
import { nearestPlace, UPPER, STRETCHES } from './places.js';
import { Stretch } from './upper.js';
import { CALLS } from './calls.js';
import { NestLife } from './nestlife.js';
import { Voice } from './voice.js';
import { fresh } from './fresh.js';
import { Words } from './words.js';
import { Perches } from './perches.js';
import { Skill } from './skill.js';
import { Eyes, VIEWS, VIEW_TOLD } from './view.js';
import { Pad } from './pad.js';
import { First } from './first.js';
import { Stars } from './stars.js';
import { Phone } from './phone.js';
import { Hyacinth } from './hyacinth.js';
import { Wind } from './wind.js';
import { Deep } from './deep.js';
import { Fishers } from './fishers.js';
import { updateHouseboat } from './kerala.js';
import { Eagle } from './eagle.js';
import { Rival } from './rival.js';
import { Chakara } from './chakara.js';
import { Cormorants, NEWS } from './cormorant.js';
import { nearWorks } from './airsound.js';
import { Farm } from './farm.js';
import { Twigs } from './twigs.js';
import { Outfalls } from './factory.js';

// Said once, the first time it happens to you.
const LESSONS = {
  fine: ['Fine flying!', 'Slip through a narrow gap at speed and touch nothing: 1 to 5 points. The tighter and faster, the more. A hard crash costs strength and points.'],
  build: ['A piece for the nest', 'Take it home into the nest hole. Real kingfishers lay on bare earth and old fish bones. In your Realm you make it softer, together.'],
  bag: ['Caught in a plastic bag', 'Under water a bag looks like light. Birds, turtles and fish swim into them, and many never get out.'],
  sick: ['This fish had swallowed plastic', 'Fish take small pieces for food. It fills them, and then it is in whoever eats them, bird or human.'],
  weeds: ['Water hyacinth, കുളവാഴ', 'Sewage and fertiliser feed it. It shuts out the light, and its rot uses up the air in the water. Dives here are short and dark.'],
  weak: ['This fish is starved of air', 'It would feed nobody. Carry it to open water and let it go, and it will recover.'],
  ripe: ['She is full of eggs', 'Do not take her home. Carry her to the shallows by the bank, marked for you, and let her go. Her young will fill the river.'],
  young: ['Too small', 'This one has never had young of its own. Let it go, and it costs nothing. Eat it or bring it home, and you lose points.'],
  prawn: ['Chemmeen spotted!', 'Lucky! Your whole Realm can see the place now. They will not stay long, and they flick away from a slow bird: fold your wings and dive.'],
  eagle: ['That whistle is an eagle', 'It hunts birds that stay high in the open sky. Get below the treetops, sit in a tree, or dive. With a fish in your bill, keep well away from it.'],
  snake: ['A rat snake, after the eggs', 'It takes two pecks. Meet it out in the grass and the eggs are safe, but it bites back hard. Wait at the wall and it hardly hurts you, but it may dart for the nest.'],
  crab: ['A mud crab, after the young', 'Strike it on the water and one blow is enough, but it pinches hard. On the wall it hardly hurts you, but it may cling on and hurry for the nest.'],
  float: ['A kingfisher cannot swim for long', 'The river soaks your feathers and takes your strength. Flap to get out! The weaker you are, the more flaps it takes.'],
  nets: ['Floats in a row: a fishing net', 'Do not dive there! A bird caught in the cords cannot get out by itself. Only a friend can bite it free.'],
  fisher: ['A fisherman and his catch', 'His basket is behind his back. He has a family to feed, and a slingshot. Go when he looks away, or let a friend draw his eye.'],
  rock: ['You hit a rock', 'You are slower now, and your breath is shorter. Eat a fish on a perch to get your strength back, or let a friend leave one on the bridge.'],
  light: ['Light on the water again', 'With the weeds gone, air returns and the fish grow strong. Keep the water clean and they stay away longer.'],
  board: ['ഇവിടെ മീൻ പിടിക്കാൻ പാടില്ല', '“No fishing here.” Luckily, a kingfisher cannot read. But the owner has a slingshot, and shoots if he sees you here. Wait until he goes in to eat, and let a friend watch from the house door, behind his back.'],
  pondnet: ['A net over the pond', 'Fish farmers hang nets against birds like you. It has gaps. Fold your wings to slip in, and come out the same way. The owner sees it shake.'],
  rival: ['A rival on your river', 'Kingfishers do not share their water. He eats your fish until he is full. Fly fast at him, then stay close on his tail until he gives up.'],
  cormorant: ['A rival: നീർക്കാക്ക, the cormorant', 'It dives for the same fish as you, and under water it may take yours. When it comes up it must turn its fish to swallow it: fly past fast, and snatch it!'],
  gather: ['ചാകര! Chakara!', 'One rare kind crowds in one place, and everyone wants it: crows, an eagle, men with cast nets. One good dive and you have one. Watch the nets, get in, get out!'],
  lunch: ['Nobody at the pond', 'He has fed the fish and gone in. They crowd at the top, easy to catch, but not for long. From the house door you can hear him getting up.'],
  run: ['ഊത്തകയറ്റം, the fish run', 'With the first rains, fish climb the paddy stream to lay their eggs. Someone has closed it with a trap. Once in a shower, for a few seconds, they all push against it. Be there, and bite!'],
  spawn: ['They are through!', 'Thousands of eggs will hatch in the paddy. For two days there are more fish in your river. Kerala forbids blocking the run, for this reason.'],
  escaped: ['The fish farm is under water', 'Its fish are in the river now. After the flood of 2018, foreign farm fish were found in Kerala’s rivers in just this way.'],
  first: ['You picked up litter', 'Take it back to people: a green bin stands at every landing, road and house. That stretch of river will heal a little.'],
  poor: ['Few fish here', 'Where litter gathers, the water goes dull and the fish leave. Clean it, and they come back.'],
  back: ['The river is healing', 'The water is clearer here now, and the fish are returning. The herons will notice too.'],
};

const W = CONFIG.world, V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// How the front page looks at the bird, one view for each step of the opening: angle to it, distance, height, how far it
// stands to the right of the words, how high to look, and how much higher it stands on a tall screen.
const LOBBY = [{ a: 0.75, d: 1.05, h: 0.12, side: 0.32, y: 0.02, drop: 0.26, sway: 0.35 }, { a: 3.2, d: 1.8, h: -0.18, side: 0.62, y: 0.2, drop: 0.42, sway: 0.1 }, { a: 3.7, d: 2.7, h: 0.7, side: 0.95, y: 0.08, drop: 0.7, sway: 0.12 }];

class Game {
  constructor(renderer) { this.renderer = renderer; this.device = device(renderer); }
  // The whole river, in short steps (see ready.js), so that a slow phone does not stand still while it grows.
  *grow() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, 1, 0.1, 2200);

    this.input = new Input();
    this.levels = { river: 50, rain: 50, wild: 50, rest: 50, voice: 100 }; const kept = keep.read('sound', {}); for (const k in this.levels) if (Number.isFinite(kept[k])) this.levels[k] = clamp(kept[k], 0, 100);
    this.fx = new AudioFx(this.levels);
    this.hud = new HUD();
    yield; this.world = new World(this.scene, this.renderer); yield* this.world.grow();
    this.perches = new Perches(this.world); this.skill = new Skill(); this.camRoom = 1; this.look = { on: false, yaw: 0, pitch: 0, moved: 0 };
    yield; this.water = new Water(this.scene);
    this.particles = new Particles(this.scene); yield;
    this.bird = new Bird(this.scene); yield;
    this.creatures = new Creatures(this.scene, this.world, this.water); yield;
    this.pipeline = new Pipeline(this.renderer, this.scene, this.camera, this.water, firstQuality(this.device, LEVELS), this.device); yield;

    this.home = new NestLife(this); this.camDir = new THREE.Vector3(0, 0, 1); this.camYaw = 0; this.camPitch = 0; this.camBack = 1.4; this.camUp = 0.5; this.inside = 0; this.frameMs = 16;
    this.view = VIEWS.includes(keep.read('view', '')) ? keep.read('view', '') : 'bird'; this.eyes = new Eyes(this.scene, this.bird.look); this.friends = new Map(); this.flock = [this.bird]; this.pings = []; this.team = { score: 0, seasons: 0, members: [] };
    yield; this.litter = new Litter(this.world); yield; this.twigs = new Twigs(this.world); yield; this.hyacinth = new Hyacinth(this.world); yield; this.wind = new Wind(this.scene || this.world.scene); this.deep = new Deep(this.world, (k) => [this.creatures.held[k] || this.creatures.held.paral, this.creatures.mat]); yield; this.fishers = new Fishers(this.world, (k) => [this.creatures.held[k], this.creatures.mat]); yield; this.outfalls = new Outfalls(this.world); this.eagle = new Eagle(this.world); this.rival = new Rival(); yield; this.farm = new Farm(this.world, this.creatures); yield; this.chakara = new Chakara(this.world, this.creatures); yield; this.cormorants = new Cormorants(this.world, this.creatures); this.bird.gulpFx = this.fx; yield; this.mate = new Mate(this.scene, this.world); yield; this.young = new Fledgling(this.scene); yield; this.journal = new Journal(this); this.net = new Net(this.wires());
    this.voice = new Voice({ send: (d, to) => this.net.send(to ? { t: 'v', to, d } : { t: 'v', d }), sound: (ids, b) => this.net.sendSound(ids, b), ctx: () => this.fx.ctx, changed: (soft) => { this.fx.duck(this.voice.someone || (!this.voice.free && this.voice.live)); this.hud.voice(this, soft); }, trouble: (id) => this.toast(`Voice could not reach ${this.nameOf(id)}. Some networks block it; the calls still work.`, '#ffd27a') }); this.spots = new Spots(this); this.stretches = []; for (const at of STRETCHES) this.stretches.push(new Stretch(this, at, this.stretches[this.stretches.length - 1])); [this.upper, this.nilambur] = this.stretches; this.story = new Story(this);
    yield; this.voice.loud(this.levels.voice / 100); this.voice.free = keep.read('talk', '') === 'open'; this.reset(); this.story.load(keep.read('season', null)); this.story.of = keep.read('seasonOf', null); this.state = 'title'; this.phone = new Phone(this); this.hud.wire(this); this.hud.showTitle(); this.refreshBoard();
    window.addEventListener('blur', () => this.voice.hold(false)); // a held key would stay down behind another window; an open call goes on until the page is hidden
    document.addEventListener('visibilitychange', () => { this.voice.rest(document.hidden || this.state === 'title'); this.net.send({ t: 'away', v: document.hidden }); this.last = performance.now(); });
    for (const e of ['click', 'touchend', 'keydown']) window.addEventListener(e, () => this.fx.resume(), { passive: true }); // a browser may keep the sound back until the next touch
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.last = performance.now();
    this.wall = 0; this.newer = fresh(); this.words = new Words(this); this.watchPicture(); this.pad = new Pad(this); this.first = new First(this); this.stars = new Stars(this); document.getElementById('padButton').addEventListener('click', () => this.pad.open());
    twins(this.scene); yield;
  }
  // Everything is there: let the card prepare itself, then let the river run.
  async wake() { this.update(1 / 60); await breath(); await warm(this); this.last = performance.now(); requestAnimationFrame((t) => this.loop(t)); setTimeout(() => warmNest(this), 1200); }

  sit() {
    const perch = this.world.perches.find((p) => p.snag) || this.world.perches[0], at = perch.pos.clone(); at.y += 0.12;
    this.bird.reset(at, Math.atan2(W.wallX - at.x, W.nest.z - at.z)); // on the dead tree, looking toward the nest
    { const q = this.perches.nearest(at, 0.6, null, false); this.bird.perched = q ? { kind: 'branch', at: q.rail.at(q.t), seat: { rail: q.rail, t: q.t } } : { kind: 'branch', at: perch.pos }; }
  }
  reset() {
    this.sit(); this.creatures.reset(); this.farm.stock(this.creatures); this.chakara.stock();
    this.time = 0; this.dayT = 0.075; this.feedT = 9; this.inside = 0; this.timeScale = 1; this.slow = 0; this.shake = 0; this.quiet = 0; this.place = null; this.sent = 0; this.told = 0;
    this.camYaw = this.bird.yaw; this.camPitch = 0;
  }

  // ---------------------------------------------------------------- what the team server tells us
  wires() {
    return {
      joined: (m) => { this.meet = true; const fresh = !m.season, ahead = this.story.joined(m.season, this.net.code); if (fresh) this.story.mine(m.me); this.news = m.news || []; this.hud.team(this); if (this.net.invited) this.toast(`You joined ${m.team}`, '#9be7ff'); this.refreshBoard(); this.voice.joined(this.net.me); if (fresh || ahead) this.story.share(true); if (this.news.length) this.hud.news(this.news); },
      refused: (why) => { this.net.stopped = true; this.toast(why === 'out' ? 'You no longer belong to this Realm. Flying alone for now.' : why === 'pass' ? 'That Realm has a new invite link. Ask your friend for it. Flying alone for now.' : why === 'full' ? 'That Realm already has four birds in the air. Flying alone for now.' : 'That invite link no longer works. Flying alone for now.', '#ffd27a'); },
      door: () => this.hud.door(),
      elsewhere: () => this.toast('You are flying in another tab, so this one flies alone', '#ffd27a'),
      alone: () => this.hud.team(this), offline: () => { setTimeout(() => this.newer(), 4000); this.roster([], this.net.host); this.toast('The line dropped. You can keep flying.', '#ffd27a'); this.creatures.becomeHost(); },
      roster: (on, before) => this.roster(on, before),
      score: (m) => { this.team = m; this.spots.rise(levelOf(m.life || 0)); this.hud.team(this); clearTimeout(this.boardSoon); this.boardSoon = setTimeout(() => this.refreshBoard(), 1500); },
      pose: (id, p) => { const f = this.friends.get(id); if (f) f.hear(p); },
      animals: (m) => { if (this.net.guest) { this.creatures.hear(m, this); this.cormorants.hear(m.k); } },
      season: (s) => { if (this.net.guest) { const day = s.day; this.story.s = this.story.fit(s); if (day !== undefined && Math.abs(day - this.dayT) > 0.02) this.dayT = day; } },
      river: (r) => this.riverIs(r), lost: (n) => this.lostPoints(n), skill: (n) => n < 0 ? this.hud.pop(n, 'Crash', this.bird.pos, this.camera, this.phone.chips.score.n) : this.hud.pop(n, this.fineText, this.bird.pos, this.camera, this.phone.chips.score.n), bonus: (n, to) => this.bonus(n, to), level: (n) => this.levelUp(n),
      say: (id, k, at) => this.heard(id, k, at), words: (id, x) => this.words.hear(id, x), voice: (id, d) => this.voice.hear(id, d), sound: (id, b) => this.voice.sound(id, b),
      act: (id, a, d) => { if (a === 'take') this.creatures.take(d.id); else if (a === 'pick') this.litter.pick(d.id); else if (a === 'snatch') { this.cormorants.lost(d.i); this.toast(`${this.nameOf(id)} snatched a fish from the cormorant!`, '#b6f09c'); } else if (a === 'litter') this.toast(`${this.nameOf(id)} took litter back to people. +${LITTER_POINTS}`, '#b6f09c'); else if (a === 'work') this.toast(`${this.nameOf(id)} paid for: ${WORKS[d.w]?.name || 'a clean-up'}`, '#b6f09c'); else if (a === 'rob') { if (d.who === this.net.me) this.robbedBy(d.by); else this.toast(`A ${d.by.toLowerCase()} stole ${this.nameOf(d.who)}'s fish!`, '#ffd27a'); } else if (a === 'done') this.seasonDone(d); else if (a === 'cold') { this.fx.eggLost(); this.toast('An egg went cold. It will not hatch', '#ff9a8a'); } else if (a === 'mate') this.toast('Your mate led the last ones out', '#ffe08a'); else if (a === 'flop') this.toast(`${this.nameOf(id)} belly-flopped. ${d.s}/10`, '#ffd27a'); else if (a !== 'season' && a !== 'step') this.story.happened(id, a, d); },
    };
  }
  roster(on, before) {
    const me = this.net.me, ids = new Set(on.map((o) => o[0])); if (this.net.online) this.voice.roster(ids); for (const [id, f] of this.friends) if (!ids.has(id)) { f.remove(); this.friends.delete(id); this.toast(`${f.name} flew home`, '#cfe6ea'); if (this.story.lead && this.story.lead.who === id) { this.story.lead = null; this.young.end(); } }
    for (const [id, name] of on) if (id !== me && !this.friends.has(id)) { const f = new Friend(this.scene, id, name); f.color = COLORS[(this.friends.size + 1) % 4]; this.friends.set(id, f); this.toast(this.meet ? `${name} is playing` : `${name} is here!`, f.color); this.fx.whistle(1.2); }
    this.meet = false; this.bird.id = me; this.flock = [this.bird, ...this.friends.values()]; const guest = this.net.guest; if (guest && !this.creatures.told) this.creatures.becomeGuest(); if (!guest && this.creatures.told) this.creatures.becomeHost(); if (this.net.online && !guest) this.story.share(false); this.hud.team(this);
  }
  nameOf(id) { if (id === this.net.me) return 'You'; const f = this.friends.get(id), r = this.team.members.find((m) => m[0] === id); return f ? f.name : r ? r[1] : 'A friend'; }
  // Came with friends in mind: the invite opens as soon as the Realm has its link.
  gather(left = 20) { if (this.net.online && this.state === 'play') { this.hud.open('invite'); this.state = 'card'; } else if (left) setTimeout(() => this.gather(left - 1), 400); }
  begin(name, team, code) {
    const N = this.net, fresh = this.first.fresh; N.start(name, team, code); this.bird.id = N.me; this.fx.init(); this.fx.resume(); this.state = 'play'; this.hud.hide(); this.time = 0; this.hud.team(this);
    const t = today(Date.now()); if (fresh) return this.first.begin(); /* never flown: one thing at a time */ keep.write('flown', 1); setTimeout(() => this.stageBegan(this.story.stage), 600); setTimeout(() => this.toast(`${t.news}. ${this.fishName(t.fish)} earn 2 extra today.`, '#cfe6ea'), 9000);
  }
  // a level of the season is done, and the Realm itself may rise
  bonus(n, to) { const s = this.story.s, was = s.tale ? to === 5 ? 'Season complete' : to > 0 && this.story.tale.stages[to - 1].done : null; setTimeout(() => this.toast(`${was || ['', 'She is yours', 'The nest is ready', 'They have hatched', 'The young can fly', 'Season complete'][to] || 'Well done'}! +${n} for every bird`, '#ffe08a'), 900); }
  levelUp(n) { const spot = this.spots.opened(n); this.spots.rise(n); if (NEWS[n]) setTimeout(() => this.toast(NEWS[n], '#ffe08a'), 17500); setTimeout(() => { this.fx.win(); this.hud.banner(`Level ${n}: ${spot ? `${spot.name} is open` : levelName(n)}`, spot ? `${spot.tell} The light on your screen shows the way.` : 'This level is your legacy: it never goes down, whatever the weekly board says.', 11); }, 5200); }
  gathered(q) { this.bird.carry(this.twigs.held(q.kind), { kind: q.kind, litter: true, stuff: true, name: q.kind }); this.story.act('twig', { id: q.id }); this.fx.noise(0.1, 2400, 1.5, 0.1, 1200); if (!this.lesson('build')) this.toast(`A ${q.kind}. Bring it into the nest`, '#b6f09c'); }
  fishName(k) { return { paral: 'Paral', manjakoori: 'Manjakoori', karimeen: 'Karimeen', varaal: 'Varaal', kuyil: 'Kuyil', chemmeen: 'Chemmeen', thilapia: 'Thilapia' }[k]; }
  async refreshBoard() { const d = await this.net.board(); this.boardData = d; this.world.board.draw(d); this.hud.board(d, this); }
  keepSeason(s) { keep.write('season', s); keep.write('seasonOf', this.story.of || null); }

  // ---------------------------------------------------------------- the health of the river
  riverIs(r) { const old = this.litter.river, z = zoneOf(this.bird.pos.z); this.litter.river = this.hyacinth.river = r; if (old && old.weed && r.weed && old.weed[z] - r.weed[z] > 0.2) { this.journal.see('hyacinth'); this.fx.win(); if (!this.lesson('light')) this.toast('Light on the water again', '#b6f09c'); } if (old && old.clean[z] < 0.55 && r.clean[z] >= 0.55) { this.lesson('back'); this.fx.win(); } this.hud.river(this); }
  fishShare(z) { return z > UPPER.from ? 0.96 : this.litter.river ? fishShare(this.litter.river, zoneOf(z), Date.now()) : 0.5; }
  lesson(k) { if (this.first.on) return true; /* it can wait until you can fly */ const seen = keep.read('lessons', {}); if (seen[k]) return false; seen[k] = 1; keep.write('lessons', seen); this.hud.banner(...LESSONS[k], 11); return true; }
  pickedUp(q) { this.bird.carry(this.litter.held(q.kind), { kind: q.kind, litter: true, zone: q.zone, name: NAMES[q.kind] }); this.net.act('pick', { id: q.id }); this.fx.noise(0.12, 3200, 1.5, 0.12, 1800); if (!this.lesson('first')) this.toast(`A ${NAMES[q.kind]}. Take it back to people`, '#b6f09c'); }
  // ---------------------------------------------------------------- deep water, wounds and food
  spotted(d) { this.story.act('mark', d); this.fx.chirp(80); this.lesson('prawn'); }
  slipped() { this.toast('The chemmeen have slipped away', '#cfe6ea'); }
  flicked() { if (this.wall < (this.flickT || 0)) return; this.flickT = this.wall + 3; this.toast('It flicked away! Fold your wings and dive faster', '#ffd27a'); }
  prawnCaught(q, i) {
    const by = q.by, planned = this.net.together && !!by && by !== this.net.me; this.creatures.give(this.bird, 'chemmeen'); Object.assign(this.bird.carrying, { alive: 0, planned }); this.fx.catchFx(); this.fx.win(); this.journal.see('chemmeen'); this.story.act('prawn', { k: q.k, i });
    this.toast(`${planned ? 'Planned catch! ' : ''}Chemmeen, worth ${points('chemmeen', planned, Date.now())}`, '#9be7ff');
  }
  // the look of pain: feathers fly and the edges of the picture turn red for a second
  setView(v) { this.view = v; keep.write('view', v); this.camRoom = 1; this.toast(VIEW_TOLD[v]); }
  // A fine piece of flying (skill.js). The one who counts the points answers, then the number pops up.
  get tough() { return this.first.on ? 0 : toughAt(this.spots.level); } // see rules.js
  fine(n, text) { this.fineText = text; this.fx.fine(n); this.net.act('skill', { n }); this.lesson('fine'); }
  pain(k) { const b = this.bird; this.particles.feathers(b.pos, b.vel, Math.round(5 + k * 34)); this.hud.hurt(k); }
  struck(what, harm, name = '') {
    const b = this.bird, rock = what === 'rock' || what === 'wall', stone = what === 'stone' || what === 'eagle' || what === 'crow' || what === 'rival' || what === 'cast'; if (this.wall < (this.struckT || 0)) return; this.struckT = this.wall + 0.8; const was = b.wound; b.wound = Math.min(0.9, was + harm); if (harm > 0.02) this.pain(harm); if (rock) this.net.act('crash', { n: crash(harm) }); this.shake = rock ? 1.2 : stone ? 0.9 : 0.5; if (stone) { this.fx.crack(); this.particles.drop(b.pos.x, b.pos.y, b.pos.z, 0, 1, 0); if (was > 0.2 && b.carrying) { b.dropFish(); this.toast('You dropped the fish!', '#ffb199'); } } else if (rock) { this.fx.crack(); this.slowmo(0.35, 0.3); if (b.carrying && !(what === 'wall' && harm < 0.12)) b.dropFish(); } else this.fx.thud(); if (!stone && what !== 'wall') this.particles.mud(b.pos.x, b.pos.y, b.pos.z, rock ? 8 : 24);
    if (was <= 0.25 && b.wound > 0.25) this.net.act('hurt'); if (!(what === 'rock' && this.lesson('rock'))) this.toast(`${what === 'wall' ? `You flew into ${name}!` : rock ? 'You hit a rock!' : what === 'eagle' ? 'The eagle struck you!' : what === 'rival' ? 'The rival struck you!' : what === 'crow' ? 'A crow pecked you!' : what === 'cast' ? 'The net fell on you! You slip out.' : stone ? 'A stone hit you!' : what === 'pondnet' ? 'You flew into the net!' : 'Into the mud!'} Strength ${Math.round(100 - b.wound * 100)}%`, rock || stone ? '#ff9a8a' : '#ffd27a');
  }
  // ---------------------------------------------------------------- fishermen and their nets
  warned() { if (!this.lesson('fisher')) this.toast('He has seen you! Get away, or dive', '#ffd27a'); }
  caughtFishing() { this.toast('The owner has seen you! Get out of there', '#ffd27a'); }
  stole(man) {
    this.creatures.give(this.bird, 'varaal'); Object.assign(this.bird.carrying, { alive: 0, stolen: true }); this.fx.catchFx(); this.story.act('steal', { m: man.i }); this.toast(`Stolen! Worth ${points('varaal', false, Date.now()) + STEAL_POINTS} at home. Now fly!`, '#ffe08a'); this.lesson('fisher');
  }
  caughtInNet() { this.fx.gasp(); this.shake = 0.9; this.journal.see('net'); this.story.act('trap'); const b = this.bird; b.wound = Math.min(0.9, b.wound + 0.1); this.hud.banner('Caught in a net!', this.friends.size ? 'Your friends can see where you are. One of them must bite you free.' : 'Nobody else is here. Pull hard, again and again! It will cost you strength.', 8); }
  tighter() { if (this.wall < (this.tightT || 0)) return; this.tightT = this.wall + 4; this.toast('Pulling only tightens it. Call your friends!', '#ffd27a'); }
  freed(by) { const b = this.bird; if (!b.netted) return; b.netted = null; b.free = this.fishers.time + 6; b.inWater = false; b.pos.y = U.uLevel.value + 0.35; b.vel.set(0, 5, 0); b.lastFlap = 0; this.fx.exitWater(); this.fx.win(); this.toast(by ? `${by} bit you free!` : 'You tore yourself loose!', '#9be7ff'); }
  drowned() { const b = this.bird, was = this.state; b.netted = null; this.sit(); this.story.act('lost'); this.fx.eggLost(); if (was !== 'play') this.hud.hide(); this.state = 'card'; this.hud.showCenter('The net held', 'Nobody came in time. The points of this flight are gone.', 'Space or tap to begin again as a new bird'); }
  lostPoints(n) { this.toast(n ? `${n} points of this flight are lost` : 'You had no points to lose yet', '#ff9a8a'); }
  // What the eat key would do now: eat, put a fish on the bridge tray, or take one from it.
  get meal() {
    const b = this.bird, c = b.carrying, p = b.perched; if (this.state !== 'play' || !p || p.kind === 'nest' || b.swallow || b.whack > 0 || (p.spot && p.spot.mate)) return null; const shelf = this.story.s.shelf || [];
    if (this.deep.atTray(b)) { if (c && !c.litter) return shelf.length < 5 ? 'Leave' : null; return !c && shelf.length ? 'Take' : null; } return c && !c.litter && !c.alive && b.wound > 0.02 ? 'Eat' : null;
  }
  eatKey() {
    const b = this.bird, what = this.meal, c = b.carrying; if (!what) { if (c && !c.litter && b.perched && !c.alive && !b.swallow) this.toast('You are strong. Take it home, or leave it on the bridge'); else if (c && !c.litter && !b.perched) this.toast('Land first, then eat'); return; }
    if (what === 'Leave' && c.rescue !== undefined) return this.toast('It needs water, not a shelf!', '#ffd27a'); if (what === 'Leave') { b.dropFish(); this.story.act('shelve', { k: c.kind, w: c.weak ? 1 : c.ripe ? 2 : c.young ? 3 : 0 }); this.fx.plop(); return; }
    if (what === 'Take') { const [k, w] = this.story.s.shelf[this.story.s.shelf.length - 1]; this.creatures.give(b, k, w === 2 ? 'ripe' : w === 3 ? 'young' : ''); Object.assign(b.carrying, { alive: 0, weak: w === 1 || w === true, dry: true }); this.story.act('unshelve', { k, w }); if (this.net.guest) this.story.s.shelf = this.story.s.shelf.slice(0, -1); // gone at once here, before the host answers
      if (b.wound <= 0.02) return this.toast('You take it along'); }
    const f = b.carrying; this.eating = f.weak ? 0.03 : f.sick ? 0.05 : (CONFIG.heal[f.kind] || 0.1) * (f.young ? 0.5 : 1); if (f.young && !f.weak) { this.net.act('small'); this.tooSmall(); } b.eat();
  }
  strength(dt) {
    const b = this.bird; if (this.eating && b.swallow && b.swallow.done) { b.wound = Math.max(0, b.wound - this.eating); if (b.wound < 0.02) b.wound = 0; this.eating = 0; this.fx.chirp(60); this.toast(b.wound ? `Strength ${Math.round(100 - b.wound * 100)}%` : 'Strong again!', '#9be7ff'); } else if (this.eating && !b.swallow) this.eating = 0;
    if (b.wound > 0) b.wound = Math.max(0, b.wound - dt * 0.0012); // time heals too, slowly
  }
  tooSmall() { const me = this.team.members.find((m) => m[0] === this.net.me), n = Math.min(SMALL_COST, me ? me[2] : 0); this.fx.alarm(); this.toast(`It was too small, and never had young of its own.${n ? ` −${n}` : ''}`, '#ff9a8a'); }
  shallow(x, z) { const d = U.uLevel.value - terrainH(x, z); return d > 0.05 && d < 1.5 && this.hyacinth.choke(z) <= 0.15; }
  nursery() { // the nearest shallow water by a bank, away from the weeds
    if (this.nurseT > this.wall) return this.nurse; this.nurseT = this.wall + 0.5; const p = this.bird.pos; let best = null, far = 1e9;
    for (let k = -12; k <= 12; k++) { const z = p.z + k * 10; if (z < -660 || z > reach.top - 40) continue; for (const s of [-1, 1]) { if (s < 0 && Math.abs(z) < W.wallZ + 4) continue; for (let u = 1; u > 0.7; u -= 0.03) { const x = channelCenter(z) + s * channelHalf(z) * u, d = U.uLevel.value - terrainH(x, z); if (d < 0.5) continue; const q = Math.hypot(x - p.x, z - p.z); if (d < 1.3 && q < far && this.shallow(x, z)) { far = q; best = V3(x, U.uLevel.value + 0.25, z); } break; } } }
    return this.nurse = best;
  }
  // Letting a fish go. A starved one recovers if the water is open, one full of eggs wants the shallows.
  letGo() {
    const b = this.bird, c = b.carrying, p = b.pos, wet = this.water.over(p.x, p.z); b.dropFish(); if (!c.litter && this.story.tasks.dropped(c, p, wet)) { if (wet) { this.water.splash(p.x, p.z, 0.25); this.fx.plop(); } return; } if (wet) { this.water.splash(p.x, p.z, 0.25); this.fx.plop(); }
    if (wet && c.young && !c.weak) { this.fx.chirp(60); return this.toast('It swims off. Let it grow up', '#b6f09c'); }
    if (wet && c.ripe && !c.weak) {
      if (c.dry) return this.toast('She was out of the water too long', '#ffd27a'); if (this.hyacinth.choke(p.z) > 0.15) return this.toast('No air for her eggs here. Take the next one away from the weeds', '#ffd27a');
      if (!this.shallow(p.x, p.z)) { this.net.act('free'); return this.toast(`She swims off. In the shallows by the bank it would be ${SPAWN_POINTS}. +${FREE_POINTS}`, '#b6f09c'); }
      const paid = this.wall - (this.spawnT ?? -99) > SPAWN_REST / 1000; this.net.act('spawn'); this.fx.win(); for (let i = 0; i < 3; i++) this.particles.spray(p.x + rand(-0.4, 0.4), U.uLevel.value, p.z + rand(-0.4, 0.4), 1, 5); if (paid) this.spawnT = this.wall;
      return this.toast(`She lays her eggs among the grass. Young fish will fill the river!${paid ? ` +${SPAWN_POINTS}` : ''}`, '#b6f09c');
    }
    if (!c.weak || !wet) return this.toast('You let it go'); if (this.hyacinth.choke(p.z) > 0.15) return this.toast('It sinks back under the weeds. Take the next one to open water', '#ffd27a');
    this.net.act('free'); this.fx.chirp(80); this.toast(`It breathes, and swims off! +${FREE_POINTS}`, '#b6f09c');
  }
  matted(b) { b.vel.multiplyScalar(0.4); this.fx.thud(); this.shake = 0.4; if (this.wall > (this.matT || 0)) { this.matT = this.wall + 6; this.toast('Straight into the weeds! Look for a gap', '#ffd27a'); } }
  binned(bin) { const c = this.bird.carrying; this.bird.dropFish(); this.fx.clack(); this.fx.chirp(80); this.net.act('litter', { z: c.zone }); this.toast(`${bin.name}: returned to sender. +${LITTER_POINTS} and ${LITTER_POINTS} coins`, '#b6f09c'); this.journal.see('litter'); }
  tangled(q) { const b = this.bird; b.tangle = 1.1; b.tangleCool = 4; b.vel.multiplyScalar(0.25); b.breath = Math.max(0.6, b.breath - 1.6); b.hurt = 1; if (b.carrying) b.dropFish(); this.litter.pick(q.id); this.net.act('pick', { id: q.id }); this.fx.gasp(); this.shake = 0.7; if (!this.lesson('bag')) this.toast('Tangled in a plastic bag! Sit on a perch to put your feathers right', '#ffb199'); }
  preened() { this.toast('Feathers clean again', '#9be7ff'); this.fx.chirp(); }
  buy(what) { if (this.bird.pos.z > UPPER.from) return this.toast('The upper river is clean. Your work is needed below the upper bend.', '#ffd27a'); const z = zoneOf(this.bird.pos.z), r = this.litter.river; if (!r || r.purse < WORKS[what].cost) return; this.net.act('work', { w: what, z }); this.fx.win(); }

  setLevel(k, v) { this.levels[k] = clamp(v, 0, 100); keep.write('sound', this.levels); this.fx.volume(this.levels); this.voice.loud(this.levels.voice / 100); }
  setMuted(v) { this.fx.muted = v; this.voice.hush(v); if (this.fx.ctx) this.fx.master.gain.setTargetAtTime(v ? 0 : 0.45, this.fx.ctx.currentTime, 0.05); this.fx.ducked = false; }

  // ---------------------------------------------------------------- things that happen
  say(k) {
    if (this.sayT > this.wall) return; this.sayT = this.wall + 1.5; const b = this.bird, f = this.look.on ? this.camera.getWorldDirection(V3(0, 0, 0)) : b.headDir(), c = CALLS[k], at = !c.ping && k !== 'laugh' ? null : k === 'laugh' || c.here ? [b.pos.x, b.pos.y + 0.5, b.pos.z] : [b.pos.x + f.x * 5, U.uLevel.value, b.pos.z + f.z * 5].map((v) => Math.round(v * 10) / 10);
    this.net.send({ t: 'say', k, at }); this.heard(this.net.me, k, at);
  }
  setTalk(free) { keep.write('talk', free ? 'open' : 'hold'); this.voice.setFree(free); }
  muteMic() { const V = this.voice; V.setShut(!V.shut); this.toast(V.shut ? 'Your microphone is off. Friends cannot hear you' : 'Your microphone is on. Friends can hear you', V.shut ? '#ffd27a' : '#b8ffd6'); }
  // T, or the Talk button on a phone. The first press explains voice and asks. In an open call it mutes and unmutes.
  talkKey(input) {
    const V = this.voice, down = input.is('talk'); V.rest(document.hidden || this.state === 'title'); if (V.enabled && V.free) { if (input.once('talk') && this.state !== 'title') this.muteMic(); } else if (V.enabled) { if (input.once('talk') && !this.net.together) this.toast('Nobody else is in the air yet. Invite a friend first', '#cfe6ea'); V.hold(down && this.state !== 'title'); } else if (input.once('talk') && this.state === 'play') { this.hud.open('voice'); this.state = 'card'; }
  }
  heard(id, k, at) {
    if (!Object.hasOwn(CALLS, k)) return; const mine = id === this.net.me, who = this.nameOf(id), f = this.friends.get(id); this.fx.call(k); this.toast(k === 'laugh' ? `${who} ${mine ? 'laugh' : 'laughs'}: ${CALLS.laugh.ml}` : `${who}: ${CALLS[k].ml}  ${CALLS[k].en}`, f ? f.color : COLORS[0]);
    if (CALLS[k].ping && at && at.length === 3 && at.every(Number.isFinite)) this.pings.push({ at: V3(at[0], at[1] + 0.3, at[2]), t: 14, label: CALLS[k].ping, color: f ? f.color : COLORS[0] });
  }
  caught(f, planned) {
    this.fx.catchFx(); this.net.act('take', { id: f.id }); this.journal.see(f.kind);
    if (this.bird.carrying.weak) { if (!this.lesson('weak')) this.toast(`${f.name}, limp and starved of air. Let it go in open water`, '#ffb199'); } else if (this.bird.carrying.ripe) { this.fx.chirp(80); if (!this.lesson('ripe')) this.toast(`${f.name}, full of eggs! Let her go in the shallows. +${SPAWN_POINTS}`, '#ffd9a0'); } else if (this.bird.carrying.young) { if (!this.lesson('young')) this.toast(`A young ${f.name.toLowerCase()}, too small. Let it go`, '#ffb199'); } else if (this.bird.carrying.sick) { if (!this.lesson('sick')) this.toast(`${f.name}, but it has swallowed plastic. Worth 1`, '#ffb199'); } else this.toast(`${planned ? 'Planned catch! ' : ''}${f.name}, worth ${points(f.kind, planned, Date.now())}`, planned ? '#9be7ff' : '#ffe08a'); if (this.bird.carrying.alive) setTimeout(() => { const c = this.bird.carrying; if (c && c.alive) this.toast('It is wriggling! Land on any perch to stun it', '#ffd27a'); }, 1500);
  }
  struggle(dt) { // a strong fish must be beaten on a branch before it slips away
    const b = this.bird, c = b.carrying; if (!c || !c.alive) return; if (b.fishMesh) b.fishMesh.rotation.z = Math.sin(this.time * 26) * 0.35;
    if (b.perched && b.perched.kind !== 'nest') { if (!(b.whack > 0) && !c.beaten) { b.whack = 1.3; c.beaten = true; this.whacks = 3; } if (b.whack > 0) { const n = Math.floor(b.whack / 0.5); if (n !== this.whackN) { this.whackN = n; this.fx.whack(); } } else if (c.beaten) { c.alive = 0; b.fishMesh.rotation.z = 0; this.toast('Stunned. Now take it home', '#9be7ff'); } return; }
    c.beaten = false; b.whack = 0; if (!b.inWater && !this.first.on) c.alive -= dt; if (c.alive <= 0) { const p = b.pos; b.dropFish(); this.toast('It slipped away!', '#ffb199'); this.fx.plop(); if (this.water.over(p.x, p.z)) { this.water.splash(p.x, p.z, 0.3); } }
  }
  fed(who, d, mine) {
    if (d.weak) { const st = this.story.stage.id, name = this.nameOf(who); this.mate.cross = 12; this.mate.call = 0; this.fx.alarm(); if (mine) this.shake = 0.3; return this.toast(mine ? (st === 'gift' ? 'A starved fish? She throws it back and turns away! One gift lost' : st === 'nest' || st === 'eggs' ? 'She is furious: a starved fish!' : 'She will not let the young eat a starved fish! One point lost') : `${name} brought a starved fish. She is furious!`, '#ff9a8a'); }
    if (d.young) return mine ? this.tooSmall() : this.toast(`${this.nameOf(who)} brought a fish that was too small`, '#ffd27a');
    const v = points(d.k, d.planned && this.net.together, Date.now(), d.sick || d.ripe) + (d.stolen ? STEAL_POINTS : 0) + (d.kp ? KEEPER_POINTS : 0), n = (this.fishName(d.k) || 'fish').toLowerCase(), st = this.story.stage.id, whom = st === 'gift' || st === 'nest' ? 'your mate' : st === 'chicks' || st === 'flood' ? 'the young' : this.story.stage.whom || (this.story.nursery ? 'the nest' : 'your mate'); this.fx.feed(); this.mate.joy = 1.5;
    if (d.k === 'chemmeen') { // her favourite: a kiss, hearts, and strength for the one who brought it
      const b = mine ? this.bird : this.friends.get(who); if (b) this.mate.love(b); if (!mine) return this.toast(`${this.nameOf(who)} brought a chemmeen, and she gives a kiss! +${v}`, '#ff9ec4');
      this.bird.wound = Math.max(0, this.bird.wound - CONFIG.heal.chemmeen); if (this.bird.wound < 0.02) this.bird.wound = 0; this.bird.loved = CONFIG.kiss.loved;
      return this.toast(`A chemmeen! She gives you a kiss. +${v}, strength ${Math.round(100 - this.bird.wound * 100)}%, faster wings for a minute`, '#ff9ec4');
    }
    this.toast(mine ? (st === 'gift' ? (grand(d) ? `She loves the ${n}! +${v}` : `She takes the ${n}, but only a fine fish will win her. +${v}`) : `You feed ${whom} a ${n}. +${v}`) : `${this.nameOf(who)} brought a ${n}. +${v}`, '#ffe08a');
  }
  robbed(w, bird) { this.net.act('rob', { who: bird.id, by: w.name }); if (bird === this.bird) this.robbedBy(w.name); }
  robbedBy(name) { if (!this.bird.carrying) return; this.bird.dropFish(); this.fx.heron(); this.shake = 0.6; this.toast(`The ${name.toLowerCase()} stole your fish!`, '#ffb199'); }
  // A raider struck. Far from the nest it bites back hard; at the wall it hardly hurts, but it may rush for the nest.
  // r is how it went, 'back', 'dart' or 'off'; a guest is not told, the host decides.
  fought(kind, open, r, i) {
    const b = this.bird, F = CONFIG.fight, was = b.wound, snake = kind === 'snake'; this.story.act(kind, { i }); this.journal.see(kind); b.wound = Math.min(0.9, was + (open ? F[kind] : F.wall[kind])); this.shake = open ? 0.6 : 0.25; if (open) { this.pain(F[kind]); this.fx.thud(); this.particles.drop(b.pos.x, b.pos.y, b.pos.z, 0, 1, 0); }
    if (was <= 0.25 && b.wound > 0.25) this.net.act('hurt'); const hurt = open ? (snake ? 'It bit you! ' : 'It pinched you! ') : '', left = ` Strength ${Math.round(100 - b.wound * 100)}%`;
    this.toast((r === 'off' ? (snake ? (open ? `${hurt}But the snake turns and flees.` : 'The snake is off! It will swim away.') : `${hurt}The crab is gone.`) : r === 'back' ? `${hurt}It draws back. Once more!` : r === 'dart' ? '' : `${hurt}You struck the ${kind}!`) + (r === 'dart' ? left.trim() : left), open ? '#ffb199' : '#9be7ff');
  }
  darted(kind) { this.fx.alarm(); this.shake = 0.5; this.toast(kind === 'snake' ? 'It darts for the eggs! Again, quick!' : 'It clings on and hurries! Again, quick!', '#ff9a8a'); }
  tooWeak(kind) { this.toast(`Too weak to fight a ${kind} out here. Eat a fish, or wait at the wall`, '#ffd27a'); }
  raidNews(kind) { this.fx.alarm(); if (kind === 'snake') this.fx.hiss(); if (!this.lesson(kind)) this.toast(kind === 'snake' ? 'A rat snake is crossing the grass for the eggs!' : 'A crab is swimming over for the young!', '#ffb199'); }
  bellyFlop(sp) { const s = Math.min(10, Math.round(sp / 1.7)); this.fx.slap(); this.toast(`Belly flop! ${s}/10. Hold ↓ to go in clean`, '#ffd27a'); if (this.net.together) this.net.act('flop', { s }); }
  cheer() { for (let i = 0; i < 26; i++) this.particles.drop(this.bird.pos.x, this.bird.pos.y + 0.3, this.bird.pos.z, rand(-3, 3), rand(1, 4), rand(-3, 3)); }
  seen(kind) { this.journal.see(kind); }
  stageBegan(st) { if (this.state !== 'play' || this.first.on) return; this.hud.stage(st, this.story.s); if (st.id === 'eggs') this.fx.chirps(); if (st.id === 'chicks') this.fx.chirps(); if (st.id === 'flood') this.fx.thunder(0.7); }
  seasonDone(d) { this.fx.win(); const by = Object.entries(d.by || {}).map(([id, n]) => `${this.nameOf(id)} ${n}`).join(' · '); this.hud.season(d, by, this); keep.write('season', this.story.s); }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.pipeline.fit();
  }

  toast(text, color) { this.hud.toast(text, color); }
  slowmo(scale, seconds) { this.timeScale = Math.min(this.timeScale, scale); this.slow = seconds; }

  loop(ts) {
    if (this.device.touch && ts - this.last < (APP ? 28 : 10)) { requestAnimationFrame((t) => this.loop(t)); return; } // a 120 Hz phone would only get hot, and then slow; the app keeps an even 30 pictures a second for the same reason
    const ms = Math.max(ts - this.last, 0), raw = Math.min(ms / 1000, 1 / 30); this.watchSpeed(ms);
    this.last = ts; this.wall += raw;
    requestAnimationFrame((t) => this.loop(t)); // asked for first, so that a mistake in one frame cannot stop the river
    try { this.update(raw); this.draw(Math.max(raw, 1 / 240)); } catch (e) { if (!(this.wall < this.erred)) { this.erred = this.wall + 5; setTimeout(() => { throw e; }); } } finally { this.input.endFrame(); }
  }
  // A computer short of memory may take the picture away. It mostly comes back by itself; if not, offer a fresh start.
  watchPicture() {
    const c = document.getElementById('game'), box = document.createElement('div'), b = document.createElement('button'); box.id = 'gone'; box.append('The computer took the picture away, mostly because its memory is full. ', b); b.type = 'button'; b.textContent = 'Start again'; b.addEventListener('click', () => location.reload()); let t = 0;
    c.addEventListener('webglcontextlost', () => { clearTimeout(t); t = setTimeout(() => document.body.append(box), 2500); }); c.addEventListener('webglcontextrestored', () => { clearTimeout(t); box.remove(); });
  }

  draw(raw) {
    const nest = this.inside > 0.5, p = this.pipeline;
    p.fade = 1 - Math.abs(this.inside * 2 - 1); if (this.inside === 0 || this.inside === 1) p.fade = 0;
    p.final.uniforms.uDark.value = nest ? 0.85 : 0;
    this.particles.uPx.value = this.world.flyPx.value = this.pipeline.H / (2 * Math.tan(this.camera.fov * Math.PI / 360));
    p.focus.copy(this.bird.group.position); p.render(nest ? 0.6 : this.warm);
  }
  // Step the picture quality down while the machine cannot keep up. The canvas itself never changes size and old frames
  // carry over, so a step does not show. Then see whether it helped: if two steps brought nothing, the graphics card was
  // not what held things up, and the finer picture comes back.
  watchSpeed(ms) {
    if (ms > 250 || this.fixedQuality || document.hidden || this.bird.floating) return; // the split view is short and heavier: it must not lower the picture for good
    const [slow, slower, slowest] = APP ? [37, 45, 60] : [21, 30, 45], p = this.pipeline, W = this.watch = this.watch || { slow: 0, from: null, ms: 0, n: 0, rest: APP ? this.wall + 12 : 0, good: 0, wait: 450, up: -99 }, at = LEVELS.indexOf(p.quality), m = this.frameMs = lerp(this.frameMs, Math.min(ms, 100), 0.05), go = (i) => { p.setQuality(LEVELS[i]); W.slow = m > slower ? -30 : -60; };
    W.slow = m > slow ? W.slow + 1 : Math.min(W.slow, 0); if (this.wall < W.rest) return;
    if (W.from !== null && ++W.n >= 90) {
      if (m < W.ms * 0.92 || m <= slow) { W.from = null; keepQuality(p.quality); }
      else if (W.steps < 2 && at < LEVELS.length - 1) { W.steps++; W.n = 0; go(at + 1); }
      else { go(W.from); W.from = null; W.rest = this.wall + 90; }
      return;
    }
    // In the app a hot or busy moment must not leave the picture soft for good: after a smooth while it goes one step up again, and waits longer each time that was too much.
    if (APP && W.from === null) { W.good = m < 35 ? W.good + 1 : 0; if (W.good > W.wait && at > LEVELS.indexOf('fine')) { W.good = 0; W.up = this.wall; go(at - 1); keepQuality(p.quality); return; } }
    if (W.from === null && at < LEVELS.length - 1 && W.slow > (m > slowest ? 15 : m > slower ? 35 : 75)) { if (this.wall - W.up < 25) W.wait = Math.min(W.wait * 3, 9000); Object.assign(W, { from: at, ms: m, n: 0, steps: 1 }); go(Math.min(LEVELS.length - 1, at + (m > slowest ? 2 : 1))); } // the slower it goes, the sooner
  }

  update(raw) {
    const input = this.input; this.pad.update(); this.words.update(); this.stars.update(raw); this.talkKey(input); if (input.once('phone')) this.pad.open();
    if (input.once('mute')) { this.setMuted(!this.fx.muted); this.toast(this.fx.muted ? 'Muted' : 'Sound on'); }
    if (input.once('view')) this.setView(VIEWS[(VIEWS.indexOf(this.view) + 2) % 3]); // from the whole bird to its eyes, then to the river alone
    if (input.once('quality')) { const q = ['high', 'medium', 'low'], n = q[(q.indexOf(this.pipeline.quality) + 1) % 3]; this.fixedQuality = true; this.pipeline.setQuality(n); this.toast(`Picture quality: ${n}`); }
    const begin = input.once('start') || input.once('flap') || input.once('up') || input.tap;
    if (this.state === 'play') {
      if (input.once('pause')) { this.state = 'paused'; this.hud.showCenter('Resting', this.net.together ? 'Your friends are still flying' : 'The river waits', 'P or tap to fly on'); }
      else if (input.once('help')) { this.state = 'help'; this.hud.showHelp(); }
      else if (input.once('board')) { this.refreshBoard(); this.hud.open('board'); this.state = 'card'; }
      else if (input.once('journal')) { this.hud.open('journal'); this.state = 'card'; }
      else if (input.once('river')) { this.hud.open('river'); this.state = 'card'; }
      else if (input.once('letgo') && this.bird.carrying && !this.bird.swallow) this.letGo();
      else if (input.once('eat')) this.eatKey();
      else if (input.once('settings')) { this.hud.open('settings'); this.state = 'card'; }
      else if (input.once('invite')) { this.hud.open('invite'); this.state = 'card'; }
      // 1, 2 and 3 choose the view. While the list of calls is open, the numbers call.
      const calls = this.hud.el.callMenu.classList; if (input.once('calls')) calls.toggle('shown'); Object.keys(CALLS).forEach((k, i) => { if (!input.once(`say${i + 1}`)) return; if (calls.contains('shown')) { calls.remove('shown'); this.say(k); } else if (i < 3) this.setView(VIEWS[i]); else calls.add('shown'); }); if (input.once('start')) { calls.remove('shown'); this.words.show(); }
    } else if (this.state !== 'title' && (begin || input.once('pause') || input.once('help') || input.once('board') || input.once('journal') || input.once('river') || input.once('invite') || input.once('settings'))) { this.state = 'play'; this.hud.hide(); }
    if (this.state !== 'play' && this.state !== 'title' && !this.net.together) return;

    if (this.slow > 0) this.slow -= raw; else this.timeScale = approach(this.timeScale, 1, 7, raw);
    const dt = raw * this.timeScale;
    this.time += dt;
    this.dayT = (this.dayT + dt / CONFIG.day.lengthSeconds * (this.dayT > 0.56 && this.dayT < 0.95 ? CONFIG.day.nightSpeed : 1)) % 1; if (this.state === 'title') this.dayT = 0.085;

    this.lookAround(); this.creatures.aim(this.bird, dt); this.bird.update(dt, input, this.world, this.water, this); this.skill.update(dt, this);
    this.perches.look(this.bird, U.uLevel.value, dt); this.first.aim(); if (this.bird.goHome = this.state === 'play' && this.bird.seesHome(this.world.nest, this.perches.target)) this.perches.target = null; for (const f of this.friends.values()) f.follow(dt, this);
    this.creatures.update(dt, this.bird, this);
    this.creatures.tryCatch(this.bird, this); this.struggle(dt);
    if (this.state !== 'title') this.story.update(dt); const st = this.story.stage.id, nestShows = this.world; nestShows.hatched = this.story.hatched; nestShows.eggs = st === 'gift' || st === 'nest' || !this.story.nursery ? 0 : this.story.left; nestShows.built = !this.story.nursery || this.story.s.built || this.story.s.stage > 1 ? 8 : st === 'nest' ? this.story.s.got : 0; nestShows.heat = st === 'eggs' ? this.story.s.heat : 1; nestShows.mad = approach(nestShows.mad || 0, this.story.angry ? 1 : 0, 2, dt); nestShows.grown = st === 'flood' ? 1 : st !== 'chicks' ? 0 : clamp(this.story.s.got / 24, 0, 0.8);
    this.spots.update(dt); for (const q of this.stretches) q.update(dt); this.litter.update(dt, this); this.twigs.update(dt, this); this.hyacinth.update(dt, this.camera, this.pipeline.quality); this.deep.update(dt, this); this.fishers.update(dt, this); this.outfalls.update(dt, this); updateHouseboat(this.world, dt, this); this.chakara.update(dt, this); this.cormorants.update(dt, this); this.eagle.update(dt, this); this.rival.update(dt, this); this.farm.update(dt, this); this.strength(dt); this.mate.update(dt, this, st !== 'eggs'); this.kickBall(dt); this.talk(raw);
    this.particles.update(dt, this.water);
    this.checkNest(dt);
    this.home.step(raw); const home = this.home.here && !this.home.door;
    // It grows dark while the bird slips into the tunnel, and the camera waits outside: behind the bird there is only earth, and grass on top of it.
    const going = home || (this.bird.homing && this.bird.pos.x < this.world.nest.x + 0.5); this.inside = home || !going ? clamp(this.inside + (home ? raw : -raw) / 0.45, 0, 1) : Math.max(this.inside, Math.min(0.5, this.inside + raw / 0.45));
    if (this.inside > 0.5) this.home.camera(this.camera); else if (going) { /* it stays where it is */ } else if (this.home.door) this.home.doorCamera(this.camera); else { this.updateCamera(raw); this.kissCamera(raw); }
    const own = this.view !== 'bird' && this.state !== 'title' && !this.bird.floating && this.inside <= 0.5 && !this.home.door && !(this.kissW > 0.004); if (own) this.bird.group.visible = false; else if (this.ownEyes) this.bird.group.visible = true; this.ownEyes = own; this.eyes.show(own && this.view === 'beak', raw, this);
    const c = this.camera.position;
    const afloat = this.bird.floating && this.inside <= 0.5 && this.splitCam; { const f = this.camera.getWorldDirection(new THREE.Vector3()); U.uLens.value.set(f.x, f.y, f.z, afloat ? 1 : 0); }
    this.camUnder = !afloat && this.inside <= 0.5 && c.y < this.water.heightAt(c.x, c.z) + (this.camUnder ? 0.05 : -0.03) && this.water.over(c.x, c.z); // a little slack, so a wave does not switch it back and forth
    U.uUnder.value = this.camUnder ? 1 : 0; const peek = U.uPeek.value, bp = this.bird.group.position; peek.set(bp.x, bp.y, bp.z, approach(peek.w, this.state === 'play' && this.inside < 0.5 && (this.bird.perched || this.bird.landing) ? 1 : 0, 6, raw)); // leaves between you and the bird step aside
    this.water.update(dt, this.camera);
    const pal = this.world.update(dt, this.dayT, this.camera, this.bird.pos, this.pipeline.q.plants, this.inside > 0.5 ? 1 : 0);
    this.warm = pal.warm;
    this.world.updatePlankton(this.camera, this.camUnder, dt);
    this.fx.ambient(this.bird.speed, this.bird.pos.y, this.camUnder, this.inside > 0.5, raw, { ...this.riverHere(), stoop: this.bird.stoop }); this.water.under(dt, this.bird); this.wind.update(dt, this.bird, this.camUnder);
    this.updateMarkers();
    this.shake = approach(this.shake, 0, 6, raw); const moving = !this.bird.perched || input.any(); this.quiet = moving ? 0 : this.quiet + raw; this.whereAmI();
    const at = this.bird.pos; this.fx.rain(raw, this.story.rain, { land: smoothstep(-16, 2, Math.abs(at.x - channelCenter(at.z)) - channelHalf(at.z)), height: at.y - U.uLevel.value, shut: this.camUnder || this.inside > 0.5 }); const bolt = this.story.bolt(); if (bolt) { this.world.boltT = 0; this.world.boltK = 1 - bolt.far * 0.6; this.fx.thunder(bolt.far, 1.5 + bolt.far * 6); }
    this.first.update(dt); this.hud.update(this, dayLabel(this.dayT)); this.phone.update(this);
  }

  // Sitting still, a drag (or Ctrl or Shift and the mouse) turns the view. The bird stays as it is until it walks or flies.
  lookAround() {
    const m = this.input.look, b = this.bird, L = this.look, x = m.x, y = m.y, sat = this.state === 'play' && (b.floating || b.perched && b.perched.kind !== 'nest'); m.x = m.y = 0; if (this.state === 'play' && this.home.here) { this.input.mayHold = true; this.home.look(x, y, this.input.zoom); this.input.zoom = 0; this.zoomTo = this.zoomed = 1; L.on = false; L.moved = 0; return; } this.input.mayHold = sat; this.zoomTo = sat ? clamp((this.zoomTo || 1) + this.input.zoom, 0.55, 3.2) : 1; this.input.zoom = 0; this.zoomed = approach(this.zoomed || 1, this.zoomTo, 6, 1 / 60); if (!sat) { L.on = false; L.moved = 0; return; } if (!x && !y) return;
    if (!L.on) { if ((b.floating ? b.floatT : b.satFor) < 0.4 || (L.moved += Math.abs(x) + Math.abs(y)) < 8) return; Object.assign(L, { on: true, yaw: this.camYaw, pitch: this.camPitch }); }
    L.yaw -= x / window.innerWidth * Math.PI * 2; L.pitch = clamp(L.pitch - y / window.innerHeight * 2.6, -1.3, 1.0); this.quiet = 0;
  }

  // what the water sounds like where the bird is
  riverHere() { const p = this.bird.pos; return { t: this.dayT, works: nearWorks(p, this.world.chimneys), rain: this.story.rain, rock: Math.max(gorge(p.z), this.spots.roar), bank: Math.abs(Math.abs(p.x - channelCenter(p.z)) - channelHalf(p.z)), flood: Math.max(this.story.stage.id === 'flood' ? 0.6 : this.story.rain * 0.3, this.spots.roar * 0.9) }; }

  // Tell the others where we are, and, for the host, where the animals are.
  talk(raw) {
    if (!this.net.together || this.state === 'title') return; this.sent += raw; this.told += raw; const still = this.bird.perched && !this.bird.walking && !(this.bird.perched.seat && this.bird.perched.seat.rail.frame) ? 0.6 : 0.1; if (this.sent > still || (this.bird.perched != null) !== this.wasSat) { this.sent = 0; this.wasSat = this.bird.perched != null; this.net.send({ t: 'p', p: pack(this.bird) }); }
    if (!this.net.guest && this.told > 0.22) { this.told = 0; this.story.s.day = Math.round(this.dayT * 1000) / 1000; this.net.send({ t: 'w', ...this.creatures.snapshot(this.flock, this.cormorants) }); }
  }
  whereAmI() {
    if (this.state === 'play' && this.time > 20 && this.hyacinth.choke(this.bird.pos.z) > 0.35) { this.journal.see('hyacinth'); this.lesson('weeds'); }
    const z = this.bird.pos.z, p = nearestPlace(z); if (p === this.place || Math.abs(p.z - z) > 32) return; const first = !this.place; this.place = p; this.journal.visit(p.name); if (this.litter.river && this.litter.clean(z) < 0.3 && this.time > 90) this.lesson('poor'); if (!first && this.state === 'play' && !this.first.on) this.hud.arrive(p);
  }
  // A football was left out on the river ground.
  kickBall(dt) {
    const b = this.world.ball, me = this.bird, G = 9.8; if (!b || Math.abs(me.pos.z - b.p.z) > 90) return; for (const f of this.flock) if (f.pos.distanceTo(b.p) < 0.55 && f.speed > 2 && !(b.cool > 0)) { b.v.copy(f.vel).multiplyScalar(0.8); b.v.y = Math.abs(b.v.y) * 0.4 + 2.2; b.cool = 0.4; this.fx.slap(); if (f === me) me.vel.multiplyScalar(0.6); } b.cool -= dt; b.v.y -= G * dt; b.p.addScaledVector(b.v, dt); const h = terrainH(b.p.x, b.p.z) + 0.16;
    if (b.p.y < h) { b.p.y = h; b.v.y = Math.abs(b.v.y) > 0.8 ? -b.v.y * 0.55 : 0; b.v.x *= 1 - 1.5 * dt; b.v.z *= 1 - 1.5 * dt; } const gz = b.p.z - this.world.goalZ, gx = Math.abs(b.p.x - this.world.goalX), gy = b.p.y - terrainH(b.p.x, b.p.z); if (Math.abs(gz) > 14 && Math.abs(gz) < 15.4 && gx < 2.3 && gy < 2.3 && !b.won) { b.won = true; this.toast('GOAL!', '#9be7ff'); this.fx.win(); this.journal.see('goal'); setTimeout(() => { b.p.copy(b.home); b.p.y = terrainH(b.p.x, b.p.z) + 0.2; b.v.set(0, 0, 0); b.won = false; }, 2500); } if (b.p.distanceTo(b.home) > 45) { b.p.copy(b.home); b.p.y = terrainH(b.p.x, b.p.z) + 0.2; b.v.set(0, 0, 0); }
    b.mesh.position.copy(b.p); b.mesh.rotation.x += b.v.z * dt * 5; b.mesh.rotation.z -= b.v.x * dt * 5;
  }

  // The kingfisher's eyes. In flight only the nearest shallow fish stand out; sit still a moment and
  // the river gives up the rest, with what each one is worth.
  updateMarkers() {
    const b = this.bird, box = this.hud.el.marks, pts = [], n0 = this.world.nest, play = this.state === 'play', out = play && this.inside < 0.5;
    if (out) {
      const at = V3(n0.x + 0.2, n0.y + 0.6, n0.z), d = at.distanceTo(b.pos), st = this.story.stage.id; if (d > 6 && (this.quiet < 12 || this.story.cry)) pts.push({ at, kind: 'nest', label: `${st === 'gift' ? 'Your mate' : st === 'eggs' ? `Eggs ${Math.round(this.story.s.heat * 100)}% warm ·` : this.story.angry ? 'Angry young!' : 'Nest'} ${Math.round(d)} m`, ...(this.story.cry ? { color: '#ff9a8a' } : {}) });
      const away = (name, p) => { const q = p.distanceTo(b.pos); return q > 6 ? `${name} ${Math.round(q)} m` : name; }; for (const c of this.creatures.crabs.climbers) if (c.state !== 'fall') pts.push({ at: c.p.clone().setY(c.p.y + 0.3), kind: 'crab', label: away('Crab', c.p) }); for (const s of this.creatures.snakes.climbers) pts.push({ at: s.head.clone().setY(s.head.y + 0.3), kind: 'crab', label: away('Snake', s.head) });
      if (b.goHome) pts.push({ at: V3(n0.x + 0.15, n0.y, n0.z), kind: 'perch', label: this.input.touchSeen ? '' : 'E · home' });
      const g = b.landing || this.perches.target; if (g) { const p = g.rail.at(g.t); pts.push({ at: p, kind: 'perch', label: b.landing || this.input.touchSeen ? '' : 'E' }); }
      for (const f of this.friends.values()) if (f.to && !(f.perched && f.perched.kind === 'nest')) { const q = f.pos.distanceTo(b.pos); pts.push({ at: f.pos.clone().setY(f.pos.y + 0.45), kind: 'friend', label: `${f.netted ? `Bite ${f.name} free!` : f.name}${f.unwell && !f.netted ? ', hurt' : ''}${q > 25 ? ` ${Math.round(q)} m` : ''}`, color: f.color }); }
      if (st === 'nest' && !b.carrying && !b.inWater) for (const q of this.twigs.near(b.pos)) { const r = q.p.distanceTo(b.pos); pts.push({ at: q.p.clone().setY(q.p.y + 0.25), kind: 'bin', label: `${q.kind === 'leaf' ? 'Leaf' : 'Twig'}${r > 5 ? ` ${Math.round(r)} m` : ''}`, color: '#e8c98a' }); }
      if (b.carrying && b.carrying.litter && !b.carrying.stuff) { const q = this.litter.nearestBin(b.pos); pts.push({ at: q.p, kind: 'bin', label: `${q.name} ${Math.round(q.p.distanceTo(b.pos))} m`, color: '#b6f09c' }); }
      if (b.carrying && b.carrying.ripe && !b.carrying.weak && !b.carrying.dry) { const q = this.nursery(); if (q) { const r = Math.hypot(q.x - b.pos.x, q.z - b.pos.z), key = this.input.touchSeen ? 'Let go' : 'X'; pts.push({ at: q, kind: 'bin', label: this.shallow(b.pos.x, b.pos.z) ? `Shallows: press ${key}` : `Shallows ${Math.round(r)} m`, color: '#ffd9a0' }); } }
      if (['circle', 'stoop', 'chase'].includes(this.eagle.state)) pts.push({ at: this.eagle.pos.clone(), kind: 'crab', label: this.eagle.state === 'stoop' ? 'Eagle! Turn!' : this.eagle.state === 'chase' ? 'Eagle! Hide!' : 'Eagle' });
      for (const m of this.fishers.men) { const q = m.eye.distanceTo(b.pos); if (!m.g.visible || q > 42) continue; if (m.target === b) pts.push({ at: m.eye.clone().setY(m.eye.y + 0.5), kind: 'crab', label: 'Aiming at you!' }); else if (m.stock && !b.carrying && !b.inWater) pts.push({ at: m.basket.clone(), kind: 'prawn', label: `Fish basket · ${m.watch ? 'he is looking!' : 'he looks away'}`, color: m.watch ? '#ff9a8a' : '#b6f09c' }); }
      for (const q of this.deep.spots.values()) { // luck shared: every bird of the Realm sees where, and how far
        const d = Math.hypot(q.x - b.pos.x, q.z - b.pos.z); let k = null, far = 9; if (b.inWater && !b.carrying) for (const p of q.prawns) { const r = p.p.distanceTo(b.pos); if (!p.gone && r < far) { far = r; k = p; } }
        pts.push(k ? { at: k.p.clone(), kind: 'prawn', label: 'Chemmeen', color: '#ffb98a' } : { at: V3(q.x, U.uLevel.value + (d > 14 ? 1.2 : 0.2), q.z), kind: 'prawn', label: `Chemmeen spotted · ${Math.round(d)} m`, color: '#ffb98a' });
      }
      { const shelf = (this.story.s.shelf || []).length, lame = b.carrying && !b.carrying.litter && [...this.friends.values()].some((f) => f.unwell); if ((b.wound > 0.15 && shelf && !b.carrying) || lame) pts.push({ at: this.deep.trayAt.clone(), kind: 'bin', label: `${lame ? 'Leave it for your friend' : 'Fish on the bridge'} ${Math.round(this.deep.trayAt.distanceTo(b.pos))} m`, color: '#b6f09c' }); }
      if (this.first.on) this.first.points(b, pts); else { this.story.tasks.points(b, pts); this.spots.points(b, pts); this.farm.points(b, pts); this.rival.points(b, pts); this.chakara.points(b, pts); this.cormorants.points(b, pts); }
      for (const p of this.pings) pts.push({ at: p.at, kind: 'ping', label: p.label, color: p.color });
    }
    this.pings = this.pings.filter((p) => (p.t -= 1 / 60) > 0); this.hud.pointers(pts, this.camera);
    const patient = b.perched && b.satFor > CONFIG.patience, reach = patient ? 46 : 15, deep = U.uLevel.value - (patient ? 3.6 : 1.7), v = new THREE.Vector3(); let n = 0; const max = patient ? 18 : 7;
    if (play && !b.inWater && out && !b.carrying) for (const f of this.creatures.fish) {
      if (f.absent || f.pos.y < deep || Math.abs(f.pos.z - b.pos.z) > reach) continue; const d = f.pos.distanceTo(b.pos); if (d > reach || (f.school && f.id % (patient ? 3 : 2))) continue; v.copy(f.pos).project(this.camera); if (v.z > 1 || Math.abs(v.x) > 0.97 || Math.abs(v.y) > 0.97) continue;
      const el = box.children[n] || box.appendChild(document.createElement('i')); el.style.left = `${(v.x + 1) / 2 * 100}%`; el.style.top = `${(1 - v.y) / 2 * 100}%`; el.style.opacity = `${(0.3 + 0.65 * (1 - d / reach)) * (patient ? Math.min(1, (b.satFor - CONFIG.patience) * 1.2) : 0.8)}`; el.className = f.kind; const label = patient && !f.school ? (f.weak ? `${f.name}, weak` : f.age === 'ripe' ? `${f.name}, full of eggs` : f.age === 'young' ? 'Too small' : `${f.name} ${points(f.kind, false, Date.now())}`) : ''; if (el.dataset.name !== label) el.dataset.name = label; if (++n >= max) break;
    }
    for (let i = n; i < box.children.length; i++) box.children[i].style.opacity = '0';
  }

  checkNest(dt) {
    const b = this.bird, p = b.perched, home = p && p.kind === 'nest', st = this.story.stage.id, mate = p && p.spot && p.spot.mate && st !== 'eggs'; this.feedT += dt;
    if (home && b.carrying && b.carrying.stuff) { const k = b.carrying.kind; b.dropFish(); if (st === 'nest') this.story.act('build', { k }); else this.toast('The nest is ready. She does not need it', '#cfe6ea'); }
    if ((home || mate) && b.carrying && !b.swallow && !b.carrying.litter && !(b.carrying.alive && mate && b.whack > 0)) { const f = b.carrying; b.carrying = null; b.whack = 0; this.feedT = 0; this.story.act('feed', { k: f.kind, planned: !!f.planned, sick: !!f.sick, weak: !!f.weak, stolen: !!f.stolen, ripe: !!f.ripe, young: !!f.young }); }
    if (b.fishMesh && !b.carrying && (!(home || mate) || this.feedT > (mate ? 0.7 : 1.7))) b.dropFish(); // the fish stays in the bill until it is handed over
  }

  // For your own kiss the view glides round to the river side, and back again.
  kissCamera(raw) {
    const K = this.mate.kiss, b = this.bird, on = K && K.bird === b && b.perched && b.perched.kind !== 'nest' && K.t < 3.2 && !this.input.is('flap'); this.kissW = approach(this.kissW || 0, on ? 1 : 0, on ? 3.2 : 4, raw); if (this.kissW < 0.004) return;
    const cam = this.camera, w = smoothstep(0, 1, this.kissW), m = this.mate.pos, x = (b.pos.x + m.x) / 2, y = (b.pos.y + m.y) / 2 + 0.06, z = (b.pos.z + m.z) / 2, far = cam.aspect < 1 ? 1.75 : 1.15, was = cam.quaternion.clone();
    cam.position.lerp(V3(x + far, y + 0.12, z + 0.22), w); cam.up.set(0, 1, 0); cam.lookAt(x, y + 0.05, z); cam.quaternion.slerpQuaternions(was, cam.quaternion.clone(), w);
  }

  updateCamera(raw) {
    const b = this.bird, cam = this.camera, C = CONFIG.camera, V = THREE.Vector3; let fov;
    // The view changes for a dive only when the button is held, and then gently. Short taps, to come down bit by bit, must not rock the picture.
    this.tuckT = b.tucked ? Math.min((this.tuckT || 0) + raw, 0.6) : Math.max((this.tuckT || 0) - raw * 3, 0); const dive = this.camDive = approach(this.camDive || 0, smoothstep(0.18, 0.5, this.tuckT), 6, raw); this.camDip = approach(this.camDip || 0, b.inWater ? 1 : dive, 9, raw);
    if (this.state === 'title') { // a slow turn around the bird on its branch
      const wide = cam.aspect > 1.1, to = LOBBY[Math.min(this.shot?.() ?? 0, LOBBY.length - 1)] || LOBBY[0], L = this.lobby ||= { ...to }; for (const k in to) L[k] = approach(L[k], to[k], 2.2, raw);
      const a = b.yaw + L.a + Math.sin(this.wall * 0.12) * L.sway, d = L.d * (wide ? 1 : 1.25), r = new V(Math.cos(a), 0, -Math.sin(a)), side = wide ? L.side : 0;
      cam.position.set(b.pos.x + Math.sin(a) * d, b.pos.y + L.h, b.pos.z + Math.cos(a) * d); cam.up.set(0, 1, 0);
      cam.lookAt(b.pos.x - r.x * side, b.pos.y + (wide ? L.y : L.y - L.drop), b.pos.z - r.z * side); cam.fov = 46; cam.updateProjectionMatrix(); this.camYaw = b.yaw; this.camPitch = 0; return;
    }
    if (this.view !== 'bird' && !b.floating) { fov = this.eyes.camera(raw, this);
    } else {
      // The rig is rigid: only its direction and length ease, so the bird holds its place low in the frame.
      // Heading and pitch ease on their own, so the view can never roll over, whatever the bird bumps into.
      const still = b.perched || b.speed < 1.5, wander = this.quiet > 14 && b.perched ? Math.min((this.quiet - 14) / 12, 1) * Math.sin((this.quiet - 14) * 0.07) * 1.9 : 0; // resting: the view wanders
      const pitch = still ? -0.06 : clamp(Math.atan2(b.vel.y * lerp(0.75, 1, this.camDip), b.hSpeed), -1.4, 1.4), k = 1 - Math.exp(-(b.perched ? 2.6 : lerp(6.5, 9, dive)) * raw);
      const L = this.look; if (L.on) { const q = 1 - Math.exp(-20 * raw); this.camYaw += turnTo(this.camYaw, L.yaw + (this.quiet > 14 ? wander * 0.3 : 0)) * q; this.camPitch += (L.pitch - this.camPitch) * q; } else { this.camYaw += turnTo(this.camYaw, b.yaw + wander) * k; this.camPitch += (pitch - this.camPitch) * k; }
      // Close to the bank there is no room behind a bird that faces the river: look along the bank instead.
      const near = clamp((W.wallTop + 0.4 - b.pos.y) / 0.8, 0, 1) * clamp((W.wallZ - Math.abs(b.pos.z)) / 2, 0, 1), room = lerp(1, clamp((b.pos.x - W.wallX - 0.6) / this.camBack, -0.16, 1), near);
      if (near > 0 && b.pos.x > W.wallX - 1.7 && Math.sin(this.camYaw) > room) { const q = Math.asin(room); this.camYaw = Math.cos(this.camYaw) >= 0 ? q : Math.PI - q; if (L.on) L.yaw = this.camYaw; }
      const flat = Math.cos(this.camPitch); this.camDir.set(Math.sin(this.camYaw) * flat, Math.sin(this.camPitch), Math.cos(this.camYaw) * flat);
      this.camBack = approach(this.camBack, lerp(b.inWater ? 1.2 : C.back, 1.45, dive) + clamp(b.speed - 10, 0, 25) * 0.008, 5, raw); this.camUp = approach(this.camUp, b.inWater ? 0.34 : lerp(C.up, 0.4, dive), 5, raw);
      this.splitCam = false; if (b.floating) { // on the water: the lens sits right at the surface, half in and half out
        const c = this.camYaw, lv = U.uLevel.value; let d = 0.95 * Math.min(1.6, this.zoomed || 1); while (d > 0.3 && !(terrainH(b.pos.x - Math.sin(c) * d, b.pos.z - Math.cos(c) * d) < lv - 0.35)) d -= 0.1; const x = b.pos.x - Math.sin(c) * d + Math.cos(c) * 0.16, z = b.pos.z - Math.cos(c) * d - Math.sin(c) * 0.16, tilt = L.on ? clamp(this.camPitch, -0.5, 0.45) : -0.03;
        cam.position.set(x, lv + 0.03, z); cam.up.set(0, 1, 0); cam.lookAt(x + Math.sin(c) * Math.cos(tilt), lv + 0.03 + Math.sin(tilt), z + Math.cos(c) * Math.cos(tilt)); this.splitCam = true; cam.fov = approach(cam.fov, 66, 6, raw); cam.updateProjectionMatrix(); return;
      }
      const right = new V(-Math.cos(this.camYaw), 0, Math.sin(this.camYaw)), up = new V().crossVectors(right, this.camDir).normalize(), p = cam.position;
      p.copy(b.pos).addScaledVector(this.camDir, -this.camBack * (this.zoomed || 1)).addScaledVector(up, this.camUp * Math.sqrt(this.zoomed || 1));
      const surf = this.water.heightAt(p.x, p.z), settled = b.time - b.lastTransition > 0.22, wet = this.water.over(p.x, p.z);
      if (wet && settled) p.y = b.inWater ? Math.min(p.y, surf - 0.14) : Math.max(p.y, surf + 0.16);
      if (Math.abs(p.z) < W.wallZ && p.y < W.wallTop + 0.4 && p.x < W.wallX + 0.6 && b.pos.x > W.wallX - 0.3) p.x = W.wallX + 0.6;
      p.y = Math.max(p.y, groundH(p.x, p.z) + 0.22);
      { const S = this.world.solid; S.gather(b.pos); const k = S.open(b.pos, p, true); this.camRoom = k < 1 ? Math.min(k, this.camRoom) : approach(this.camRoom, 1, 3, raw); if (this.camRoom < 0.995) p.lerpVectors(b.pos, p, Math.max(0.16, this.camRoom - 0.1)); S.push(p, 0.11, S.wide); } // no wall between the bird and its camera
      const look = b.pos.clone().addScaledVector(this.camDir, 7).addScaledVector(up, this.camUp - lerp(1.15, 0.6, this.camDip)); // a little downward, so the river fills the frame
      cam.up.copy(up); cam.lookAt(look); cam.rotateZ(-b.roll * 0.20);
      fov = lerp(C.fov + clamp(b.speed - 7, 0, 14) * 0.7, C.diveFov, dive);
    }
    if (cam.aspect < 1) fov += 24 * Math.min(1, (1 - cam.aspect) * 1.6); // tall screens see less to the sides
    if (this.shake > 0.01) cam.position.add(new V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(this.shake * 0.04));
    cam.fov = approach(cam.fov, fov, 5, raw); cam.updateProjectionMatrix();
  }
}

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('game'), antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: location.search.includes('debug') });
renderer.debug.checkShaderErrors = !APP && !document.querySelector('meta[name="version"]'); // asking each program whether it is well makes everybody wait: only while building the game
const STEPS = 100; // about how many the plan above has, for the percentage
loadAssets(renderer, (k) => door.progress(k))
  .then(() => new Promise((r) => setTimeout(r, 30)), (e) => { door.lost(); throw e; }).then(async () => {
    const g = new Game(renderer); await pace(g.grow(), (n) => door.growing(n / STEPS)); await g.wake(); window.game = g; door.open(g); setTimeout(() => sharpen(renderer, () => g.pipeline.quality === 'low' || g.pipeline.quality === 'light' && g.device.weak), 2500);
  })
  .catch((e) => { console.error(e); door.broken('The river could not start on this device. Please refresh the page.'); });
