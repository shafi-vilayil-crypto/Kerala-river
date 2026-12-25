// The front door: who you are and which Realm you fly for. It works from the first second, long before the
// forest has loaded: friends see who is playing, press the button, and are let in as soon as the river is ready.
// Names come from other people, so they only ever go in through textContent.
import { TEAM_MAX } from './rules.js';
import { keep, asked, teams, about } from './net.js';
import { lock } from './lock.js';
import { opened, loaded, flying } from './count.js';

if (matchMedia('(pointer: coarse)').matches) lock('button, a, summary, label, #start', '#overlay, #padBox');

// Always the locked line: without it there is no microphone, and others could read along.
if (location.protocol === 'http:' && !/^(localhost|127\.|10\.|192\.168\.|\[::1\])/.test(location.hostname)) location.replace(`https:${location.href.slice(5)}`);
const $ = (id) => document.getElementById(id), NEW = 'new';
const tries = (n) => { try { if (n === undefined) return Number(sessionStorage.getItem('ponman.tries')) || 0; if (n) sessionStorage.setItem('ponman.tries', n); else sessionStorage.removeItem('ponman.tries'); } catch { /* no storage: one try after another, by hand */ } return n === undefined ? 9 : n; };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const list = (names) => (names.length < 2 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

class Door {
  constructor() {
    if (window.tooOld) { this.gone = true; window.early.door = true; $('start').addEventListener('submit', (e) => e.preventDefault()); return; } // src/old.js has said why
    const mine = teams(), known = mine.find((t) => t.code === asked); this.game = null; this.choice = null; this.share = 0; this.shown = 0;
    this.teams = [...(asked ? [{ code: asked, name: known?.name || '', me: known?.me, invited: !known }] : []), ...mine.filter((t) => t.code !== asked)].slice(0, 3); this.pick = this.teams[0]?.code || NEW;
    $('myName').value ||= keep.read('name', ''); $('nameRealm').addEventListener('click', () => { this.named = true; this.draw(); $('teamName').focus(); }); $('inApp').hidden = !/LinkedInApp|FBAN|FBAV|Instagram/i.test(navigator.userAgent);
    $('start').addEventListener('submit', (e) => { e.preventDefault(); this.press(); });
    $('river')?.addEventListener('error', () => this.lost()); // the game's own files
    document.addEventListener('intro', () => this.draw()); this.bar(); const early = window.early || {}; early.door = true; this.back(); this.draw(); if (early.pressed) this.press(); opened(); this.ask(); this.timer = setInterval(() => { if (!document.hidden) this.ask(); }, 12000);
  }
  get team() { return this.teams.find((t) => t.code === this.pick) || null; }
  async ask() { await Promise.all(this.teams.map(async (t) => { t.now = await about(t.code, t.me); if (t.now?.name) t.name = t.now.name; })); if (this.timer) this.draw(); }
  shut(t) { return !!t && !!t.now && ((t.invited && t.now.error === 'none') || (t.now.on || []).length >= TEAM_MAX); } // no way in

  tell(t) {
    const a = t.now; if (a === undefined) return 'Looking who is there…'; if (a === null) return 'No connection to the Realm right now'; if (a.error) return t.invited ? 'This invite link no longer works' : 'Your nest is waiting';
    const on = a.on || [], off = a.off ? `${a.off} offline` : ''; if (on.length >= TEAM_MAX) return `${list(on)} are playing. All ${TEAM_MAX} places are taken right now`;
    return [on.length ? `${list(on)} ${on.length > 1 ? 'are' : 'is'} playing now` : 'Nobody is flying right now', off].filter(Boolean).join(' · ');
  }
  draw() {
    const t = this.team, box = $('teams'), focus = document.activeElement?.dataset?.team; box.hidden = !this.teams.length;
    const card = (code, name, small, cls = '') => { const b = el('button', cls); b.type = 'button'; b.dataset.team = code; b.setAttribute('aria-pressed', code === this.pick); b.append(el('b', '', name), el('small', '', small)); b.disabled = !!this.choice; b.addEventListener('click', () => { this.pick = code; this.draw(); if (code === NEW) $('teamName').focus(); }); return b; };
    box.replaceChildren(...this.teams.map((q) => { const b = card(q.code, q.name || 'Your friends’ Realm', this.tell(q), (q.now?.on || []).length ? 'live' : ''); if (q.invited) b.prepend(el('em', '', 'You are invited')); return b; }), card(NEW, 'Start a new Realm', 'Name your own family and invite friends'));
    if (focus) box.querySelector(`[data-team="${focus}"]`)?.focus();
    const crew = window.intro?.mode === 'team'; $('teamRow').hidden = !!t || !(this.named || this.teams.length || crew); $('nameRealm').hidden = !!t || !$('teamRow').hidden; /* a newcomer needs no second name to fly */ const on = t?.now?.on || [], alone = t && t.now && !t.now.error && !on.length; $('doorTell').hidden = !alone; $('doorTell').textContent = 'Fly alone for now. Your friends can join any time.';
    const b = $('startButton'); b.disabled = !!this.choice || this.shut(t);
    b.textContent = this.choice ? (this.share < 1 ? `You are in. Loading… ${this.shown}%` : 'You are in. Almost there…') : !t ? 'Start flying' : on.length && !this.shut(t) ? `Play with ${on.length > 2 ? `${on[0]} and ${on.length - 1} more` : list(on)}` : 'Enter the team';
    $('loading').hidden = !!this.game && !window.intro?.on;
  }
  progress(k) { this.share = k; this.bar(); }
  growing(k) { this.grown = Math.min(k, 1); this.bar(); }
  // One honest number for the whole wait: the code files first, then pictures and models; then the forest growing.
  bar() {
    if (this.gone || this.game) return clearInterval(this.code); this.code ||= setInterval(() => this.bar(), 200);
    const all = document.querySelectorAll('link[rel=modulepreload][href^="src/"]').length, got = this.share ? 1 : all ? Math.min(1, performance.getEntriesByType('resource').filter((e) => e.name.includes('/src/')).length / all) : 0;
    const n = Math.max(this.shown || 0, Math.round(25 * got + 55 * this.share + 18 * (this.grown || 0))); if (n === this.shown) return; this.shown = n; const L = $('loading');
    L.setAttribute('aria-valuenow', n); L.children[0].textContent = this.share < 1 ? 'Loading the river' : 'Growing the forest'; L.children[1].textContent = `${n}%`; L.querySelector('i').style.width = `${n}%`; if (this.choice) this.draw();
  }
  press() {
    const t = this.team, name = $('myName'); if (this.choice || this.shut(t)) return;
    document.activeElement?.blur(); this.choice = [name.value, t ? t.name : $('teamName').value, t ? t.code : null]; this.draw(); if (this.game) this.enter();
  }
  open(game) { this.game = game; clearInterval(this.code); { const L = $('loading'); L.setAttribute('aria-valuenow', 100); L.children[0].textContent = 'Ready'; L.children[1].textContent = '100%'; L.querySelector('i').style.width = '100%'; } game.shot = () => (window.intro?.step < 3 ? window.intro.step : 0); let n = 0; const alive = () => (++n > 4 ? document.body.classList.add('alive') : requestAnimationFrame(alive)); alive(); loaded(); tries(0); if (this.choice) this.enter(); else this.draw(); } // the river is ready
  enter() { clearInterval(this.timer); this.timer = 0; flying(); document.body.classList.add('alive'); this.game.begin(...this.choice); if (window.intro?.mode === 'team' && !this.choice[2]) this.game.gather(); }
  broken(text) { if (this.gone) return; clearInterval(this.timer); this.timer = 0; const b = $('startButton'); b.disabled = true; b.textContent = text; $('loading').hidden = true; }
  // A file did not arrive: a weak line, a train, a tunnel. What did arrive is kept, so asking again is cheap. The page
  // comes back by itself a few times, remembers who pressed the button, and only then asks for a hand.
  lost() {
    if (this.gone || this.game) return; this.gone = true; const n = tries() + 1, b = $('startButton');
    const again = () => { try { sessionStorage.setItem('ponman.door', JSON.stringify({ at: Date.now(), choice: this.choice, typed: [$('myName').value, $('teamName').value] })); } catch { /* no storage, no memory */ } location.reload(); };
    if (n <= 4) { tries(n); if (this.choice) b.textContent = 'The connection dropped. Trying again…'; setTimeout(again, 700 * 2 ** n); return; } // whoever is still typing notices nothing
    clearInterval(this.timer); this.timer = 0; $('loading').hidden = true;
    b.disabled = false; b.textContent = 'No connection. Try again'; b.addEventListener('click', (e) => { e.preventDefault(); e.stopImmediatePropagation(); tries(0); again(); }, true);
  }
  // back after such a reload: the name is still there, and whoever had pressed the button is let in without pressing again
  back() {
    let d = null; try { d = JSON.parse(sessionStorage.getItem('ponman.door')); sessionStorage.removeItem('ponman.door'); } catch { /* nothing kept */ } if (!d || !(Date.now() - d.at < 180000) || !Array.isArray(d.typed)) return;
    $('myName').value = String(d.typed[0] ?? '').slice(0, 16); $('teamName').value = String(d.typed[1] ?? '').slice(0, 22); if (Array.isArray(d.choice) && d.choice.length === 3) { this.choice = d.choice; this.draw(); } else if (d.pressed && window.early) window.early.pressed = true;
  }
}
export const door = new Door();
