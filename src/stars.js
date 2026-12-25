// "How was your flight?": five stars, a few quick choices and a note to the people who make the game. It opens from the
// menu, and asks once by itself, when the bird has flown for a while and sits still. Notes go to server/notes.js.
import { SERVER } from './device.js';
import { LOVED, BETTER, NOTE_MAX, STAR_WORDS } from './notes.js';
import { COFFEE } from './config.js';
import { keep } from './net.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const button = (cls, text, tap) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); tap(); }); return b; };
const shape = () => { const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', 'M12 2.6l2.8 6 6.500.8-4.800 4.500 1.300 6.500-5.800-3.200-5.800 3.200 1.300-6.500L2.700 9.400l6.500-.8Z'); s.append(p); return s; };
const picture = (name, tell) => { const d = el('div', 'shot'), i = el('img'); i.src = `assets/${name}.jpg`; i.alt = tell; i.width = 1040; i.height = 440; i.draggable = false; d.append(i); return d; };
export const coffee = () => { if (!/^https:\/\/[^\s]+$/.test(COFFEE)) return null; const a = el('a', 'coffee'); a.href = COFFEE; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.append(el('span', '', '☕'), el('b', '', 'Buy me a coffee')); return a; };
const ASK_AFTER = 10 * 60, SHOW_FOR = 25; // seconds of flying before it asks, and how long the question stays

export class Stars {
  constructor(game) { this.game = game; this.stars = 0; this.flown = +keep.read('seconds', 0) || 0; this.kept = this.flown; this.still = 0; this.ask = null; }
  get minutes() { return Math.round(this.flown / 60); }

  // ---------------------------------------------------------------- the question that comes by itself, once
  update(raw) {
    const g = this.game; if (g.state !== 'play') { if (this.ask) this.shut(); return; } this.flown += raw; if (this.flown - this.kept > 20) { this.kept = this.flown; keep.write('seconds', Math.round(this.flown)); }
    if (this.ask) { if ((this.left -= raw) < 0) this.shut(); return; }
    const calm = g.bird.perched && !g.first.on && !g.bird.netted && !g.bird.carrying && !g.words.open && !g.hud.el.banner.classList.contains('shown') && !document.getElementById('fresh'); this.still = calm ? this.still + raw : 0;
    if (this.still > 4 && this.flown > ASK_AFTER && !keep.read('asked', 0)) this.invite();
  }
  invite() {
    keep.write('asked', 1); this.left = SHOW_FOR; const b = this.ask = el('div'); b.id = 'ask'; b.setAttribute('role', 'group'); b.setAttribute('aria-label', 'How is your flight?'); const row = el('div', 'mini');
    for (let i = 1; i <= 5; i++) { const s = button('', undefined, () => { this.shut(); this.stars = i; this.open(); }); s.setAttribute('aria-label', `${i} ${i === 1 ? 'star' : 'stars'}`); s.append(shape()); row.append(s); }
    const x = button('x', '×', () => this.shut()); x.setAttribute('aria-label', 'Close'); b.append(el('span', '', 'How is your flight?'), row, x); document.body.append(b);
  }
  shut() { this.ask?.remove(); this.ask = null; }

  // ---------------------------------------------------------------- the page
  open() { const g = this.game; if (g.state === 'title') return; this.shut(); keep.write('asked', 1); g.input.down = {}; g.input.held = {}; g.hud.open('stars'); g.state = 'card'; }
  close() { document.activeElement?.blur?.(); this.game.hud.hide(); this.game.state = 'play'; }
  // The form is made once, so that a half-written note is still there when somebody comes back to it.
  page() { if (this.sent) { this.sent = false; this.form = null; } if (!this.form) this.build(); this.choose(this.stars); return this.form; }
  build() {
    new Image().src = 'assets/note-thanks.jpg'; // ready before it is needed, also on a slow line
    const f = this.form = el('form', 'note'), body = el('div', 'body'), set = el('fieldset', 'stars'), row = el('div', 'line'); f.autocomplete = 'off'; this.loved = new Set(); this.better = new Set();
    this.picks = []; for (let i = 1; i <= 5; i++) { const l = el('label'), r = el('input'); r.type = 'radio'; r.name = 'stars'; r.value = i; r.setAttribute('aria-label', `${i} ${i === 1 ? 'star' : 'stars'}: ${STAR_WORDS[i]}`); r.addEventListener('change', () => this.choose(i, true)); l.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') this.paint(i); }); l.append(r, shape()); row.append(l); this.picks.push({ l, r }); }
    row.addEventListener('pointerleave', () => this.paint(this.stars)); this.word = el('p', 'word'); this.word.setAttribute('aria-live', 'polite'); set.append(el('legend', '', 'How was your flight?'), row, this.word);
    const more = this.more = el('div', 'more'), inner = el('div'); const chips = (title, list, on) => { const d = el('div', 'chips'); d.setAttribute('role', 'group'); d.setAttribute('aria-label', title); d.append(el('span', '', title)); for (const k of list) { const b = button('', k, () => { if (!on.delete(k)) on.add(k); b.setAttribute('aria-pressed', on.has(k)); }); b.setAttribute('aria-pressed', 'false'); d.append(b); } return d; };
    const t = this.text = el('textarea'); t.maxLength = NOTE_MAX; t.rows = 3; t.placeholder = 'What would make this river better? Any language is fine.'; t.setAttribute('aria-label', 'Your note'); this.send = el('button', 'main', 'Send'); this.send.type = 'submit'; this.tell = el('p', 'tell', 'Only the maker of the game reads this. No name is sent, so please leave out private details.');
    inner.append(chips('I loved', LOVED, this.loved), chips('Could be better', BETTER, this.better), t, this.send, this.tell); more.append(inner); body.append(set, more); const c = coffee(); if (c) body.append(c); f.append(picture('note-ask', 'A kingfisher sitting above a misty river'), button('x', '×', () => this.close()), body); f.querySelector('.x').setAttribute('aria-label', 'Close');
    f.addEventListener('submit', (e) => { e.preventDefault(); this.post(); });
    f.addEventListener('keydown', (e) => { if (e.isComposing) return; if (e.key === 'Escape') this.close(); e.stopPropagation(); }); // the keys here write and choose, they do not fly
  }
  paint(n) { this.picks.forEach(({ l }, i) => l.classList.toggle('on', i < n)); this.word.textContent = STAR_WORDS[n]; }
  choose(n, pop) { this.stars = n; this.picks.forEach(({ l, r }, i) => { r.checked = i + 1 === n; l.classList.toggle('pop', !!pop && i < n); l.style.setProperty('--i', i); }); this.paint(n); this.more.classList.toggle('open', n > 0); this.more.inert = !n; if (pop) this.game.fx.chirp(40 + n * 8); }
  async post() {
    if (this.busy || !this.stars) return; this.busy = true; this.send.disabled = true; this.send.textContent = 'Sending…'; let id = keep.read('note', null); if (!/^[a-f0-9]{32}$/.test(id)) { id = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join(''); keep.write('note', id); }
    const say = { id, stars: this.stars, loved: [...this.loved], better: [...this.better], text: this.text.value, device: matchMedia('(pointer: coarse)').matches ? 'phone' : 'computer', version: document.querySelector('meta[name="version"]')?.content || '', minutes: this.minutes }; let r = 0;
    try { r = (await fetch(`${SERVER}/api/note`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(say), signal: AbortSignal.timeout?.(15000) })).status; } catch { /* no line */ }
    this.busy = false; this.send.disabled = false; this.send.textContent = 'Send again'; if (r !== 200) { this.tell.className = 'tell bad'; this.tell.textContent = r === 429 ? 'That was quick. Please try again in a minute.' : 'It did not go through. Your note is still here, so please try again.'; return; }
    this.sent = true; this.thanks();
  }
  thanks() {
    const f = this.form, body = el('div', 'body done'), c = coffee(), back = button(c ? 'plain' : 'main', 'Fly on', () => this.close()); body.append(el('h3', '', 'Thank you'), el('p', '', 'Your note has reached the nest. It helps this river grow.')); if (c) body.append(el('p', '', 'The game is free. If it made your day a little calmer, you can help to keep it flying.'), c); body.append(back);
    f.replaceChildren(picture('note-thanks', 'Two kingfishers share a gift at their nest'), body); back.focus({ preventScroll: true }); this.game.fx.win();
  }
}
