// The line to the team server, and what happens without one: the game then plays on alone and
// keeps its nest on this device.
import { newCode, CODE, clean, points, weekNo, CHICK_POINTS, LITTER_POINTS, FREE_POINTS, newRiver, age, putBack, build, health, STEAL_POINTS } from './rules.js';

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(`ponman.${k}`)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(`ponman.${k}`, JSON.stringify(v)); } catch { /* private window: nothing is kept */ } };
export const keep = { read, write };

export class Net {
  constructor(on) {
    this.on = on; this.state = 'off'; this.me = 'me'; this.host = 'me'; this.roster = []; this.tries = 0; this.teamId = '';
    this.key = read('key', null); if (!this.key) { this.key = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join(''); write('key', this.key); }
    const asked = (new URLSearchParams(location.search).get('t') || '').toUpperCase(); this.invited = CODE.test(asked) ? asked : null;
    this.saved = read('team', null); this.name = read('name', '');
  }
  get online() { return this.state === 'on'; }
  get guest() { return this.online && this.host !== this.me; }
  get together() { return this.online && this.roster.length > 1; }
  get link() { return `${location.origin}${location.pathname}?t=${this.code}`; }

  // Fly for a team: the one in the invite link, the one from last time, or a new one.
  start(name, team, code) {
    this.name = clean(name, 16, 'Ponman'); write('name', this.name); this.fresh = !code; this.code = code || newCode(); this.team = clean(team, 22, `${this.name}'s nest`); this.stopped = false;
    this.local = read('local', { week: weekNo(Date.now()), score: 0, seasons: 0 }); this.on.river(this.localRiver()); if (this.local.score && this.local.week === weekNo(Date.now())) this.on.score({ score: this.local.score, seasons: this.local.seasons, members: [['me', this.name, this.local.score]] }); this.open(); // until the server answers
  }
  open() {
    if (this.stopped) return; this.state = 'opening'; let ws; try { ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/room/${this.code}`); } catch { return this.lost(); }
    this.ws = ws; ws.onopen = () => ws.send(JSON.stringify({ t: 'hi', key: this.key, name: this.name, team: this.team, make: this.fresh || !!(this.saved && this.saved.code === this.code && !this.invited) }));
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } this.take(m); };
    ws.onclose = (e) => { if (this.ws !== ws) return; if (e.code === 4001) { this.stopped = true; this.on.elsewhere(); } this.lost(); };
  }
  lost() {
    const was = this.state === 'on'; this.state = 'off'; this.me = this.host = 'me'; this.roster = []; if (was) this.on.offline(); if (!was && this.tries === 0) this.on.alone(); this.tries++;
    if (!this.stopped && (this.everOn || this.tries < 3)) setTimeout(() => this.open(), Math.min(2000 * this.tries, 20000));
  }
  take(m) {
    if (m.t === 'ok') { this.state = 'on'; this.everOn = true; this.tries = 0; this.fresh = false; this.me = m.me; this.team = m.team; this.saved = { code: this.code, name: m.team }; write('team', this.saved); this.on.joined(m); }
    else if (m.t === 'no') { this.stopped = true; this.on.refused(m.why); }
    else if (m.t === 'who') { const before = this.host; this.roster = m.on; this.host = m.host; this.on.roster(m.on, before); }
    else if (m.t === 'score') { this.teamId = m.id; write('teamId', m.id); this.on.score(m); }
    else if (m.t === 'river') { if (m.r && Array.isArray(m.r.clean)) this.on.river(m.r); } else if (m.t === 'p') this.on.pose(m.i, m.p); else if (m.t === 'w') this.on.animals(m); else if (m.t === 's') this.on.season(m.s); else if (m.t === 'say') this.on.say(m.i, m.k, m.at); else if (m.t === 'v') this.on.voice(m.i, m.d); else if (m.t === 'lost') this.on.lost(m.n); else if (m.t === 'a') this.on.act(m.i, m.a, m.d || {});
  }
  send(m) { if (this.online && this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  act(a, d = {}) {
    if (this.online) return this.send({ t: 'a', a, d });
    const L = this.local, w = weekNo(Date.now()); if (L.week !== w) { L.week = w; L.score = 0; } const now = Date.now(), R = this.localRiver(); let got = 0; if (a === 'feed') { got = points(d.k, false, now, d.sick, d.weak); if (d.stolen && this.hot) got += STEAL_POINTS; this.hot = false; } if (a === 'steal') this.hot = true; if (a === 'free') got = FREE_POINTS; if (a === 'safe') got = CHICK_POINTS; if (a === 'litter') { putBack(R, d.z, now); got = LITTER_POINTS; } else R.purse += got; if (a === 'work') build(R, d.w, d.z, now); L.score += got; this.run = (this.run || 0) + got; if (a === 'lost') { const n = Math.min(this.run, L.score); L.score -= n; this.run = 0; this.on.lost(n); } write('river', R); this.on.river(R); if (a === 'season') L.seasons++;
    write('local', L); this.on.score({ score: L.score, seasons: L.seasons, members: [['me', this.name, L.score]] });
  }
  localRiver() { const now = Date.now(); return age(read('river', null) || newRiver(now), now); }
  async board() {
    try { const r = await fetch(`/api/board?me=${this.teamId || read('teamId', '')}`); if (r.ok && r.headers.get('content-type')?.includes('json')) return await r.json(); } catch { /* no server */ }
    const L = read('local', null); return { offline: true, week: weekNo(Date.now()), teams: L && L.score ? [{ id: 'me', name: this.team || 'Your nest', score: L.score, seasons: L.seasons, river: Math.round(health(this.localRiver()) * 100), members: [[this.name || 'You', L.score]] }] : [], mine: null };
  }
  async about(code) { try { const r = await fetch(`/api/team/${code}`); return r.ok ? await r.json() : null; } catch { return null; } }
}
