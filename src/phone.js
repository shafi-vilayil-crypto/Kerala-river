// The row of little buttons along the top: an icon and a number, and on a computer also a word, since there is
// room for it. Tapping one opens the panel it stands for. Also full screen, which phones do in two different ways.
import { zoneOf } from './rules.js';
import { APP } from './device.js';

const $ = (id) => document.getElementById(id);
const PATHS = { // drawn on a 24 × 24 grid
  nest: 'M3 11c0 5 4 8 9 8s9-3 9-8M2.500 11h19M5 14.500l14 1M6 17.500 18 13M9.500 11c0-3 1-4.500 2.500-4.500s2.500 1.500 2.500 4.500', sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400',
  heart: 'M12 20C5 15 3 11.5 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5C21 11.5 19 15 12 20Z', fish: 'M3 12c3-5 9-6 13-2l5-3v10l-5-3c-4 4-10 3-13-2ZM7.5 11.2v.1', egg: 'M12 3c4 0 6.5 6 6.5 10a6.5 6.5 0 0 1-13 0C5.5 9 8 3 12 3Z', wave: 'M2 9c3-3 5-3 7 0s4 3 6.500 0 4.500-3 6.500 0M2 16c3-3 5-3 7 0s4 3 6.500 0 4.500-3 6.500 0',
  pad: 'M8 2.500h8a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2ZM10.500 18.500h3',
  eye: 'M2 12c3-5 6.500-7 10-7s7 2 10 7c-3 5-6.500 7-10 7s-7-2-10-7ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  bolt: 'M13 2 5 13h6l-1 9 8-12h-6l1-8Z',
  star: 'M12 3l2.700 5.800 6.300.7-4.700 4.300 1.300 6.200-5.600-3.200L6.400 20l1.300-6.200L3 9.500l6.300-.7Z', coin: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9Z', drop: 'M12 3c4 5 6.500 8 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 11 8 8 12 3Z',
  people: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 4.500a3.500 3.500 0 0 1 0 6.200M18 14.500c2.300.8 3.500 2.700 3.500 5.500', full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', exit: 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5', menu: 'M4 7h16M4 12h16M4 17h16',
  invite: 'M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM3 20c0-4 3-6 7-6 1.500 0 2.800.3 4 .8M18 14v6M15 17h6', cup: 'M7 4h10v5a5 5 0 0 1-10 0ZM7 5.500H4c0 3 1 4.500 3.300 4.500M17 5.500h3c0 3-1 4.500-3.300 4.500M12 14v3M8.500 20h7M10 17h4', book: 'M12 6c-2-1.500-5-2-8-1.500v14c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500v-14C17 4 14 4.500 12 6ZM12 6v14', dials: 'M4 7h9M17 7h3M15 5v4M4 12h3M11 12h9M9 10v4M4 17h7M15 17h5M13 15v4',
};
const icon = (k) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', PATHS[k]); s.append(p); return s; };

const root = document.documentElement;
export const canFill = () => !!(root.requestFullscreen || root.webkitRequestFullscreen);
export const filled = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
export const installed = () => APP || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || (matchMedia('(display-mode: fullscreen)').matches && !filled());

export class Phone {
  constructor(game) {
    this.game = game; this.small = matchMedia('(pointer: coarse), (max-width: 620px), (max-height: 480px)'); const fit = () => { document.body.classList.toggle('small', this.small.matches); this.show(null); }; this.small.addEventListener('change', fit);
    this.chips = {}; for (const [k, i, open, word] of [['stage', 'heart', 'panel', ''], ['kids', 'egg', 'panel', 'Young'], ['score', 'star', 'panel', 'Points'], ['coins', 'coin', 'panel', 'Coins'], ['river', 'drop', 'panel', 'Clean river'], ['power', 'bolt', 'panel', 'Strength']]) this.add('chips', k, i, () => this.show(open), word);
    for (const [k, i] of [['river', 'wave'], ['invite', 'invite'], ['board', 'cup'], ['journal', 'book'], ['settings', 'dials'], ['stars', 'star']]) $('menu').querySelector(`[data-open=${k}]`).prepend(icon(i)); { const b = this.wide = document.createElement('button'); b.type = 'button'; b.className = 'wide'; b.append(icon('full'), 'Full screen'); b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); this.fill(); }); $('menu').append(b); }
    { const b = document.createElement('button'); b.type = 'button'; b.className = 'wide'; b.append(icon('eye'), 'View'); b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); game.input.pressed.view = true; }); $('menu').insertBefore(b, this.wide); }
    { const b = document.createElement('button'); b.type = 'button'; b.className = 'wide'; b.append(icon('pad'), 'Phone'); b.title = 'Use your phone as the controller (K)'; b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); game.pad.open(); }); $('menu').insertBefore(b, this.wide); }
    this.add('tools', 'crew', 'people', () => this.show('crew')); this.add('tools', 'full', 'full', () => this.fill()); this.add('tools', 'view', 'eye', () => { game.input.pressed.view = true; }); this.chips.view.b.setAttribute('aria-label', 'Change the view'); this.add('tools', 'menu', 'menu', () => this.show('menu')); this.chips.crew.b.setAttribute('aria-label', 'Your Realm'); this.chips.menu.b.setAttribute('aria-label', 'Menu'); this.chips.full.b.setAttribute('aria-label', 'Full screen');
    $('fullButton').addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); this.fill(); });
    $('game').addEventListener('pointerdown', () => this.show(null)); $('menu').addEventListener('click', () => this.show(null)); for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, () => { this.icon('full', filled() ? 'exit' : 'full'); this.wide.replaceChildren(icon(filled() ? 'exit' : 'full'), filled() ? 'Leave full screen' : 'Full screen'); setTimeout(() => game.resize(), 80); });
    $('eatButton').addEventListener('click', (e) => { e.stopPropagation(); e.currentTarget.blur(); game.input.pressed.eat = true; });
    for (const [id, k] of [['doorButton', 'sit'], ['turnButton', 'eat'], ['mateButton', 'letgo']]) $(id).addEventListener('click', (e) => { e.stopPropagation(); e.currentTarget.blur(); game.input.pressed[k] = true; });
    $('dropButton').addEventListener('click', (e) => { e.stopPropagation(); e.currentTarget.blur(); game.input.pressed.letgo = true; });
    if (installed()) document.body.classList.add('installed'); fit();
  }
  add(where, k, i, tap, word = '') { const b = document.createElement('button'), n = document.createElement('span'), w = document.createElement('em'); b.type = 'button'; w.textContent = word; b.append(icon(i), w, n); b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); tap(); }); $(where).append(b); this.chips[k] = { b, n, i, w }; }
  word(k, text) { const c = this.chips[k]; if (c.w.textContent !== text) c.w.textContent = text; }
  icon(k, i) { const c = this.chips[k]; if (c.i === i) return; c.i = i; c.b.firstChild.replaceWith(icon(i)); }
  set(k, text, label) { const c = this.chips[k], on = text !== null; if (c.b.hidden === on) c.b.hidden = !on; if (on && c.n.textContent !== text) { c.n.textContent = text; if (label) c.b.setAttribute('aria-label', label); } }
  show(what) { const was = this.shown; this.shown = what === was ? null : what; for (const k of ['panel', 'crew', 'menu']) document.body.classList.toggle(`show-${k}`, this.shown === k); }
  async fill() {
    if (filled()) return (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    if (!canFill()) { this.game.hud.open('full'); if (this.game.state === 'play') this.game.state = 'card'; return; } // iPhones: only from the home screen
    try { await (root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen()); await screen.orientation?.lock?.('landscape'); } catch { /* some browsers will not turn the screen; fine */ }
  }
  update(game) {
    const st = game.story.stage, s = game.story.s, flood = st.id === 'flood', how = game.story.tell(), R = game.litter.river;
    this.icon('stage', st.id === 'gift' ? 'heart' : st.id === 'nest' ? 'nest' : st.id === 'eggs' ? 'sun' : flood ? 'wave' : 'fish'); this.set('stage', how.chip, `${st.name}: ${how.text}`); this.chips.stage.b.classList.toggle('warn', !!how.warn); this.word('stage', st.name); this.word('kids', st.id === 'eggs' ? 'Eggs' : 'Young'); this.set('kids', st.id === 'gift' || st.id === 'nest' || s.tale ? null : `${s.eggs}`, `${s.eggs} in the nest`); this.set('score', `${game.team.score}`, `${game.team.score} points this week`);
    this.set('coins', R ? `${R.purse}` : '0', `${R ? R.purse : 0} coins`); const k = R ? Math.round(game.litter.clean(game.bird.pos.z) * 100) : 0; this.set('river', `${k}%`, `The river here is ${k} percent clean`); this.set('power', game.bird.wound > 0.03 ? `${Math.round(100 - game.bird.wound * 100)}%` : null, 'Your strength'); this.set('crew', `${game.flock.length}`);
  }
}
