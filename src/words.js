// Your own words to the friends who are flying with you: Enter, or "Write" in the list of calls.
// They go through the team server to this Realm only and are kept nowhere. The last few you wrote stay
// on your device, to send again with one tap. A friend's messages can be hidden.
import { tidy, WORDS_MAX } from './rules.js';
import { keep } from './net.js';
import { COLORS } from './friends.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const button = (cls, text, tap) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); tap(); }); return b; };

export class Words {
  constructor(game) {
    this.game = game; this.log = []; this.hidden = new Set(); this.next = 0; const kept = keep.read('words', []); this.mine = Array.isArray(kept) ? kept.map((t) => tidy(t)).filter(Boolean).slice(0, 4) : [];
    this.feed = el('div'); this.feed.id = 'feed'; this.feed.setAttribute('role', 'log'); document.getElementById('hud').append(this.feed);
    const f = this.box = el('form'), i = this.input = el('input'), send = el('button', 'go', 'Send'), x = button('x', '×', () => this.close()); f.id = 'write'; f.hidden = true; f.autocomplete = 'off'; f.setAttribute('aria-label', 'Write to your Realm'); this.past = el('div', 'past'); this.quick = el('div', 'quick'); const row = el('div', 'line');
    i.type = 'text'; i.maxLength = WORDS_MAX; i.enterKeyHint = 'send'; i.setAttribute('aria-label', 'Your message'); send.type = 'submit'; x.setAttribute('aria-label', 'Close'); row.append(i, send, x); this.note = el('p'); f.append(this.past, this.quick, row, this.note); document.body.append(f);
    f.addEventListener('submit', (e) => { e.preventDefault(); if (!tidy(i.value)) return this.close(); if (this.send(i.value)) { i.value = ''; this.close(); } }); i.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.isComposing) { e.preventDefault(); this.close(); } });
  }
  get open() { return !this.box.hidden; }
  show() {
    const g = this.game; if (this.open || g.state !== 'play') return; if (!g.net.together) return g.toast('Nobody else is in the air yet. Invite a friend first', '#cfe6ea');
    g.input.down = {}; g.input.held = {}; this.box.hidden = false; this.draw(); this.input.focus(); // a key still held would go on flying the bird
  }
  close() { this.box.hidden = true; this.input.blur(); }
  // true when it went out
  send(text) {
    const g = this.game, t = tidy(text); if (!t) return false; if (!g.net.together) { g.toast('Nobody else is in the air yet. Invite a friend first', '#cfe6ea'); return false; } if (performance.now() < this.next) { this.note.textContent = 'One moment, then send again'; return false; }
    this.next = performance.now() + 1500; g.net.send({ t: 'txt', x: t }); this.mine = [t, ...this.mine.filter((m) => m !== t)].slice(0, 4); keep.write('words', this.mine); this.add(g.net.me, t); return true;
  }
  hear(id, text) { const t = tidy(text); if (!t || this.hidden.has(id) || !this.game.friends.has(id)) return; this.add(id, t); this.game.fx.chirp(60); }
  add(id, t) {
    const g = this.game, f = g.friends.get(id), line = { id, who: g.nameOf(id), t, color: f ? f.color : COLORS[0] }; this.log = [...this.log, line].slice(-6);
    const d = this.row(line); this.feed.append(d); while (this.feed.children.length > 4) this.feed.firstChild.remove(); setTimeout(() => d.remove(), 9000 + t.length * 60); if (this.open) this.draw();
  }
  row(l) { const d = el('div'), b = el('b', '', l.who); b.style.color = l.color; d.append(b, el('span', '', l.t)); return d; }
  draw() {
    const g = this.game, b = g.bird; this.past.replaceChildren(...this.log.filter((l) => !this.hidden.has(l.id)).map((l) => this.row(l)));
    this.quick.replaceChildren(...this.mine.map((t) => button('', t, () => { if (this.send(t)) this.close(); })), ...[...g.friends.values()].map((f) => button('hide', this.hidden.has(f.id) ? `Show ${f.name}` : `Hide ${f.name}`, () => { if (!this.hidden.delete(f.id)) this.hidden.add(f.id); this.draw(); this.input.focus(); })));
    this.input.placeholder = 'Write to your Realm'; this.note.textContent = b.perched ? '' : 'Your bird flies on while you write. Better to sit first.';
  }
  update() { if (this.open && (this.game.state !== 'play' || !this.game.net.together)) this.close(); }
}
