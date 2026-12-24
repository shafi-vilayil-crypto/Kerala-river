// The line to the team server, and what happens without one: the game then plays on alone and
// keeps its nest on this device.
import { newCode, CODE, clean, points, weekNo, CHICK_POINTS, LITTER_POINTS, FREE_POINTS, newRiver, age, putBack, build, health, STEAL_POINTS, SPAWN_POINTS, SPAWN_REST, SMALL_COST, hatch, KEEPER_POINTS, BUILD_POINTS, WARM_POINTS, STEP_POINTS, SEASON_POINTS, levelOf, dare, crashCost, TASK_POINTS } from './rules.js';

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(`ponman.${k}`)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(`ponman.${k}`, JSON.stringify(v)); } catch { /* private window: nothing is kept */ } };
export const keep = { read, write };

// the team in the link that opened this page, and the teams this browser has flown for, latest first
export const asked = (() => { const t = (new URLSearchParams(location.search).get('t') || '').toUpperCase(); return CODE.test(t) ? t : null; })();
export const askedPass = (() => { const p = new URLSearchParams(location.search).get('p') || ''; return CODE.test(p) ? p : ''; })();
export const teams = () => { const old = read('team', null), all = read('teams', null) || (old ? [old] : []); return Array.isArray(all) ? all.filter((t) => t && CODE.test(t.code)) : []; };
const remember = (t) => write('teams', [t, ...teams().filter((q) => q.code !== t.code)].slice(0, 6));
const forget = (code) => write('teams', teams().filter((q) => q.code !== code));
// who is there: { name, on: names playing now, off: how many are not }, { error } if nobody ever was, null without a line
export async function about(code, me) { try { const r = await fetch(`/api/team/${code}?me=${me || ''}&p=${code === asked ? askedPass : ''}`); return r.ok ? await r.json() : null; } catch { return null; } }

export class Net {
  constructor(on) {
    this.on = on; this.state = 'off'; this.me = 'me'; this.host = 'me'; this.roster = []; this.tries = 0; this.teamId = '';
    this.key = read('key', null); if (!this.key) { this.key = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join(''); write('key', this.key); }
    this.invited = null; this.saved = teams()[0] || null; this.name = read('name', '');
  }
  get online() { return this.state === 'on'; }
  get guest() { return this.online && this.host !== this.me; }
  get together() { return this.online && this.roster.length > 1; }
  get link() { return `${location.origin}${location.pathname}?t=${this.code}${this.pass ? `&p=${this.pass}` : ''}`; }
  // The code never stays in the address: whoever copies the address of the page must not hand out the Realm with it.
  static clean() { if (/[?&][tp]=/.test(location.search)) history.replaceState(null, '', location.pathname); }

  // Fly for a team: the one in the invite link, the one from last time, or a new one.
  start(name, team, code) {
    this.name = clean(name, 16, `Ponman ${10 + Math.floor(Math.random() * 90)}`); write('name', this.name); this.fresh = !code; this.code = code || newCode(); this.known = teams().some((t) => t.code === this.code); this.invited = code && code === asked && !this.known ? code : null; this.team = clean(team, 22, `${this.name}’s nest`); this.stopped = false; this.pass = ''; this.mine = false; this.folk = null;
    this.local = read('local', { week: weekNo(Date.now()), score: 0, seasons: 0 }); this.on.river(this.localRiver()); if (this.local.score && this.local.week === weekNo(Date.now())) this.on.score({ score: this.local.score, life: this.local.life, seasons: this.local.seasons, members: [['me', this.name, this.local.score]] }); this.open(); // until the server answers
  }
  open() {
    if (this.stopped) return; this.state = 'opening'; let ws; try { ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/room/${this.code}`); } catch { return this.lost(); }
    this.ws = ws; ws.binaryType = 'arraybuffer'; ws.onopen = () => ws.send(JSON.stringify({ t: 'hi', key: this.key, name: this.name, team: this.team, pass: this.code === asked ? askedPass : '', make: this.fresh || this.known }));
    ws.onmessage = (e) => { if (typeof e.data !== 'string') return this.sound(new Uint8Array(e.data)); let m; try { m = JSON.parse(e.data); } catch { return; } this.take(m); };
    ws.onclose = (e) => { if (this.ws !== ws) return; if (e.code === 4001) { this.stopped = true; this.on.elsewhere(); } if (e.code === 4003) { this.stopped = true; forget(this.code); this.on.refused('out'); } this.lost(); };
  }
  lost() {
    const was = this.state === 'on'; this.state = 'off'; this.me = this.host = 'me'; this.roster = []; if (was) this.on.offline(); if (!was && this.tries === 0) this.on.alone(); this.tries++;
    if (!this.stopped && (this.everOn || this.tries < 3)) setTimeout(() => this.open(), Math.min(2000 * this.tries, 20000));
  }
  take(m) {
    if (m.t === 'ok') { this.state = 'on'; this.everOn = true; this.tries = 0; this.fresh = false; this.pass = m.pass || ''; this.mine = !!m.mine; this.me = m.me; this.team = m.team; this.known = true; this.saved = { code: this.code, name: m.team, me: m.me }; remember(this.saved); Net.clean(); this.on.joined(m); }
    else if (m.t === 'pass') { this.pass = String(m.p); this.on.door(); } else if (m.t === 'door') { this.folk = Array.isArray(m.folk) ? m.folk : []; this.on.door(); }
    else if (m.t === 'no') { this.stopped = true; if (m.why === 'pass') forget(this.code); Net.clean(); this.on.refused(m.why); }
    else if (m.t === 'who') { const before = this.host; this.roster = m.on; this.host = m.host; this.folk = null; /* asked anew */ this.on.roster(m.on, before); this.on.door(); }
    else if (m.t === 'score') { this.teamId = m.id; write('teamId', m.id); this.on.score(m); }
    else if (m.t === 'river') { if (m.r && Array.isArray(m.r.clean)) this.on.river(m.r); } else if (m.t === 'p') this.on.pose(m.i, m.p); else if (m.t === 'w') this.on.animals(m); else if (m.t === 's') this.on.season(m.s); else if (m.t === 'say') this.on.say(m.i, m.k, m.at); else if (m.t === 'txt') this.on.words(m.i, m.x); else if (m.t === 'v') this.on.voice(m.i, m.d); else if (m.t === 'lost') this.on.lost(m.n); else if (m.t === 'skill') this.on.skill(m.n | 0); else if (m.t === 'bonus') this.on.bonus(m.n, m.to); else if (m.t === 'level') this.on.level(m.n); else if (m.t === 'a') this.on.act(m.i, m.a, m.d || {});
  }
  send(m) { if (this.online && this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  // voice that cannot go directly: who it is for (six letters each), then the sound. It comes back with the speaker in front.
  sendSound(ids, b) { if (!this.online || this.ws.readyState !== 1 || this.ws.bufferedAmount > 6000) return; const to = ids.filter((i) => i.length === 6).slice(0, 3), m = new Uint8Array(1 + to.length * 6 + b.length); m[0] = to.length; to.forEach((id, i) => { for (let k = 0; k < 6; k++) m[1 + i * 6 + k] = id.charCodeAt(k); }); m.set(b, 1 + to.length * 6); this.ws.send(m); }
  sound(m) { if (m.length > 6 && m.length < 800) this.on.sound(String.fromCharCode(...m.subarray(0, 6)), m.slice(6)); }
  act(a, d = {}) {
    if (this.online) return this.send({ t: 'a', a, d });
    const L = this.local, w = weekNo(Date.now()); if (L.week !== w) { L.week = w; L.score = 0; } const now = Date.now(), R = this.localRiver(); let got = 0; if (a === 'feed') { got = d.young && !d.weak ? 0 : points(d.k, false, now, d.sick || d.ripe, d.weak); if (d.stolen && this.hot) got += STEAL_POINTS; if (d.kp && got) got += KEEPER_POINTS; this.hot = false; } if (a === 'build') got = BUILD_POINTS + (d.kp ? KEEPER_POINTS : 0); if (a === 'warm') got = WARM_POINTS + (d.kp ? KEEPER_POINTS : 0); if (a === 'spot') got = TASK_POINTS; if (a === 'step') this.on.bonus(got = STEP_POINTS[d.to] || 0, d.to); if (a === 'season') this.on.bonus(got = SEASON_POINTS, 5); if (a === 'steal') this.hot = true; if (a === 'skill') this.on.skill(got = dare(L, d.n, now)); if (a === 'free') got = FREE_POINTS; if (a === 'spawn' && now - (this.spawnAt || 0) > SPAWN_REST) { this.spawnAt = now; got = SPAWN_POINTS; hatch(R, now); } if (a === 'safe') got = CHICK_POINTS; if (a === 'litter') { putBack(R, d.z, now); got = LITTER_POINTS; } else R.purse += got; if (a === 'work') build(R, d.w, d.z, now); L.score += got; const lv = levelOf(L.life = L.life ?? L.seasons * 80 + L.score - got); L.life += got; if (levelOf(L.life) > lv) this.on.level(levelOf(L.life)); this.run = (this.run || 0) + got; if (a === 'small' || (a === 'feed' && d.young && !d.weak)) { const n = Math.min(SMALL_COST, L.score); L.score -= n; this.run = Math.max(0, this.run - n); } if (a === 'crash') { const n = crashCost(d.n, L.score); L.score -= n; this.run = Math.max(0, this.run - n); if (n) this.on.skill(-n); } if (a === 'lost') { const n = Math.min(this.run, L.score); L.score -= n; this.run = 0; this.on.lost(n); } write('river', R); this.on.river(R); if (a === 'season') L.seasons++;
    write('local', L); this.on.score({ score: L.score, life: L.life, seasons: L.seasons, members: [['me', this.name, L.score]] });
  }
  localRiver() { const now = Date.now(); return age(read('river', null) || newRiver(now), now); }
  async board() {
    try { const r = await fetch(`/api/board?me=${this.teamId || read('teamId', '')}`); if (r.ok && r.headers.get('content-type')?.includes('json')) return await r.json(); } catch { /* no server */ }
    const L = read('local', null); return { offline: true, week: weekNo(Date.now()), teams: L && L.score ? [{ id: 'me', name: this.team || 'Your nest', score: L.score, level: levelOf(L.life), seasons: L.seasons, river: Math.round(health(this.localRiver()) * 100), members: [[this.name || 'You', L.score]] }] : [], mine: null };
  }
}
