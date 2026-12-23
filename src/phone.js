// Small screens. Everything the big panels say becomes a row of little buttons that show only a number;
// tapping one opens the panel it stands for. Also full screen, which phones do in two different ways.
import { zoneOf } from './rules.js';

const $ = (id) => document.getElementById(id);
const PATHS = { // drawn on a 24 × 24 grid
  heart: 'M12 20C5 15 3 11.5 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5C21 11.5 19 15 12 20Z', fish: 'M3 12c3-5 9-6 13-2l5-3v10l-5-3c-4 4-10 3-13-2ZM7.5 11.2v.1', egg: 'M12 3c4 0 6.5 6 6.5 10a6.5 6.5 0 0 1-13 0C5.5 9 8 3 12 3Z', wave: 'M2 9c3-3 5-3 7 0s4 3 6.500 0 4.500-3 6.500 0M2 16c3-3 5-3 7 0s4 3 6.500 0 4.500-3 6.500 0',
  bolt: 'M13 2 5 13h6l-1 9 8-12h-6l1-8Z',
  star: 'M12 3l2.700 5.800 6.300.7-4.700 4.300 1.300 6.200-5.600-3.200L6.400 20l1.300-6.200L3 9.500l6.300-.7Z', coin: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9Z', drop: 'M12 3c4 5 6.500 8 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 11 8 8 12 3Z',
  people: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 4.500a3.500 3.500 0 0 1 0 6.200M18 14.500c2.300.8 3.500 2.700 3.500 5.500', full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', exit: 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5', menu: 'M4 7h16M4 12h16M4 17h16',
};
const icon = (k) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', PATHS[k]); s.append(p); return s; };

const root = document.documentElement;
export const canFill = () => !!(root.requestFullscreen || root.webkitRequestFullscreen);
export const filled = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
export const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || (matchMedia('(display-mode: fullscreen)').matches && !filled());

export class Phone {
  constructor(game) {
    this.game = game; this.small = matchMedia('(pointer: coarse), (max-width: 620px), (max-height: 480px)'); const fit = () => { document.body.classList.toggle('small', this.small.matches); this.show(null); }; this.small.addEventListener('change', fit);
    this.chips = {}; for (const [k, i, open] of [['stage', 'heart', 'panel'], ['kids', 'egg', 'panel'], ['score', 'star', 'panel'], ['coins', 'coin', 'panel'], ['river', 'drop', 'panel'], ['power', 'bolt', 'panel']]) this.add('chips', k, i, () => this.show(open));
    this.add('tools', 'crew', 'people', () => this.show('crew')); this.add('tools', 'full', 'full', () => this.fill()); this.add('tools', 'menu', 'menu', () => this.show('menu')); this.chips.crew.b.setAttribute('aria-label', 'Your team'); this.chips.menu.b.setAttribute('aria-label', 'Menu'); this.chips.full.b.setAttribute('aria-label', 'Full screen');
    $('fullButton').addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); this.fill(); });
    $('game').addEventListener('pointerdown', () => this.show(null)); $('menu').addEventListener('click', () => this.show(null)); for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, () => { this.icon('full', filled() ? 'exit' : 'full'); setTimeout(() => game.resize(), 80); });
    $('eatButton').addEventListener('click', (e) => { e.stopPropagation(); e.currentTarget.blur(); game.input.pressed.eat = true; });
    $('dropButton').addEventListener('click', (e) => { e.stopPropagation(); e.currentTarget.blur(); game.input.pressed.letgo = true; });
    if (installed()) document.body.classList.add('installed'); fit();
  }
  add(where, k, i, tap) { const b = document.createElement('button'), n = document.createElement('span'); b.type = 'button'; b.append(icon(i), n); b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); tap(); }); $(where).append(b); this.chips[k] = { b, n, i }; }
  icon(k, i) { const c = this.chips[k]; if (c.i === i) return; c.i = i; c.b.firstChild.replaceWith(icon(i)); }
  set(k, text, label) { const c = this.chips[k], on = text !== null; if (c.b.hidden === on) c.b.hidden = !on; if (on && c.n.textContent !== text) { c.n.textContent = text; if (label) c.b.setAttribute('aria-label', label); } }
  show(what) { const was = this.shown; this.shown = what === was ? null : what; for (const k of ['panel', 'crew', 'menu']) document.body.classList.toggle(`show-${k}`, this.shown === k); }
  async fill() {
    if (filled()) return (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    if (!canFill()) { this.game.hud.open('full'); if (this.game.state === 'play') this.game.state = 'card'; return; } // iPhones: only from the home screen
    try { await (root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen()); await screen.orientation?.lock?.('landscape'); } catch { /* some browsers will not turn the screen; fine */ }
  }
  update(game) {
    if (!this.small.matches) return; const st = game.story.stage, s = game.story.s, flood = st.id === 'flood', got = flood ? s.out : s.got, need = flood ? s.eggs : st.need, R = game.litter.river;
    this.icon('stage', st.id === 'gift' ? 'heart' : flood ? 'wave' : 'fish'); this.set('stage', `${Math.min(got, need)}/${need}`, `${st.name}: ${got} of ${need} ${st.unit}`); this.set('kids', st.id === 'gift' ? null : `${s.eggs}`, `${s.eggs} in the nest`); this.set('score', `${game.team.score}`, `${game.team.score} points this week`);
    this.set('coins', R ? `${R.purse}` : '0', `${R ? R.purse : 0} coins`); const k = R ? Math.round(R.clean[zoneOf(game.bird.pos.z)] * 100) : 0; this.set('river', `${k}%`, `The river here is ${k} percent clean`); this.set('power', game.bird.wound > 0.03 ? `${Math.round(100 - game.bird.wound * 100)}%` : null, 'Your strength'); this.set('crew', `${game.flock.length}`);
  }
}
