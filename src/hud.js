// DOM overlay. Everything the player reads lives here. Names come from other people, so they only
// ever go in through textContent.
import { CONFIG } from './config.js';
import { TALES } from './tales.js';
import { riverMap } from './map.js';
import { levelOf, levelName, levelFrom, daysLeft, VALUE, WORKS, zoneOf, zoneMid, health, BLOOM } from './rules.js';
import { nearestPlace, UPPER, SPOTS, STRETCHES } from './places.js';
import { FROM } from './cormorant.js';
import { COLORS } from './friends.js';
import { CALLS } from './calls.js';
import { Net } from './net.js';
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

const tint = (k) => (k < 0.35 ? '#c98a4a' : k < 0.65 ? '#c9c25a' : '#5fd08a');
const nameAt = (z) => nearestPlace(z).name;

export class HUD {
  constructor() {
    this.el = {}; for (const id of ['stageName', 'got', 'progressFill', 'eggs', 'kids', 'score', 'clock', 'where', 'depth', 'breath', 'breathFill', 'toasts', 'overlay', 'card', 'cardText', 'cardAction', 'controls', 'vignette', 'hurt', 'hint', 'marks', 'points', 'crew', 'banner', 'start', 'pages', 'callMenu', 'grip', 'gripFill', 'purse', 'here']) this.el[id] = $(id);
    this.el.h1 = this.el.card.querySelector('h1'); this.el.h2 = this.el.card.querySelector('h2'); this.lastToast = { text: '', t: 0 };
  }
  wire(game) {
    this.game = game; const E = this.el;
    for (const b of document.querySelectorAll('[data-open]')) b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); if (game.state === 'title') return; if (b.dataset.open === 'stars') return game.stars.open(); if (b.dataset.open === 'board') game.refreshBoard(); this.open(b.dataset.open); game.state = 'card'; });
    E.callMenu.replaceChildren(...Object.entries(CALLS).map(([k, c], i) => { const b = el('button'), w = el('span'); b.type = 'button'; b.dataset.say = k; w.append(el('b', '', c.ml), el('small', '', `${c.say} · ${c.en}`)); b.append(el('kbd', '', `${i + 1}`), w); return b; })); { const b = el('button', 'own'), w = el('span'); b.type = 'button'; w.append(el('b', '', 'Write your own'), el('small', '', 'to your Realm')); b.append(el('kbd', '', '↵'), w); b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); E.callMenu.classList.remove('shown'); game.words.show(); }); E.callMenu.prepend(b); }
    this.wireVoice(game); window.addEventListener('resize', () => setTimeout(() => this.under(), 60)); // after the phone layout has settled
     $('callButton').addEventListener('click', () => { E.callMenu.classList.toggle('shown'); $('callButton').blur(); }); for (const b of document.querySelectorAll('[data-say]')) b.addEventListener('click', () => { E.callMenu.classList.remove('shown'); b.blur(); game.say(b.dataset.say); });
  }

  toast(text, color = '#fff') {
    const now = performance.now(); if (text === this.lastToast.text && now - this.lastToast.t < 1500) return; this.lastToast = { text, t: now };
    const d = el('div', '', text); d.style.color = color; this.el.toasts.appendChild(d); while (this.el.toasts.children.length > 3) this.el.toasts.firstChild.remove(); setTimeout(() => d.remove(), 1800 + text.length * 45);
  }
  // Points for fine flying: they pop up over the bird, then fly to the counter.
  pop(n, text, at, camera, to) {
    if (!text) return; const v = at.clone().project(camera), W = innerWidth, H = innerHeight, d = el('div', n < 0 ? 'pop lose' : n ? `pop p${n}` : 'pop'), out = !(Math.abs(v.x) <= 1.2 && Math.abs(v.z) <= 1), x = out ? W / 2 : Math.min(W * 0.8, Math.max(W * 0.2, (v.x + 1) / 2 * W)), y = out ? H * 0.42 : Math.min(H * 0.62, Math.max(H * 0.24, (1 - v.y) / 2 * H - H * 0.16));
    if (n) d.append(el('b', '', n < 0 ? `−${-n}` : `+${n}`)); d.append(el('span', '', text)); d.style.left = `${x}px`; d.style.top = `${y}px`; document.body.append(d);
    const r = to.getBoundingClientRect(), seen = n && r.width > 0, dx = seen ? r.left + r.width / 2 - x : 0, dy = seen ? r.top + r.height / 2 - y : -30, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, C = 'translate(-50%, -50%)';
    const a = d.animate(calm ? [{ opacity: 1, transform: C }, { opacity: 1, transform: C, offset: 0.9 }, { opacity: 0, transform: C }] : [{ opacity: 0, transform: `${C} scale(0.5)` }, { opacity: 1, transform: `${C} scale(1.14)`, offset: 0.09 }, { opacity: 1, transform: `${C} scale(1)`, offset: 0.15 }, { opacity: 1, transform: `${C} translateY(-8px) scale(1)`, offset: 0.62, easing: 'cubic-bezier(.5,0,.8,.4)' }, { opacity: seen ? 0.85 : 0, transform: `${C} translate(${dx}px, ${dy}px) scale(${seen ? 0.3 : 0.9})` }], { duration: calm ? 1800 : 1700 });
    if (seen && !calm) setTimeout(() => d.classList.add('go'), 1050); a.onfinish = () => { d.remove(); if (seen) { to.classList.remove('bump'); void to.offsetWidth; to.classList.add('bump'); to.classList.toggle('down', n < 0); } };
  }
  hurt(k) { const e = this.el.hurt; e.style.setProperty('--k', Math.min(1, 0.45 + k * 1.7).toFixed(2)); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  banner(big, small, seconds = 6) { const B = this.el.banner; B.replaceChildren(el('b', '', big), el('span', '', small)); B.classList.add('shown'); this.under(); clearTimeout(this.bannerT); this.bannerT = setTimeout(() => { B.classList.remove('shown'); this.under(); }, seconds * 1000); }
  // short notes go below a long banner, not over it
  under() { const B = this.el.banner, T = $('toasts'); T.style.top = ''; if (!B.classList.contains('shown')) return; const low = B.getBoundingClientRect().bottom + 8; if (T.getBoundingClientRect().top < low) T.style.top = `${Math.round(low)}px`; }
  stage(st, s) { this.banner(st.name, st.tell, st.kind ? 10 : 8); if (s && s.tale && !s.stage && !s.got) this.toast(`${TALES[s.tale].name}. ${TALES[s.tale].open}`, '#ffe0b0'); }
  arrive(p) { this.banner(p.name, p.local || '', 3); }
  found(name, count) { this.toast(`New in your journal: ${name} (${count})`, '#b6f09c'); }
  news(list) { this.banner('While you were away', list.join(' · '), 9); }

  update(game, dayLabel) {
    const { bird, story } = game, E = this.el, st = story.stage, s = story.s, T = (e, v) => { if (e.textContent !== v) e.textContent = v; };
    T(E.stageName, st.name); const how = story.tell(); T(E.got, how.text); E.got.classList.toggle('warn', !!how.warn); E.progressFill.style.width = `${100 * Math.min(1, how.full)}%`;
    const kids = st.id === 'gift' || st.id === 'nest' || s.tale ? -1 : s.eggs; if (kids !== this.kids) { this.kids = kids; E.eggs.replaceChildren(...(kids < 0 ? [] : [0, 1, 2].map((i) => el('i', i < kids ? '' : 'lost')))); } T(E.kids, kids < 0 ? `Season ${s.n} · ${story.tale.name}` : st.id === 'eggs' ? 'eggs' : 'young');
    const R = game.litter.river; if (R) { const k = game.litter.clean(bird.pos.z); T(E.purse, `${R.purse}`); E.here.firstChild.style.width = `${k * 100}%`; E.here.firstChild.style.background = tint(k); }
    T(E.score, `${game.team.score}`); T(E.clock, dayLabel); T(E.where, game.place ? game.place.name : '');
    const low = bird.inWater && !bird.floating || bird.breath < CONFIG.bird.breathSeconds - 0.1; E.breath.style.display = low ? 'block' : 'none'; if (low) { const f = bird.breath / CONFIG.bird.breathSeconds; E.breathFill.style.width = `${f * 100}%`; E.breathFill.className = f < 0.3 ? 'critical' : f < 0.6 ? 'low' : ''; }
    const c = bird.carrying, live = c && c.alive > 0; E.grip.style.display = live && !low ? 'block' : 'none'; if (live) E.gripFill.style.width = `${100 * c.alive / CONFIG.struggle.seconds}%`;
    E.depth.style.display = bird.inWater && !bird.floating ? 'block' : 'none'; if (bird.inWater) T(E.depth, `${Math.max(0, story.game.world.level() - bird.pos.y).toFixed(1)} m down`);
    E.vignette.className = bird.blackout > 0 ? 'blackout' : game.camUnder ? 'under' : '';
    const touch = game.input.touchSeen || game.pad.on, tip = game.state !== 'play' ? '' : bird.netted ? (game.friends.size ? `A friend must bite you free: ${game.fishers.left(bird)} s` : `${touch ? 'Tap ▲' : 'Press Space'} again and again to tear loose: ${game.fishers.left(bird)} s`) : bird.floating ? `${touch ? 'Tap ▲' : 'Press Space'}${bird.heaves() > 1 ? ` ${bird.heaves()} times quickly` : ''} to get out of the water${bird.floatT > CONFIG.float.grace ? '! It takes your strength' : ''}` : game.meal ? `${touch ? game.meal : 'F'} ${{ Eat: touch ? 'it to get your strength back' : 'to eat it and get your strength back', Leave: touch ? 'it here for a friend' : 'to leave it here for a friend', Take: touch ? 'a fish from the tray' : 'to take a fish from the tray' }[game.meal]}` : game.first.on ? '' : game.home.here && !bird.carrying && bird.satFor < 14 ? (touch ? 'Drag to look round · two fingers to come closer · ▲ to fly' : `Hold and drag to look round · E ${game.home.door ? 'go in' : 'look out'}${game.home.canTurn ? ' · F turn the eggs' : ''}${game.home.door || game.home.mateIn || story.stage.id === 'gift' ? '' : ' · X call her in'} · Space fly`) : bird.hurt > 0 ? (bird.perched ? 'Preening…' : 'Fouled feathers: you climb badly. Sit on a perch and preen') : bird.perched && bird.perched.spot && bird.perched.spot.mate && Math.sin(bird.yaw) < -0.35 ? `${touch ? '▲' : 'Space'} to fly up into the nest` : bird.perched && bird.satFor < CONFIG.patience && !c && game.time < 240 ? 'Sit still… let the river settle' : game.time < 45 ? (bird.perched ? `Fish are marked. ${touch ? '▲' : 'Space'} to take off, then hold ${touch ? '▼' : '↓'} above one to dive` : touch ? '◀ ▶ turn · tap ▲ to flap · hold ▼ to dive' : '← → turn · tap ↑ to flap · hold ↓ to tuck and dive') : bird.perched && bird.perched.kind !== 'nest' && game.time < 300 && bird.satFor < 12 ? (touch ? 'Drag to look · ◀ ▶ to walk · ▲ to fly' : 'Hold the mouse button and drag to look round (or hold Shift or Ctrl) · wheel to zoom · ← → ↑ to walk · Space to fly') : bird.goHome && (game.time < 300 || bird.carrying) ? `${touch ? 'Home' : 'E'} to fly into the nest` : game.perches.target && game.time < 300 ? `${touch ? 'Sit' : 'E'} to land on the marked spot` : ''; const meal = game.meal, eb = $('eatButton'); if (meal && eb.textContent !== meal) eb.textContent = meal; document.body.classList.toggle('canEat', !!meal); $('strength').hidden = !(bird.wound > 0.03); $('power').firstChild.style.width = `${100 - bird.wound * 100}%`; document.body.classList.toggle('holding', !!bird.carrying && game.state === 'play'); document.body.classList.toggle('canSit', (!!game.perches.target || !!bird.goHome) && game.state === 'play'); { const sb = $('sitButton'), w = bird.goHome ? 'Home' : 'Sit'; if (sb.textContent !== w) sb.textContent = w; } T(E.hint, tip); E.hint.style.opacity = tip ? 0.9 : 0;
    this.nest(game); document.body.classList.toggle('calm', game.quiet > 14 && game.state === 'play'); document.body.classList.toggle('playing', game.state !== 'title');
  }

  // the buttons that only make sense inside the nest
  nest(game) {
    const H = game.home; if (!H.here) return; const set = (id, text, on) => { const b = $(id); if (b.textContent !== text) b.textContent = text; if (b.hidden === on) b.hidden = !on; };
    set('doorButton', H.door ? 'Go in' : 'Look out', true); set('turnButton', 'Turn the eggs', H.canTurn); set('mateButton', 'Call her in', !H.mateIn && !H.door && game.story.stage.id !== 'gift');
  }

  // the birds in your team, top right
  team(game) {
    const E = this.el, on = new Set([game.net.me, ...game.friends.keys()]), rows = game.team.members.filter((m) => on.has(m[0]) || m[0] === 'me').slice(0, 4), have = new Set(rows.map((r) => r[0])); for (const f of game.friends.values()) if (!have.has(f.id)) rows.push([f.id, f.name, 0]); const off = game.net.online ? game.team.members.filter((m) => !on.has(m[0]) && m[0] !== 'me').length : 0; if (!rows.length) rows.push(['me', game.net.name || 'You', 0]);
    const lv = levelOf(game.team.life); E.crew.replaceChildren(el('b', '', game.net.team || ''), el('small', 'lv', `Realm level ${lv} · ${levelName(lv)}`), ...rows.map((m) => { const r = el('div'), d = el('i'), f = game.friends.get(m[0]); d.style.background = f ? f.color : COLORS[0]; const v = game.voice.of(f ? m[0] : game.net.me); if (v) r.className = `v-${v}`; r.append(d, el('span', '', m[1] + (game.story.s.stage >= 1 && game.story.s.keeper === m[0] ? ' ♥' : '')), el('s', ''), el('em', '', `${m[2]}`)); return r; }), ...(off ? [el('small', '', `${off} offline`)] : []));
  }

  // ---------------------------------------------------------------- voice
  // The button at the bottom: first it opens the page below, and once voice is on it is held to talk, or in an open call tapped to mute.
  wireVoice(game) {
    const b = $('voiceButton'), V = () => game.voice; const down = (e) => { if (!V().enabled || V().free) return; e.preventDefault(); b.setPointerCapture?.(e.pointerId); game.input.held.talk = true; }, up = () => { game.input.held.talk = false; };
    this.el.crew.addEventListener('click', (e) => { e.stopPropagation(); if (game.state === 'title') return; this.open('voice'); game.state = 'card'; }); // the Realm box leads back to muting and turning off
    b.addEventListener('pointerdown', down); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, up); b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); if (game.state === 'title') return; if (V().enabled) { if (V().free) game.muteMic(); return; } this.open('voice'); game.state = 'card'; });
  }
  voice(game, soft) { const b = $('voiceButton'), V = game.voice, open = V.enabled && V.free, t = open ? (V.shut ? 'Unmute' : 'Mute') : V.live ? 'Talking…' : V.enabled ? 'Hold to talk' : 'Voice'; b.textContent = t; b.setAttribute('aria-label', open ? `${t} your microphone` : t); b.title = open ? `${t} your microphone (T)` : ''; b.classList.toggle('live', V.live && !open); b.classList.toggle('open', open && !V.shut); b.classList.toggle('speaking', open && V.live); b.classList.toggle('shut', open && V.shut); document.body.classList.toggle('incall', open); this.team(game); if (!soft && !$('page-voice').hidden && game.state === 'card') this.page_voice(); }
  talkWays(how) {
    const g = this.game, box = el('div', 'ways'); for (const [free, name, tell] of [[true, 'Open call', 'Just talk, like a phone call. Mute whenever you like. Best with earphones.'], [false, 'Hold to talk', `Your microphone is silent until you hold ${how}.`]]) { const b = el('button'); b.type = 'button'; b.setAttribute('aria-pressed', g.voice.free === free); b.append(el('b', '', name), el('small', '', tell)); b.addEventListener('click', () => { g.setTalk(free); this.page_voice(); }); box.append(b); } return box;
  }
  page_voice(note = '') {
    const g = this.game, V = g.voice, box = $('page-voice'), rows = [], touch = matchMedia('(pointer: coarse)').matches, how = touch ? 'the Talk button' : 'T';
    if (!V.can) rows.push(el('p', '', 'This browser cannot open a microphone here. The quick calls still work.'));
    else if (!V.enabled) rows.push(el('p', '', 'Talk with your Realm while you fly. How do you want to talk?'), this.talkWays(how), el('p', 'dim', 'Your voice goes straight to friends in this Realm who also have voice on. If your networks do not allow that, it goes through our server, which keeps nothing. Nothing is recorded. A direct line means those friends’ devices can see your internet address, so use it only with people you know.'));
    else { rows.push(el('p', '', V.free ? (V.shut ? 'Voice is on, but you are muted.' : 'The call is open. Friends can hear you all the time.') : `Voice is on. Hold ${how} to speak.`), this.talkWays(how)); if (V.free) { const m = el('button', `mic${V.shut ? ' shut' : ''}`, V.shut ? 'Unmute my microphone' : 'Mute my microphone'); m.type = 'button'; m.addEventListener('click', () => g.muteMic()); rows.push(m); } const friends = [...g.friends.values()]; if (!friends.length) rows.push(el('p', 'dim', 'Nobody else is in the air yet.')); for (const f of friends) { const s = V.of(f.id), q = V.quiet.has(f.id), r = el('div', 'who'), m = el('button', '', q ? 'Unmute' : 'Mute'); m.type = 'button'; m.addEventListener('click', () => V.mute(f.id, !q)); r.append(el('b', '', f.name), el('span', '', q ? 'muted by you' : s === 'wait' ? 'connecting…' : s ? (V.peers.get(f.id).shut ? 'connected, microphone off' : V.peers.get(f.id).relay ? 'connected through our server' : 'connected') : 'voice is off')); if (s) r.append(m); rows.push(r); } }
    if (note) rows.push(el('p', 'warn', note));
    if (V.can) { const b = el('button', 'main', V.enabled ? 'Turn voice off' : V.state === 'asking' ? 'Waiting for your browser…' : 'Turn voice on'); b.type = 'button'; b.disabled = V.state === 'asking'; b.addEventListener('click', async () => { if (V.enabled) return V.turnOff(); const r = await V.turnOn(g.net.me); if (r === 'refused') this.page_voice('The browser did not allow the microphone. You can allow it in the address bar and try again.'); else if (r === 'none') this.page_voice('No microphone was found.'); else if (r === 'on') this.toast(V.free ? `The call is open. ${touch ? 'Tap the microphone' : 'Press T'} to mute yourself` : 'Voice is on. Tap your Realm’s names to mute a friend or turn it off', '#b8ffd6'); }); rows.push(b); }
    box.replaceChildren(...rows); this.show('voice', 'Realm voice', g.net.team || '', 'Tap outside to close');
  }

  // Pointers to things that matter: on the spot when in view, on the edge of the screen when not.
  // list: [{ at: Vector3, kind, label, color }]
  pointers(list, camera) {
    const box = this.el.points, asp = camera.aspect; while (box.children.length < list.length) box.appendChild(document.createElement('div')).append(el('b'), el('span')); const taken = [];
    [...box.children].forEach((e, i) => {
      const it = list[i]; e.style.display = it ? '' : 'none'; if (!it) return;
      const v = it.at.clone().applyMatrix4(camera.matrixWorldInverse), behind = v.z > -0.1, k = Math.tan(camera.fov * Math.PI / 360);
      let x = v.x / (Math.abs(v.z) * k * asp + 1e-3), y = v.y / (Math.abs(v.z) * k + 1e-3); const h = window.innerHeight, thumb = document.body.classList.contains('small'), lo = thumb ? Math.max(1 - (window.innerWidth < 561 ? 310 : 230) / h, 0.2) : 0.74, hi = thumb ? Math.max(1 - (window.innerWidth < 561 ? 270 : 250) / h, 0.1) : 0.74, side = thumb && window.innerWidth > 560 && x > 0 && y < 0.25 * Math.abs(x), tight = document.body.classList.contains('canEat') ? 0.16 : document.body.classList.contains('holding') ? 0.34 : 0.56, out = behind || Math.abs(x) > 0.9 || (side && x > tight && y < 0.1) || y > hi + (thumb ? 0.01 : 0.1) || y < -lo - (thumb ? 0.01 : 0.1); // on a phone, stay clear of the thumbs
      if (out) { if (behind && Math.abs(x) < 0.3) x = x < 0 ? -0.3 : 0.3; if (behind) y = Math.min(y, 0); const s = Math.min((thumb ? (side ? tight : 0.84) : 0.9) / Math.max(Math.abs(x), 1e-3), (y < 0 ? lo : hi) / Math.max(Math.abs(y), 1e-3)); x *= s; y *= s; }
      if (out) { const step = 60 / h; for (let n = 0; n < 6 && taken.some(([a, b]) => Math.abs(a - x) < 240 / window.innerWidth && Math.abs(b - y) < step); n++) y += y > 0 ? -step : step; taken.push([x, y]); } // two pointers at the same edge sit one above the other
      e.className = `${it.kind}${out ? ` edge${x < -0.6 ? ' l' : x > 0.6 ? ' r' : ''}` : ''}`; e.style.left = `${50 + x * 50}%`; e.style.top = `${50 - y * 50}%`; e.style.color = it.color || ''; e.firstChild.style.borderBottomColor = it.color || '';
      e.firstChild.style.transform = out ? `rotate(${Math.atan2(x * asp, y)}rad)` : 'rotate(180deg)'; if (e.lastChild.textContent !== it.label) e.lastChild.textContent = it.label;
    });
  }

  // ---------------------------------------------------------------- cards
  show(kind, big, small, action) { const E = this.el; if (this.game?.input.touchSeen || matchMedia('(pointer: coarse)').matches) action = action.replace(/^.*tap( outside)? to/i, 'Tap to'); E.card.scrollTop = 0; document.body.classList.add('carded'); E.overlay.className = kind; E.h1.textContent = big; E.h2.textContent = small; E.cardAction.textContent = action; E.controls.style.display = kind === 'help' ? '' : 'none'; E.cardText.style.display = E.start.style.display = kind === 'title' ? '' : 'none'; for (const p of E.pages.children) p.hidden = p.id !== `page-${kind}`; }
  showTitle() { this.show('title', 'PONMAN', 'പൊന്മാൻ · Kingfisher of the Chaliyar', ''); } // the rest is door.js
  showCenter(big, small, action) { this.show('center', big, small, action); }
  showHelp() { this.show('help', 'How to fly', '', 'H or tap to close'); }
  open(what) { this[`page_${what}`]?.(); }
  page_board() { const g = this.game; this.show('board', 'Realms on the river', g.boardData?.offline ? 'Not connected: this shows only your own nest' : `This week. A new board begins in ${daysLeft(Date.now())} ${daysLeft(Date.now()) === 1 ? 'day' : 'days'}`, 'B or tap to close'); }
  board(d) {
    const box = $('page-board'); const mine = d.mine && d.mine.id;
    const cell = (t, i) => { const c = el('div', `cell${t.id === mine || d.offline ? ' mine' : ''}`), h = el('div', 'top'); h.append(el('em', '', `${i}`), el('b', '', t.name), el('small', 'lv', `Level ${t.level || 1}`), el('strong', '', `${t.score}`)); const m = el('div', 'names'); for (const [n, s] of t.members) { const r = el('span'); r.append(el('u', '', n), el('i', '', `${s}`)); m.append(r); } c.append(h, m); c.append(el('small', '', `River ${t.river ?? 0}% clean${t.seasons ? ` · ${t.seasons} ${t.seasons === 1 ? 'season' : 'seasons'}` : ''}`)); return c; };
    const list = d.teams.map((t, i) => cell(t, i + 1)); if (d.mine && !d.teams.some((t) => t.id === mine) && d.mine.score) list.push(cell(d.mine, d.mine.rank));
    const old = (d.realms || []).map((r, i) => { const c = el('div', `legacy${r.id === mine ? ' mine' : ''}`); c.append(el('em', '', `${i + 1}`), el('b', '', r.name), el('span', '', `Level ${r.level} · ${levelName(r.level)}`)); return c; });
    box.replaceChildren(...(d.teams.length ? list : [el('p', 'dim', 'No fish on the board yet this week. Bring the first one home.')]), this.realmTell(), ...(old.length ? [el('h3', '', 'Highest Realms of all time'), ...old] : []));
  }
  realmTell() { const life = this.game.team.life || 0, lv = levelOf(life), next = levelFrom(lv + 1); return el('p', 'dim', `Your Realm is your family of kingfishers: one nest and all its birds. It is level ${lv}, ${levelName(lv)}, and needs ${next - life} more points for level ${lv + 1}${STRETCHES.some((q) => q.level === lv + 1) ? ', which opens a whole new stretch of the river' : lv < SPOTS[SPOTS.length - 1].level ? ', which opens a new place on the river' : ''}${lv === FROM - 1 ? ', and brings a dark stranger who fishes' : ''}. The weekly places change; the level stays for ever.`); }
  river() { if (!$('page-river').hidden && this.game.state === 'card') this.page_river(); }
  page_river() {
    const g = this.game, r = g?.litter.river, box = $('page-river'); if (!r) return; const up = g.bird.pos.z > UPPER.from, here = up ? -1 : zoneOf(g.bird.pos.z), now = Date.now(), map = el('div', 'reach'); r.clean.forEach((k, i) => { const c = el('div', i === here ? 'here' : ''), b = el('i'); b.style.height = `${Math.max(k * 100, 6)}%`; b.style.background = tint(k); const w = (r.weed && r.weed[i]) || 0, u = el('u'); u.style.height = `${w > 0.08 ? Math.round(w * 40) : 0}%`; c.title = `${nameAt(zoneMid(i))}: ${Math.round(k * 100)}% clean${w > 0.08 ? `, ${Math.round(w * 100)}% under water hyacinth` : ''}`; c.append(u, b, el('span', '', i === here ? 'you' : '')); map.append(c); });
    const works = el('div', 'works'); if (!up) for (const [k, w] of Object.entries(WORKS).sort((a, b) => (b[0] === 'weed') - (a[0] === 'weed'))) { if (k === 'weed' && !BLOOM.includes(here)) continue; const c = el('div'), left = k === 'day' || k === 'weed' ? 0 : Math.ceil((r[k][here] - now) / 864e5), done = left > 5 || (k === 'day' && r.clean[here] > 0.95) || (k === 'weed' && r.weed[here] < 0.1), b = el('button', 'main', left > 5 ? `${left} days left` : done ? 'Already clean' : `${w.cost} coins`); b.type = 'button'; b.disabled = done || r.purse < w.cost; b.addEventListener('click', () => g.buy(k)); c.append(el('b', '', w.name), el('span', '', w.tell), b); works.append(c); }
    for (const q of g.deep.spots.values()) { const c = map.children[zoneOf(q.z)]; if (c) { c.classList.add('spot'); c.title += ', chemmeen spotted'; } } const luck = [...g.deep.spots.values()].map((q) => el('p', 'spotted', `Chemmeen spotted ${Math.round(Math.hypot(q.x - g.bird.pos.x, q.z - g.bird.pos.z))} m from you, by ${nameAt(q.z)}`)); box.replaceChildren(map, ...luck, el('p', 'dim', 'Upstream on the left, downstream on the right. New litter drifts in every day. Stripes show water hyacinth.'), el('p', '', up ? `The upper river is clean, and nothing needs doing here. The bars show the river below the upper bend. Your Realm has ${r.purse} coins.` : `${nameAt(zoneMid(here)).replace(/^the /i, 'The ')}: ${Math.round(r.clean[here] * 100)}% clean${BLOOM.includes(here) && r.weed[here] > 0.08 ? `, ${Math.round(r.weed[here] * 100)}% under water hyacinth` : ''}. ${r.fry > now ? 'Young fish from the run are in the river. ' : ''}Your Realm has ${r.purse} coins.`), works); this.show('river', 'The river', `${Math.round(health(r) * 100)}% clean from end to end · ${r.picked} pieces of litter taken out`, matchMedia('(pointer: coarse)').matches ? 'Tap outside to close' : 'C or tap outside to close');
  }
  page_stars() { $('page-stars').replaceChildren(this.game.stars.page()); this.show('stars', 'How was your flight?', '', ''); }
  page_full() { // iPhones have no full-screen button for games: the way round it is an icon on the home screen
    const net = this.game.net, code = net.saved && net.saved.code; if (code) history.replaceState(null, '', net.online ? net.link : `${location.pathname}?t=${code}`); /* only while this page is open: hide() */ const list = el('ol'); for (const t of ['Open this page in Safari.', 'Tap the Share button, the square with an arrow.', 'Choose “Add to Home Screen”, then Add.', 'Start Ponman from its new icon. It fills the whole screen.']) list.append(el('li', '', t));
    $('page-full').replaceChildren(list, el('p', 'dim', code ? 'The icon opens your own Realm. Type your nickname there once more.' : 'It asks for your nickname once more there.')); this.show('full', 'Full screen', 'This phone allows it only from the home screen', 'Tap to close');
  }
  page_settings() {
    const g = this.game, box = $('page-settings'), touch = matchMedia('(pointer: coarse)').matches;
    const row = (k, name, tell) => { const l = el('label'), i = el('input'), n = el('output', '', `${g.levels[k]}`), top = el('span'); i.type = 'range'; i.min = 0; i.max = 100; i.step = 1; i.value = g.levels[k]; i.setAttribute('aria-label', name); i.addEventListener('input', () => { g.setLevel(k, +i.value); n.textContent = i.value; }); i.addEventListener('change', () => i.blur()); if (k === 'rest') i.addEventListener('change', () => g.fx.whistle()); top.append(el('b', '', name), n); l.append(top, i, el('small', '', tell)); return l; };
    const m = el('button', 'quiet', g.fx.muted ? 'Sound is off. Turn it on' : 'Mute everything'), r = el('button', 'quiet', 'Back to normal'); m.type = r.type = 'button'; m.addEventListener('click', () => { g.setMuted(!g.fx.muted); this.page_settings(); }); r.addEventListener('click', () => { for (const [k, v] of [['river', 50], ['rain', 50], ['wild', 50], ['rest', 50], ['voice', 100]]) g.setLevel(k, v); this.page_settings(); });
    const two = el('div', 'two'), again = el('button', 'quiet', 'Show me the first flight again'); again.type = 'button'; again.addEventListener('click', () => { g.state = 'play'; this.hide(); g.first.begin(); }); two.append(m, r, again); box.replaceChildren(row('river', 'River', 'The water, wherever you are. Move it and listen.'), row('rain', 'Rain and thunder', 'Drops on the leaves and the river. Thunder is rare and far away.'), row('wild', 'Birds and night animals', 'Small birds, jackals, crickets, and the factories.'), row('rest', 'Splashes and wind', 'Also your calls and the dive.'), row('voice', 'Friends’ voices', 'Only when Realm voice is on.'), two); this.show('settings', 'Settings', 'Sound, kept on this device', touch ? 'Tap outside to close' : 'O or tap outside to close');
  }
  page_journal() {
    const R = this.game.journal.rows, box = $('page-journal'), a = el('div', 'life'); for (const r of R.life) { const c = el('div', r.got ? '' : 'no'); c.append(el('b', '', r.got ? r.name : '?'), el('span', '', r.got ? `${r.local ? `${r.local} · ` : ''}${VALUE[r.k] ? `${VALUE[r.k]} point${VALUE[r.k] === 1 ? "" : "s"}. ` : ''}${r.text}` : 'Not met yet')); a.append(c); }
    const p = el('p', 'dim', `Places visited: ${R.places.filter((q) => q.got).map((q) => q.name).join(', ') || 'none yet'}`); box.replaceChildren(riverMap(this.game), el('h3', '', 'Who lives here'), a, p); this.show('journal', 'Map and journal', `${this.game.journal.count} met on the river`, 'J or tap to close');
  }
  page_invite() {
    const g = this.game, box = $('page-invite'), on = g.net.online; if (!on) box.replaceChildren(el('p', '', 'The Realm server cannot be reached right now, so friends cannot join. Your own nest is kept on this device.'));
    else { const i = el('input'), b = el('button', 'main', navigator.share ? 'Send to a friend' : 'Copy the link'), n = el('p', 'dim', 'Up to four birds. Only people with this link can join.'); i.readOnly = true; i.value = g.net.link; i.setAttribute('aria-label', 'Invite link'); b.type = 'button'; b.addEventListener('click', async () => { try { if (navigator.share) await navigator.share({ title: 'Ponman', text: `Come and fly with ${g.net.team}`, url: g.net.link }); else { await navigator.clipboard.writeText(g.net.link); b.textContent = 'Copied'; } } catch { i.focus(); i.select(); } }); box.replaceChildren(i, b, n, ...this.keeping()); if (g.net.mine && !g.net.folk) g.net.send({ t: 'door', do: 'see' }); }
    this.show('invite', 'Fly with friends', g.net.team || '', matchMedia('(pointer: coarse)').matches ? 'Tap outside to close' : 'I or tap outside to close');
  }
  // The door of the Realm, for whoever made it: a new invite link, and who belongs here. Two presses for each.
  door() { if (!$('page-invite').hidden && this.game.state === 'card') this.page_invite(); }
  keeping() {
    const net = this.game.net; if (!net.mine) return [el('p', 'dim', 'Only its maker can change the link.')];
    const twice = (text, ask, tap) => { const b = el('button', 'quiet', text); let t = 0; b.type = 'button'; b.addEventListener('click', () => { if (t) { clearTimeout(t); b.disabled = true; return tap(); } b.textContent = ask; t = setTimeout(() => { t = 0; b.textContent = text; }, 4000); }); return b; };
    const fresh = twice('Make a new link', 'Stop the old link? Press again', () => { net.send({ t: 'door', do: 'new' }); this.game.toast('The old link no longer works. Send friends the new one.', '#9be7ff'); }), folk = net.folk || [], list = el('div', 'folk');
    for (const [id, name, , here] of folk) { const r = el('div'); r.append(el('span', '', name), el('small', 'dim', here ? 'flying now' : ''), twice('Remove', 'Remove? Press again', () => { net.send({ t: 'door', do: 'out', who: id }); this.game.toast(`${name} is out, and the invite link is new.`, '#9be7ff'); })); list.append(r); }
    return [fresh, el('p', 'dim', 'The old link stops. Your friends stay.'), ...(folk.length ? [el('h3', '', 'Who belongs to your Realm'), list] : [])];
  }
  season(d, by, game) { const w = ['The nest is empty', 'One young kingfisher is on the wing', 'Two young kingfishers are on the wing', 'All three are on the wing'][d.young] || '', t = TALES[d.tale | 0] || TALES[0], next = TALES[((d.tale | 0) + 1) % TALES.length]; this.show('center', `Season ${d.n} complete`, `${t.over || w}${by ? `. Fish brought home: ${by}` : ''}`, `Next: ${next.name}${next.local ? `, ${next.local}` : ''}. ${next.open || 'The clouds are back, and she is calling again.'} Tap to go on`); if (game.state === 'play') game.state = 'card'; }
  hide() { if (this.game?.net.online) Net.clean(); this.el.overlay.className = 'hidden'; document.body.classList.remove('carded'); }
}
