// Ponman's little server, for Cloudflare Workers.
//   Room   one per Realm (called `team` in the code): up to four birds, who passes messages for whom, the shared nest and the score
//   Board  one for everybody: this week's teams
//   Pad    one per computer that is steered by a phone: introduces the two, and keeps nothing
// The game itself runs in the browsers. One of them (the host) looks after the nest and the animals.
import { DurableObject } from 'cloudflare:workers';
import { HIDDEN } from './hidden.js';
import { PAD_CODE } from '../src/padlink.js';
import { take } from './notes.js';
import { count } from './count.js';
import { admin } from './admin.js';
import { newCode, TASK_POINTS, TASK_MOST, tidy, dare, crashCost, TEAM_MAX, KINDS, CHICK_POINTS, CODE, clean, points, weekNo, newRiver, age, putBack, build, health, ZONES, LITTER_POINTS, WORKS, FREE_POINTS, STEAL_POINTS, CUT_POINTS, RUN_POINTS, FRY_DAYS, SPAWN_POINTS, SPAWN_REST, SMALL_COST, hatch, KEEPER_POINTS, BUILD_POINTS, WARM_POINTS, STEP_POINTS, SEASON_POINTS, levelOf, levelName } from '../src/rules.js';

const APPS = ['https://localhost', 'capacitor://localhost']; // what the phone app calls itself, on Android and on iPhone
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
// How often one internet address may do something in a minute. The address is only counted, never kept. An office or a
// college shares one address, so the numbers are generous. Without the binding (an old copy of the settings) nothing is limited.
const may = async (limiter, ip) => { try { return !limiter || (await limiter.limit({ key: ip || 'unknown' })).success; } catch { return true; } };
const sameHost = (from, host) => { try { return new URL(from).host === host; } catch { return false; } };
const POST_REST = 12e4; // ms between two tellings of the board
const board = (env) => env.BOARD.get(env.BOARD.idFromName('world'));

export default {
  async fetch(req, env) {
    const url = new URL(req.url), [, api, what, code] = url.pathname.split('/');
    if (api !== 'api') return env.ASSETS.fetch(req);
    const ip = req.headers.get('cf-connecting-ip'), from = req.headers.get('origin'), app = APPS.includes(from), open = (r) => { if (app) r.headers.set('access-control-allow-origin', from); return r; };
    if (what === 'note' && req.method === 'OPTIONS' && app) return new Response(null, { status: 204, headers: { 'access-control-allow-origin': from, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type' } });
    if (what === 'note' && req.method === 'POST') { if (!app && !sameHost(from, url.host)) return json({ error: 'origin' }, 403); return open(json(...await take(req, env.NOTES, () => may(env.WRITES, ip)))); }
    if (what === 'count' && req.method === 'POST') { if (!sameHost(req.headers.get('origin'), url.host)) return json({ error: 'origin' }, 403); return json(...await count(req, env.NOTES, () => may(env.COUNTS, ip))); }
    if (what === 'admin' && !code && (req.method === 'GET' || req.method === 'POST')) { if (req.method === 'POST' && !sameHost(req.headers.get('origin'), url.host)) return json({ error: 'origin' }, 403); return json(...await admin(req, env, board(env), () => may(env.KEYS, ip))); }
    if (req.method !== 'GET') return json({ error: 'method' }, 405);
    if (!(await may(what === 'room' || what === 'pad' ? env.OPENS : env.ASKS, ip))) return json({ error: 'slow down' }, 429);
    if (what === 'board') return open(json(await board(env).top(String(url.searchParams.get('me') || '').slice(0, 20))));
    if (what === 'pad') {
      if (!PAD_CODE.test(code || '')) return json({ error: 'code' }, 404); if (req.headers.get('upgrade') !== 'websocket') return json({ error: 'websocket' }, 426);
      if (from && !sameHost(from, url.host)) return json({ error: 'origin' }, 403); return env.PAD.get(env.PAD.idFromName(code)).fetch(req);
    }
    if (!CODE.test(code || '')) return json({ error: 'code' }, 404);
    const room = env.ROOM.get(env.ROOM.idFromName(code));
    if (what === 'team') return open(json(await room.about(String(url.searchParams.get('me') || '').slice(0, 8), String(url.searchParams.get('p') || '').slice(0, 8))));
    if (what === 'room') {
      if (req.headers.get('upgrade') !== 'websocket') return json({ error: 'websocket' }, 426);
      if (from && !app && !sameHost(from, url.host)) return json({ error: 'origin' }, 403);
      return room.fetch(req);
    }
    return json({ error: 'path' }, 404);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.rate = new Map(); ctx.blockConcurrencyWhile(async () => { this.team = (await ctx.storage.get('team')) || null; }); }
  // Whoever made the Realm looks after its door. Once the invite link has been changed, newcomers need the new one
  // (code and pass); birds that already belong here do not.
  owner() { const T = this.team; return T.members[T.owner] ? T.owner : Object.keys(T.members)[0]; }
  welcome(p) { return !this.team.pass || p === this.team.pass; }
  async door(ws, a, m) {
    const T = this.team; if (this.owner() !== a.key) return;
    if (m.do === 'out') { const k = Object.keys(T.members).find((q) => T.members[q].pid === m.who); if (!k || k === a.key) return; delete T.members[k]; for (const b of this.birds()) if (b.a.key === k) { b.ws.serializeAttachment({}); b.ws.close(4003, 'out'); } }
    if (m.do === 'out' || m.do === 'new') { T.pass = newCode(); await this.save(); this.tell({ t: 'pass', p: T.pass }); this.tell(this.roster()); this.tell(this.score()); await this.post(); }
    const here = new Set(this.birds().map((b) => b.a.pid)); ws.send(JSON.stringify({ t: 'door', folk: Object.entries(T.members).filter(([k]) => k !== a.key).map(([, q]) => [q.pid, q.name, q.last, here.has(q.pid)]) }));
  }
  about(me, p) { // for the front door: who else is playing, and how many are not
    if (!this.team || (!this.welcome(p) && !Object.values(this.team.members).some((m) => m.pid === me))) return { error: 'none' }; const on = this.birds().filter((b) => b.a.pid !== me), here = new Set(on.map((b) => b.a.pid));
    return { name: this.team.name, level: levelOf(this.life()), on: on.map((b) => b.a.name).slice(0, TEAM_MAX), off: Object.values(this.team.members).filter((m) => m.pid !== me && !here.has(m.pid)).length };
  }
  birds() { return this.ctx.getWebSockets().map((ws) => ({ ws, a: ws.deserializeAttachment() })).filter((b) => b.a && b.a.pid).sort((p, q) => !!p.a.away - !!q.a.away || p.a.at - q.a.at || p.a.seq - q.a.seq); }
  save() { return this.ctx.storage.put('team', this.team); }

  // Lines that never said who they are make room for new ones, so nobody can fill a Realm's door with silent ones.
  fetch(req) {
    const idle = this.ctx.getWebSockets().filter((ws) => ws.readyState === 1).map((ws) => ({ ws, a: ws.deserializeAttachment() || {} })).filter((q) => !q.a.pid).sort((p, q) => (p.a.at || 0) - (q.a.at || 0)); for (const { ws } of idle.slice(0, Math.max(0, idle.length - 7))) ws.close(1008, 'silent');
    const [mine, theirs] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(theirs); theirs.serializeAttachment({ at: Date.now(), ip: req.headers.get('cf-connecting-ip') || '' }); return new Response(null, { status: 101, webSocket: mine });
  }
  tell(msg, except) { const s = JSON.stringify(msg); for (const { ws } of this.birds()) if (ws !== except) try { ws.send(s); } catch { /* it is closing */ } }
  roster(skip) { const b = this.birds().filter((x) => x.ws !== skip); return { t: 'who', host: b[0]?.a.pid || null, on: b.map((x) => [x.a.pid, x.a.name]) }; }
  // every point the Realm ever earned; older ones start from what is known of them
  life() { const T = this.team; return T.life ?? (T.life = T.seasons * 80 + T.score); }
  rise(n) { const T = this.team, was = levelOf(this.life()); T.life += n; const is = levelOf(T.life); if (is > was) { this.note(`${T.name} reached level ${is}: ${levelName(is)}`); this.tell({ t: 'level', n: is }); } }
  // a level of the season is done: the same for every bird that is flying
  async all(n, to) { const T = this.team, ms = this.birds().map((b) => T.members[b.a.key]).filter(Boolean); for (const m of ms) { m.score += n; T.score += n; } this.river(); T.river.purse += n; this.rise(n * ms.length); this.tell({ t: 'bonus', n, to }); await this.save(); this.tell(this.score()); this.tell(this.river()); await this.post(); }
  score() { this.life(); const T = this.team, w = weekNo(Date.now()); if (T.week !== w) { T.week = w; T.score = 0; for (const m of Object.values(T.members)) m.score = 0; } return { t: 'score', score: T.score, life: T.life, seasons: T.seasons, id: T.id, members: Object.entries(T.members).map(([, m]) => [m.pid, m.name, m.score]).sort((a, b) => b[2] - a[2]).slice(0, 8) }; }
  river() { const r = this.team.river || (this.team.river = newRiver(Date.now())); return { t: 'river', r: age(r, Date.now()) }; }
  note(text) { this.team.diary = [...this.team.diary, [Date.now(), text]].slice(-12); }

  // Voice for friends whose browsers cannot reach each other: how many it is for, their six-letter ids, the sound.
  // It is handed on with the speaker's id in front, and never kept.
  sound(ws, b) {
    if (b.length > 700) return ws.close(1009, 'too big'); const now = Date.now(), all = this.spoke || (this.spoke = new WeakMap()), r = all.get(ws) || { t: now, n: 0 }; if (now - r.t > 1000) { r.t = now; r.n = 0; } all.set(ws, r); if (++r.n > 40) { if (r.n > 200) ws.close(1008, 'too fast'); return; }
    const a = ws.deserializeAttachment() || {}, n = b[0], from = 1 + n * 6; if (!a.pid || !(n >= 1 && n <= 3) || b.length <= from) return; const to = new Set(); for (let i = 0; i < n; i++) to.add(String.fromCharCode(...b.subarray(1 + i * 6, 7 + i * 6)));
    const m = new Uint8Array(6 + b.length - from); for (let k = 0; k < 6; k++) m[k] = a.pid.charCodeAt(k); m.set(b.subarray(from), 6); for (const q of this.birds()) if (q.ws !== ws && to.has(q.a.pid)) try { q.ws.send(m); } catch { /* it is closing */ }
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string') return this.sound(ws, new Uint8Array(raw)); if (raw.length > 6000) return ws.close(1009, 'too big');
    const now = Date.now(), r = this.rate.get(ws) || { t: now, n: 0 }; if (now - r.t > 1000) { r.t = now; r.n = 0; } this.rate.set(ws, r); if (++r.n > 40) { if (r.n > 200) ws.close(1008, 'too fast'); return; }
    let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
    const a = ws.deserializeAttachment() || {};
    if (m.t === 'hi') return a.pid ? undefined : this.join(ws, m, now);
    if (!a.pid || !this.team) return;
    // A host whose phone fell asleep goes silent without a word, and then nobody counts what the others feed. After ten
    // seconds another bird takes over; the first sound from the sleeper wakes it again.
    this.heard = this.heard || new Map(); this.heard.set(ws, now); if (a.dozed && m.t !== 'away') { ws.serializeAttachment({ ...a, away: false, dozed: false }); this.tell(this.roster()); if (m.t === 's' || m.t === 'w') return; /* what it slept with is old news */ }
    else { const top = this.birds()[0]; if (top && top.ws !== ws && !top.a.away && !a.away) { if (!this.heard.has(top.ws)) this.heard.set(top.ws, now); else if (now - this.heard.get(top.ws) > 1e4) { top.ws.serializeAttachment({ ...top.a, away: true, dozed: true }); this.tell(this.roster()); } } }
    if (m.t === 'p') { if (Array.isArray(m.p) && m.p.length <= 10 && m.p.every(Number.isFinite)) this.tell({ t: 'p', i: a.pid, p: m.p }, ws); return; }
    if (m.t === 'away') { ws.serializeAttachment({ ...a, away: !!m.v, dozed: false }); this.tell(this.roster()); return; } // a hidden tab stands still, so somebody else must be host
    const isHost = this.birds()[0]?.ws === ws;
    if (m.t === 'w') { if (isHost) this.tell({ t: 'w', f: m.f, h: m.h, c: m.c, k: m.k }, ws); return; } // the animals, from the host
    if (m.t === 's') { if (isHost && m.s && typeof m.s === 'object') { this.team.season = m.s; this.tell({ t: 's', s: m.s }, ws); if (m.keep) await this.save(); } return; }
    if (m.t === 'say') { if (typeof m.k === 'string' && m.k.length < 12) this.tell({ t: 'say', i: a.pid, k: m.k, at: Array.isArray(m.at) ? m.at.slice(0, 3).map(Number) : null }, ws); return; }
    if (m.t === 'door') return this.door(ws, a, m);
    if (m.t === 'txt') { // a friend's own words: to this Realm only, at most five in ten seconds, never kept
      const x = tidy(m.x), all = this.wrote || (this.wrote = new WeakMap()), w = (all.get(ws) || []).filter((t) => now - t < 1e4); if (!x || w.length >= 5) return; w.push(now); all.set(ws, w); this.tell({ t: 'txt', i: a.pid, x }, ws); return;
    }
    if (m.t === 'v' && m.d && typeof m.d === 'object') { // introducing two browsers for voice
      const s = JSON.stringify({ t: 'v', i: a.pid, d: m.d }), to = typeof m.to === 'string' ? m.to : null; if (!to && (m.d.sdp || m.d.ice)) return;
      for (const b of this.birds()) if (b.ws !== ws && (!to || b.a.pid === to)) try { b.ws.send(s); } catch { /* it is closing */ } return;
    }
    if (m.t === 'a' && typeof m.a === 'string' && m.a.length < 12) {
      const d = m.d && typeof m.d === 'object' ? m.d : {}; await this.count(a, m.a, d, now, isHost); if (m.a === 'lost') ws.send(JSON.stringify({ t: 'lost', n: d.n || 0 })); if (m.a === 'skill' || m.a === 'crash') { if (m.a === 'skill' || d.got) ws.send(JSON.stringify({ t: 'skill', n: d.got || 0 })); return; } this.tell({ t: 'a', i: a.pid, a: m.a, d }, ws);
    }
  }

  async join(ws, m, now) {
    const key = String(m.key || ''); if (!/^[a-f0-9]{32}$/.test(key)) return ws.close(1008, 'key');
    if (!this.team) {
      if (!m.make) { ws.send(JSON.stringify({ t: 'no', why: 'none' })); return ws.close(1000, 'none'); }
      if (!(await may(this.env.MAKES, (ws.deserializeAttachment() || {}).ip))) return ws.close(1013, 'slow down');
      if (!this.team) /* two may knock at once */
      this.team = { id: crypto.randomUUID().slice(0, 8), name: clean(m.team, 22, 'River friends'), owner: key, members: {}, week: weekNo(now), score: 0, seasons: 0, season: null, diary: [], made: now };
    }
    if (!this.team.members[key] && Object.keys(this.team.members).length && !this.welcome(m.pass)) { ws.send(JSON.stringify({ t: 'no', why: 'pass' })); return ws.close(1000, 'pass'); }
    const T = this.team, on = this.birds(), twin = on.find((b) => T.members[key] && b.a.pid === T.members[key].pid);
    if (twin) { twin.ws.serializeAttachment({}); twin.ws.close(4001, 'opened somewhere else'); } // the same person in a second tab
    if (on.length - (twin ? 1 : 0) >= TEAM_MAX) { ws.send(JSON.stringify({ t: 'no', why: 'full' })); return ws.close(1000, 'full'); }
    let me = T.members[key]; const last = me ? me.last : now;
    if (!me) { const boss = this.owner(), old = Object.entries(T.members).filter(([k]) => k !== boss).sort((p, q) => p[1].last - q[1].last); if (old.length >= 23) delete T.members[old[0][0]]; me = T.members[key] = { pid: crypto.randomUUID().slice(0, 6), name: '', score: 0, last: now }; }
    me.name = clean(m.name, 16, 'Ponman'); if (now - last > 6e5) me.run = 0; me.last = now; /* ten minutes away is a new flight */ this.seq = (this.seq || 0) + 1; ws.serializeAttachment({ pid: me.pid, name: me.name, at: twin ? twin.a.at : now, seq: this.seq, key }); // a line that broke and came back keeps its place, so the host stays the host
    const score = this.score(); await this.save(); await this.ctx.storage.setAlarm(now + 120 * 864e5); // a nest nobody visits for four months is cleared away
    ws.send(JSON.stringify({ t: 'ok', me: me.pid, pass: T.pass, mine: this.owner() === key, team: T.name, season: T.season, news: T.diary.filter((d) => d[0] > last).map((d) => d[1]).slice(-5) }));
    this.tell(this.roster()); this.tell(score); this.tell(this.river());
  }

  // Points are only ever given here.
  async count(a, act, d, now, isHost) {
    const T = this.team, me = T.members[a.key]; if (!me) return; let got = 0; this.score(); const S = T.season && typeof T.season === 'object' ? T.season : {}, extra = S.stage >= 1 && S.keeper === me.pid ? KEEPER_POINTS : 0;
    if (act === 'small' || (act === 'feed' && d.young && !d.weak)) { const n = Math.min(SMALL_COST, me.score, T.score); if (!n) return; me.score -= n; T.score -= n; me.run = Math.max(0, (me.run || 0) - n); await this.save(); this.tell(this.score()); return this.post(); } // too small to be eaten: your own points, never your friends'
    if (act === 'spawn' && now - (me.spawnAt || 0) > SPAWN_REST) { me.spawnAt = now; this.river(); hatch(T.river, now); T.river.purse += got = SPAWN_POINTS; T.spawned = (T.spawned || 0) + 1; if (T.spawned % 3 === 1) this.note(`${me.name} set a fish full of eggs free in the shallows`); }
    if (act === 'feed' && !d.weak && KINDS.includes(d.k) && now - (me.fedAt || 0) > 2500) { me.fedAt = now; const team = this.birds().length > 1; got = points(d.k, !!d.planned && team, now, !!d.sick || !!d.ripe) + (d.stolen && now - (me.hot || 0) < 6e5 ? STEAL_POINTS : 0) + extra; if (d.stolen) me.hot = 0; this.river(); T.river.purse += got; T.food = (T.food || 0) + 1; if (d.k === 'kuyil') this.note(`${me.name} brought home a kuyil!`); else if (T.food % 6 === 0) this.note(`${me.name} has been feeding the nest`); }
    if (act === 'safe' && (T.food || 0) >= 5 && (T.safe || 0) < 3) { T.safe = (T.safe || 0) + 1; got = CHICK_POINTS; this.river(); T.river.purse += got; this.note(`${me.name} led a young one out of the flood`); }
    if (act === 'build' && !S.tale && S.stage === 1 && now - (me.builtAt || 0) > 2500 && (T.built || 0) < 12) { me.builtAt = now; T.built = (T.built || 0) + 1; this.river(); T.river.purse += got = BUILD_POINTS + extra; }
    if (act === 'crash') { d.got = 0; if (now - (me.crashAt || 0) < 700) return; me.crashAt = now; const n = crashCost(d.n, me.score, T.score); if (!n) return; d.got = -n; me.score -= n; T.score -= n; me.run = Math.max(0, (me.run || 0) - n); await this.save(); this.tell(this.score()); return this.post(); }
    if (act === 'skill') { d.got = now - (me.fineAt || 0) < 900 ? 0 : dare(me, d.n, now); me.fineAt = now; if (d.got) { this.river(); T.river.purse += got = d.got; } }
    if (act === 'warm' && !S.tale && S.stage === 2 && now - (me.warmAt || 0) > 25e3) { me.warmAt = now; this.river(); T.river.purse += got = WARM_POINTS + extra; }
    if (act === 'spot' && S.tale >= 1 && now - (me.taskAt || 0) > 1200 && (T.tasks || 0) < TASK_MOST) { me.taskAt = now; T.tasks = (T.tasks || 0) + 1; this.river(); T.river.purse += got = TASK_POINTS; }
    if (act === 'step') { if (!isHost || !Number.isInteger(d.to) || d.to <= (T.step || 0) || d.to >= STEP_POINTS.length || now - (T.stepAt || 0) < 2e4) return; T.step = d.to; T.stepAt = now; return this.all(STEP_POINTS[d.to], d.to); }
    if (act === 'season' && isHost && (T.food || 0) + (T.tasks || 0) >= 5 && now - (T.seasonAt || 0) > 60000) { T.seasonAt = now; T.food = T.tasks = T.safe = T.step = T.built = 0; T.stepAt = now; T.seasons++; this.note(`Season ${T.seasons} is complete`); return this.all(SEASON_POINTS, 5); }
    if (act === 'litter' && Number.isInteger(d.z) && d.z >= 0 && d.z < ZONES && now - (me.litterAt || 0) > 2500) { me.litterAt = now; this.river(); putBack(T.river, d.z, now); got = LITTER_POINTS; if (T.river.picked % 10 === 0) this.note(`${T.river.picked} pieces of litter are out of the river`); }
    if (act === 'free' && now - (me.freeAt || 0) > 6000) { me.freeAt = now; this.river(); T.river.purse += got = FREE_POINTS; }
    if (act === 'steal' && now - (me.stoleAt || 0) > 45e3) me.stoleAt = me.hot = now; // the extra points come when the fish is brought home
    if (act === 'open' && now - (T.openAt || 0) > 24e4) { T.openAt = now; this.river(); T.river.fry = now + FRY_DAYS * 864e5; T.river.purse += got = RUN_POINTS; this.note(`${me.name} opened the trap, and the fish ran up to breed`); }
    if (act === 'trap') me.trapAt = now;
    if (act === 'cut') { const f = Object.values(T.members).find((q) => q.pid === d.who); if (f && f !== me && now - (f.trapAt || 0) < 12e4) { f.trapAt = 0; this.note(`${me.name} bit ${f.name} out of a net`); if (now - (me.cutAt || 0) > 18e4) { me.cutAt = now; got = CUT_POINTS; this.river(); T.river.purse += got; } } }
    if (act === 'lost') { d.n = Math.max(0, Math.min(me.run || 0, me.score, T.score)); me.run = 0; me.trapAt = 0; me.score -= d.n; T.score -= d.n; await this.save(); this.tell(this.score()); return this.post(); } // the points of this flight, no more; the coins stay with the river
    if (act === 'work') { this.river(); if (!build(T.river, String(d.w), d.z, now)) return; this.note(`${me.name}: ${WORKS[d.w].name}`); await this.save(); this.tell(this.river()); return this.post(); }
    if (!got && act !== 'season') return;
    me.score += got; T.score += got; this.rise(got); me.run = (me.run || 0) + got; me.last = now; await this.save(); this.tell(this.score()); this.tell(this.river()); await this.post();
  }
  // The board hears of a Realm at most every two minutes, and always when somebody leaves: each telling is four rows of
  // the day's writing allowance, a point saved here only one. `sent` is kept with the Realm, for a sleeping room forgets the rest.
  async post(leaving) {
    const T = this.team, s = this.score(), now = Date.now(), river = Math.round(health(this.river().r) * 100), is = [T.name, T.week, T.score, T.life, T.seasons, river].join('|'), [at, was] = T.sent || [0, '']; if (is === was || (!leaving && now - at < POST_REST)) return;
    T.sent = [now, is]; await this.save(); await board(this.env).put({ id: T.id, name: T.name, week: T.week, score: T.score, seasons: T.seasons, life: T.life, river, members: s.members.filter((m) => m[2] > 0).map((m) => [m[1], m[2]]).slice(0, 6) });
  }

  async gone(ws) { const a = ws.deserializeAttachment(); this.rate.delete(ws); this.heard?.delete(ws); if (!a || !a.pid) return; const me = this.team?.members[a.key]; ws.serializeAttachment({}); if (me) { me.last = Date.now(); await this.save(); } this.tell(this.roster(ws), ws); if (me && (this.team.sent || this.team.score)) await this.post(true); }
  async webSocketClose(ws) { await this.gone(ws); try { ws.close(1000); } catch { /* closed already */ } } // without an answer the other side hangs half-closed
  async webSocketError(ws) { await this.gone(ws); }
  async alarm() { if (this.birds().length) return this.ctx.storage.setAlarm(Date.now() + 864e5); await this.ctx.storage.deleteAll(); this.team = null; }
}

// A computer and the phone that steers it. Whatever one says goes to the other, and nothing is stored.
export class Pad extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.rate = new Map(); }
  one(as, but) { return this.ctx.getWebSockets(as).find((ws) => ws !== but && ws.readyState === 1 && !(ws.deserializeAttachment() || {}).gone); }
  fetch(req) {
    const q = new URL(req.url).searchParams, as = q.get('as'), key = q.get('k') || ''; if ((as !== 'screen' && as !== 'phone') || !/^[a-f0-9]{16}$/.test(key)) return json({ error: 'who' }, 400);
    const [mine, theirs] = Object.values(new WebSocketPair()), old = this.one(as), other = this.one(as === 'screen' ? 'phone' : 'screen'); this.ctx.acceptWebSocket(theirs, [as]); theirs.serializeAttachment({ as, key });
    if (as === 'screen' && old && old.deserializeAttachment().key !== key) { theirs.serializeAttachment({ as, key, gone: true }); theirs.send('{"t":"no"}'); return new Response(null, { status: 101, webSocket: mine }); } // nobody can pretend to be your computer
    if (old) { old.serializeAttachment({ ...old.deserializeAttachment(), gone: true }); old.close(4001, 'opened somewhere else'); } // the phone that scanned last steers
    theirs.send(JSON.stringify({ t: 'there', v: !!other })); if (other) other.send('{"t":"there","v":true}'); return new Response(null, { status: 101, webSocket: mine });
  }
  webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 6000) return ws.close(1009, 'too big'); const a = ws.deserializeAttachment() || {}; if (a.gone) return ws.close(4003, 'taken');
    const now = Date.now(), r = this.rate.get(ws) || { t: now, n: 0 }; if (now - r.t > 1000) { r.t = now; r.n = 0; } this.rate.set(ws, r); if (++r.n > 90) { if (r.n > 400) ws.close(1008, 'too fast'); return; }
    if (raw.startsWith('{"t":"there"')) return; const to = this.one(a.as === 'screen' ? 'phone' : 'screen'); if (to) try { to.send(raw); } catch { /* it is closing */ }
  }
  gone(ws) { const a = ws.deserializeAttachment() || {}; this.rate.delete(ws); if (a.gone) return; ws.serializeAttachment({ ...a, gone: true }); const to = this.one(a.as === 'screen' ? 'phone' : 'screen'); if (to && !this.one(a.as, ws)) try { to.send('{"t":"there","v":false}'); } catch { /* it is closing */ } }
  async webSocketClose(ws) { await this.gone(ws); try { ws.close(1000); } catch { /* closed already */ } } // without an answer the other side hangs half-closed
  webSocketError(ws) { this.gone(ws); }
}

export class Board extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.sql = ctx.storage.sql; this.sql.exec('CREATE TABLE IF NOT EXISTS teams (id TEXT, week INTEGER, name TEXT, score INTEGER, seasons INTEGER, river INTEGER, members TEXT, at INTEGER, PRIMARY KEY (id, week)); CREATE INDEX IF NOT EXISTS best ON teams (week, score DESC); CREATE TABLE IF NOT EXISTS realms (id TEXT PRIMARY KEY, name TEXT, life INTEGER, seasons INTEGER, at INTEGER); CREATE INDEX IF NOT EXISTS oldest ON realms (life DESC); CREATE TABLE IF NOT EXISTS hidden (id TEXT PRIMARY KEY)'); }
  // Realms kept off the public board: by the owner's page, or for good in server/hidden.js
  hidden() { return new Set([...HIDDEN, ...this.sql.exec('SELECT id FROM hidden').toArray().map((r) => r.id)]); }
  hide(id, v) { this.sql.exec(v ? 'INSERT OR IGNORE INTO hidden VALUES (?)' : 'DELETE FROM hidden WHERE id = ?', id); }
  office() { // for the owner's page
    const now = Date.now(), week = weekNo(now), off = this.hidden(), since = (ms) => this.sql.exec('SELECT COUNT(*) AS n FROM realms WHERE at > ?', now - ms).one().n;
    const list = this.sql.exec('SELECT realms.*, teams.score, teams.members FROM realms LEFT JOIN teams ON teams.id = realms.id AND teams.week = ? ORDER BY realms.at DESC LIMIT 200', week).toArray().map((r) => ({ id: r.id, name: r.name, level: levelOf(r.life), seasons: r.seasons, at: r.at, score: r.score || 0, members: JSON.parse(r.members || '[]').map((m) => m[0]), hidden: off.has(r.id), fixed: HIDDEN.includes(r.id) }));
    return { realms: this.sql.exec('SELECT COUNT(*) AS n FROM realms').one().n, hour: since(36e5), day: since(864e5), week: since(7 * 864e5), list };
  }
  put(t) { this.sql.exec('INSERT INTO realms VALUES (?,?,?,?,?) ON CONFLICT (id) DO UPDATE SET name=excluded.name, life=excluded.life, seasons=excluded.seasons, at=excluded.at', t.id, t.name, t.life, t.seasons, Date.now()); this.sql.exec('INSERT INTO teams VALUES (?,?,?,?,?,?,?,?) ON CONFLICT (id, week) DO UPDATE SET name=excluded.name, score=excluded.score, seasons=excluded.seasons, river=excluded.river, members=excluded.members, at=excluded.at', t.id, t.week, t.name, t.score, t.seasons, t.river, JSON.stringify(t.members), Date.now()); if (Math.random() < 0.01) { this.sql.exec('DELETE FROM teams WHERE week < ?', t.week - 8); this.sql.exec('DELETE FROM realms WHERE at < ?', Date.now() - 120 * 864e5); } }
  top(me) {
    const off = this.hidden(), week = weekNo(Date.now()), row = (r) => ({ id: r.id, name: r.name, score: r.score, seasons: r.seasons, river: r.river, level: levelOf(r.life ?? r.seasons * 80 + r.score), members: JSON.parse(r.members) }), FROM = 'SELECT teams.*, realms.life FROM teams LEFT JOIN realms ON realms.id = teams.id';
    const teams = this.sql.exec(`${FROM} WHERE week = ? AND score > 0 ORDER BY score DESC, teams.at LIMIT ${24 + off.size}`, week).toArray().filter((r) => !off.has(r.id)).slice(0, 24).map(row), mine = me ? this.sql.exec(`${FROM} WHERE week = ? AND teams.id = ?`, week, me).toArray()[0] : null;
    const last = this.sql.exec('SELECT id, name, score FROM teams WHERE week = ? AND score > 0 ORDER BY score DESC, at LIMIT ?', week - 1, 1 + off.size).toArray().filter((r) => !off.has(r.id)).map(({ name, score }) => ({ name, score }))[0] || null;
    const realms = this.sql.exec('SELECT id, name, life, seasons FROM realms WHERE life > 0 ORDER BY life DESC, at LIMIT ?', 10 + off.size).toArray().filter((r) => !off.has(r.id)).slice(0, 10).map((r) => ({ id: r.id, name: r.name, level: levelOf(r.life), seasons: r.seasons }));
    return { week, teams, realms, last, mine: mine ? { ...row(mine), rank: this.sql.exec('SELECT COUNT(*) AS n FROM teams WHERE week = ? AND score > ?', week, mine.score).one().n + 1 } : null };
  }
}
