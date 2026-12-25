// The computer's side of the phone controller: shows the QR code, and turns what the phone sends into the same
// presses the keyboard makes. Everything from the phone is checked here.
import { Link, padCode, padKey, PAD_CODE, HOLDS, PRESSES } from './padlink.js';
import { qrSvg } from './qr.js';
import { CALLS } from './calls.js';
import { clamp } from './util.js';

const $ = (id) => document.getElementById(id), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const num = (v, a, b) => (Number.isFinite(v) ? clamp(v, a, b) : 0), STALE = 450;

export class Pad {
  constructor(game) {
    this.game = game; this.link = null; this.steer = 0; this.lean = 0; this.tilt = false; this.was = {}; this.sid = null; this.seq = 0; this.at = 0; this.on = false; this.opened = false; this.told = ''; this.toldAt = 0; this.buzzed = {};
    this.box = el('div'); this.box.id = 'padBox'; this.box.hidden = true; this.box.setAttribute('role', 'dialog'); this.box.setAttribute('aria-label', 'Use your phone as the controller'); document.body.append(this.box); this.box.addEventListener('click', (e) => { if (e.target === this.box) this.close(); });
    window.addEventListener('keydown', (e) => { if (this.opened && e.key === 'Escape') { e.stopPropagation(); this.close(); } }, true);
    let old = null; try { old = JSON.parse(sessionStorage.getItem('ponman.pad')); } catch { /* none */ } if (old && PAD_CODE.test(old.code) && old.used) this.start(old); // the page was loaded again: the phone finds it
  }
  start(id) { this.id = id; this.link = new Link('screen', id.code, id.key, { hear: (m) => this.hear(m), changed: () => this.changed() }); this.save(); }
  save() { try { const s = JSON.stringify(this.id); sessionStorage.setItem('ponman.pad', s); if (this.id.used) localStorage.setItem('ponman.pad', s); } catch { /* private window */ } }

  // The code of the phone that steered last, so that its icon on the home screen still works tomorrow. Disconnect forgets it.
  kept() { try { const o = JSON.parse(localStorage.getItem('ponman.pad')); return o && PAD_CODE.test(o.code) && /^[a-f0-9]{16}$/.test(o.key) ? { code: o.code, key: o.key, used: true } : null; } catch { return null; } }

  // ---- the card with the code
  open() { if (this.opened) return this.close(); if (!this.link || this.link.over) this.start(this.kept() || { code: padCode(), key: padKey(), used: false }); this.opened = true; this.held = this.game.state === 'play' && !this.game.net.together; if (this.held) this.game.state = 'card'; this.box.hidden = false; this.draw(); }
  close() { this.opened = false; this.box.hidden = true; if (this.held && this.game.state === 'card') this.game.state = 'play'; this.held = false; }
  drop() { if (this.link) { this.link.send({ t: 'bye' }); const l = this.link; setTimeout(() => l.close(), 150); } this.link = null; this.let(); this.sid = null; this.on = false; try { sessionStorage.removeItem('ponman.pad'); localStorage.removeItem('ponman.pad'); } catch { /* private window */ } this.close(); }
  get url() { return `${location.origin}/pad#${this.id.code}`; }
  draw() {
    if (!this.opened || !this.link) return; const L = this.link, card = el('div', 'padCard'), x = el('button', 'padX', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.addEventListener('click', () => this.close()); card.append(x);
    if (this.on) {
      const go = el('button', 'main', 'Play'), off = el('button', 'quiet', 'Disconnect the phone'); go.type = off.type = 'button'; go.addEventListener('click', () => this.close()); off.addEventListener('click', () => this.drop());
      card.append(el('h2', '', 'Your phone is the controller'), el('p', '', L.way === 'direct' ? 'It talks straight to this computer.' : 'No direct line on this network, so it goes through the server and may feel a little slower. Put both on the same Wi-Fi for the quickest answer.'), go, off);
    } else {
      const q = el('div', 'padQr'); const s = qrSvg(this.url); s.setAttribute('aria-label', `QR code for ${this.url}`); q.append(s); const steps = el('ol'); for (const t of ['Open the camera on your phone.', 'Point it at this code and tap the link.', 'Hold the phone with both hands and fly.']) steps.append(el('li', '', t));
      const far = /^(localhost|127\.|\[::1\])/.test(location.hostname); card.append(el('h2', '', 'Fly with your phone'), q, el('p', 'padCode', `${this.id.code.slice(0, 5)} ${this.id.code.slice(5)}`), steps, el('p', 'dim', far ? 'This page runs only on this computer, so a phone cannot open the link. Use the published game.' : !L.known ? 'Connecting…' : 'Best on the same Wi-Fi. Nothing to install.'));
    }
    this.box.replaceChildren(card);
  }
  changed() { const on = !!this.link && this.link.way !== 'none' && this.sid !== null; if (on !== this.on) { this.on = on; document.body.classList.toggle('padded', on); if (on) { this.id.used = true; this.save(); this.told = ''; this.game.toast('Phone connected', '#9be7ff'); if (this.opened) this.close(); } else { this.let(); this.sid = null; this.game.toast('The phone has gone. The keys still work', '#ffc09a'); } } this.draw(); }

  // ---- what the phone sends: ['i', visit, number, tilting, x, y, look x, look y, held bits, presses so far]
  hear(m) {
    if (m.t === 'bye') { this.let(); this.sid = null; return this.changed(); }
    if (m.t === 'words') { if (this.game.state === 'play') this.game.words.send(m.x); return; } // written on the phone; send() checks it
    if (!Array.isArray(m) || m[0] !== 'i' || !Number.isInteger(m[1]) || !Number.isInteger(m[2]) || !Array.isArray(m[9])) return; const now = performance.now(), fresh = m[1] !== this.sid;
    if (!fresh && m[2] <= this.seq) return; this.seq = m[2]; this.at = now; this.link.send(['e', m[2]], true); const I = this.game.input;
    const lx = num(m[6], -1e6, 1e6), ly = num(m[7], -1e6, 1e6), n = PRESSES.map((_, i) => (Number.isInteger(m[9][i]) ? m[9][i] : 0)); if (fresh) { this.sid = m[1]; this.lx = lx; this.ly = ly; this.n = n.map((v) => Math.min(v, 0)); this.changed(); }
    I.look.x += clamp(lx - this.lx, -200, 200); I.look.y += clamp(ly - this.ly, -200, 200); this.lx = lx; this.ly = ly;
    this.tilt = !!m[3]; this.steer = num(m[4], -1, 1); this.lean = num(m[5], -1, 1); const bits = Number.isInteger(m[8]) ? m[8] : 0; this.bits = bits; if (!bits) this.spent = false;
    PRESSES.forEach((k, i) => { if (n[i] > this.n[i]) this.press(k); }); this.n = n; this.apply();
  }
  press(k) {
    const g = this.game; if (g.state !== 'play') this.spent = true; // the press that starts the game does not also fly the bird off
    const say = /^say(\d)$/.exec(k); if (say) { if (g.state === 'play') g.say(Object.keys(CALLS)[+say[1] - 1]); return; }
    if (g.state === 'title') { if (k === 'flap') window.intro?.next() || $('startButton').click(); return; } if (this.opened) { this.close(); return; } g.input.pressed[k] = true;
  }
  // Tilting only flies: a sitting bird must not walk off because a hand moved. The thumb stick also walks.
  apply() {
    const g = this.game, b = g.bird, air = !b.perched && !b.floating, free = air && !b.landing && !b.homing, stick = !this.tilt, x = this.steer, y = this.lean, h = {};
    HOLDS.forEach((k, i) => { h[k] = !this.spent && !!(this.bits & (1 << i)); }); const push = 0.5 - (this.was.up || this.was.nose ? 0.12 : 0);
    h.up = (free || (stick && !air)) && y > push; const nose = (free || (stick && air)) && y < -push; this.was.nose = nose; h.dive = h.dive || nose; h.left = stick && !air && x < -0.45; h.right = stick && !air && x > 0.45;
    for (const k in h) if (h[k] !== !!this.was[k]) { this.was[k] = h[k]; g.input.held[k] = h[k]; if (h[k] && (k === 'up' || k === 'left' || k === 'right')) g.input.pressed[k] = true; }
    g.input.steer = free ? x : 0;
  }
  let() { const I = this.game.input; for (const k in this.was) if (this.was[k]) I.held[k] = false; this.was = {}; this.steer = this.lean = this.bits = 0; I.steer = 0; }

  // every frame
  update() {
    const now = performance.now(), g = this.game, b = g.bird; if (this.held && g.state === 'play') this.close(); if (!this.link || this.sid === null) return;
    if (now - this.at > STALE) { if (this.bits || this.steer || this.lean) this.let(); if (now - this.at > 6000) { this.sid = null; return this.changed(); } } else this.apply();
    const B = this.buzzed, buzz = b.wound > (B.wound || 0) + 0.02 ? 'hit' : b.carrying && !B.carrying ? 'catch' : b.inWater && !B.water && !b.floating ? 'splash' : b.perched && !B.perched ? 'land' : ''; this.buzzed = { wound: b.wound, carrying: b.carrying, water: b.inWater, perched: b.perched }; if (buzz && g.state === 'play') this.link.send({ t: 'buzz', k: buzz });
    if (now - this.toldAt < 120) return; const acts = [], C = document.body.classList, add = (id, k) => { const e = $(id); if (e && !e.hidden) acts.push([k, e.textContent]); };
    if (g.state === 'play') { if (g.home.here) { add('doorButton', 'sit'); add('turnButton', 'eat'); add('mateButton', 'letgo'); } else { if (C.contains('canSit')) add('sitButton', 'sit'); if (C.contains('canEat')) add('eatButton', 'eat'); if (C.contains('holding')) add('dropButton', 'letgo'); } }
    const V = g.voice, s = { t: 'now', s: g.state === 'play' ? (b.netted ? 'net' : b.floating ? 'float' : g.home.here ? 'nest' : b.perched ? 'sit' : b.inWater ? 'dive' : 'fly') : g.state, a: acts, p: this.points, w: Math.round(100 - b.wound * 100), v: g.view, f: g.net.together ? 1 : 0, m: V.enabled ? (V.free ? (V.shut ? 'shut' : 'open') : 'hold') : '' }, j = JSON.stringify(s); if (j !== this.told || now - this.toldAt > 2000) { this.told = j; this.toldAt = now; this.link.send(s); }
  }
  get points() { const t = this.game.team.members.find((m) => m[0] === this.game.net.me || m[0] === 'me'); return t ? t[2] : 0; }
}
