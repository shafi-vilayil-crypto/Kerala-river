// The phone's side of the phone controller (pad.html). It sends where the thumb or the phone leans, what is held,
// and how often each button was pressed, the moment anything changes. pad.js on the computer does the rest.
import { Link, PAD_CODE, HOLDS, PRESSES, padKey } from './padlink.js';
import { CALLS } from './calls.js';
import { lock } from './lock.js';
import { tidy, WORDS_MAX } from './rules.js';
import { canFill, filled, fill, onFill, installed } from './full.js';

lock('#front button, #sheet button', '#front, #sheet', 'header button, #sheet .hold');

const $ = (id) => document.getElementById(id), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), rad = Math.PI / 180, kept = (k, make) => { try { return sessionStorage.getItem(k) || (sessionStorage.setItem(k, make()), sessionStorage.getItem(k)); } catch { return make(); } };
// The icon on a home screen always opens the code it was made with. A newer one, typed in there, is kept beside it.
const asked = location.hash.slice(1).toUpperCase(), typed = () => { try { const o = JSON.parse(localStorage.getItem('ponman.typed')); return o && o.from === asked && PAD_CODE.test(o.code) ? o.code : ''; } catch { return ''; } };
const code = typed() || asked, visit = Math.floor(Math.random() * 1e9), BUZZ = { hit: [70, 40, 90], catch: [35, 40, 35], splash: [45], land: [15] };

let link = null, seq = 0, x = 0, y = 0, lookX = 0, lookY = 0, bits = 0, tilting = false, thumb = null, level = null, sent = 0, due = 0, heard = 0, delay = 0, now = { s: '', a: [] }, drawn = '', lastStuck = 0;
const count = PRESSES.map(() => 0), times = new Map();

// ---- sending: at once, but never more than about 100 times a second
function send() {
  clearTimeout(due); due = 0; if (!link) return; const t = performance.now(); if (t - sent < (link.direct ? 9 : 30)) { due = setTimeout(send, (link.direct ? 10 : 31) - (t - sent)); return; }
  sent = t; const m = ['i', visit, ++seq, tilting && !thumb ? 1 : 0, Math.round(x * 100) / 100, Math.round(y * 100) / 100, Math.round(lookX), Math.round(lookY), bits, count];
  times.set(seq, t); if (times.size > 200) times.delete(times.keys().next().value); if (link.direct && t - heard > 400) link.post(m); link.send(m, true); // no answer for a while: try both ways
}
const press = (k) => { count[PRESSES.indexOf(k)]++; send(); }, hold = (k, on) => { const b = 1 << HOLDS.indexOf(k); if (on === !!(bits & b)) return; bits = on ? bits | b : bits & ~b; if (on) count[PRESSES.indexOf(k)]++; send(); };
setInterval(() => { const t = performance.now(); if (!link || document.hidden) return; if (t - sent > 90) send(); if (link.direct && t - heard > 1600 && t - lastStuck > 6000) { lastStuck = t; link.stuck(); } }, 50);

function hear(m) {
  if (Array.isArray(m) && m[0] === 'e') { const t = times.get(m[1]); heard = performance.now(); if (t !== undefined) { delay = delay ? delay * 0.9 + (heard - t) / 2 * 0.1 : (heard - t) / 2; times.delete(m[1]); } return; }
  if (m.t === 'now' && Array.isArray(m.a)) { now = m; draw(); }
  if (m.t === 'buzz' && BUZZ[m.k] && navigator.vibrate) navigator.vibrate(BUZZ[m.k]);
  if (m.t === 'bye') { link.over = 'bye'; link.close(); draw(); }
}

// ---- what it shows
const TELL = { fly: () => (tilting ? 'Tilt to turn · tip forward to dive · tip back to climb' : 'Left thumb turns · up climbs · down dives'), sit: () => `Drag here to look round · ${tilting ? '' : 'thumb to walk · '}▲ to fly`, nest: () => 'Drag here to look round · ▲ to fly out', float: () => 'Tap ▲ quickly to get out of the water', net: () => 'Tap ▲ again and again to tear loose', dive: () => 'Bite the fish, then ▲ to come up', title: () => 'Press ▲ to start', card: () => 'Press ▲ to go on', paused: () => 'Resting. Press ▲ to fly on', help: () => 'Press ▲ to go on' };
const OVER = { moved: 'Another phone, or another tab, is steering now.', taken: 'This code is in use.', bye: 'Disconnected. Scan a new code to fly again.' };
function draw() {
  const way = link ? link.way : 'none', ok = way !== 'none' && performance.now() - heard < 2500, s = $('state'); s.className = ok ? 'good' : link && link.over ? 'bad' : ''; const word = ok ? `${Math.max(1, Math.round(delay))} ms${way === 'server' ? ' · via server' : ''}` : link && link.over ? 'Ended' : link && link.known && !link.there ? 'Computer not found' : 'Connecting'; if (s.lastChild.textContent !== word) s.lastChild.textContent = word;
  const key = JSON.stringify([now, tilting, ok, link && link.over, link && link.there]); if (key === drawn) return; drawn = key;
  $('points').textContent = ok ? `★ ${now.p ?? 0}` : ''; $('power').textContent = ok && now.w < 98 ? `Strength ${now.w}%` : ''; $('tiltButton').className = tilting ? 'on' : ''; $('stick').className = tilting ? 'tilt' : ''; $('look').className = now.s === 'sit' || now.s === 'nest' || now.s === 'float' ? 'live' : '';
  $('tell').textContent = link && link.over ? OVER[link.over] : !ok ? (link && link.known && !link.there ? 'Keep the game open on your computer.' : '') : (TELL[now.s] || (() => ''))(); $('flapWord').textContent = { title: 'Start', card: 'Go on', paused: 'Fly on', help: 'Go on', sit: 'Fly', nest: 'Fly' }[now.s] || 'Flap';
  $('acts').replaceChildren(...now.a.slice(0, 4).filter((a) => Array.isArray(a) && PRESSES.includes(a[0])).map(([k, name]) => { const b = el('button', '', String(name).slice(0, 24)); b.type = 'button'; b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); press(k); }); return b; }));
}
setInterval(draw, 400);

// ---- buttons
for (const k of ['flap', 'dive']) { const b = $(k), off = () => { b.classList.remove('on'); hold(k, false); }; b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); hold(k, true); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, off); }
$('viewButton').addEventListener('click', () => press('view')); $('tiltButton').addEventListener('click', () => (tilting ? setTilt(false) : askTilt()));
function sheet(list) { const s = $('sheet'), shut = () => { s.hidden = true; hold('talk', false); }, x = el('button', 'shut', 'Close'); x.type = 'button'; x.addEventListener('click', shut); s.replaceChildren(...list.map(([k, name, small]) => { const b = el('button', '', name); b.type = 'button'; if (small) b.append(el('small', '', small)); if (k === 'talk' && now.m === 'hold') { b.className = 'hold'; b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); hold('talk', true); }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => hold('talk', false)); } else b.addEventListener('click', () => { shut(); if (k === 'level') level = null; else press(k); }); return b; }), x); s.hidden = false; return shut; }
$('callsButton').addEventListener('click', () => { const shut = sheet([...Object.values(CALLS).map((c, i) => [`say${i + 1}`, c.ml, c.en]), ...(now.m ? [['talk', now.m === 'hold' ? 'Hold to talk' : now.m === 'shut' ? 'Unmute' : 'Mute me', 'the computer’s microphone']] : [])]); if (now.f) writing(shut); });
function writing(shut) { const f = el('form'), i = el('input'), b = el('button', '', 'Send'); i.type = 'text'; i.maxLength = WORDS_MAX; i.placeholder = 'Write to your Realm'; i.enterKeyHint = 'send'; i.autocomplete = 'off'; i.setAttribute('aria-label', 'Your message'); b.type = 'submit'; f.append(i, b); f.addEventListener('submit', (e) => { e.preventDefault(); const t = tidy(i.value); i.blur(); shut(); if (t && link) link.send({ t: 'words', x: t }); }); $('sheet').prepend(f); }
$('moreButton').addEventListener('click', () => sheet([['pause', 'Rest'], ['river', 'River'], ['board', 'Realms'], ['journal', 'Journal'], ['help', 'How to fly'], ['mute', 'Sound on or off'], ...(tilting ? [['level', 'Hold it like this', 'makes this the middle position']] : [])]));

// ---- full screen. iPhones may allow it only from an icon on the home screen
$('fullButton').hidden = installed(); onFill(() => { $('fullButton').className = filled() ? 'on' : ''; });
$('fullButton').addEventListener('click', () => { if (canFill()) return fill(!filled()); const s = $('sheet'), x = el('button', 'shut', 'Close'), list = el('ol'); x.type = 'button'; x.addEventListener('click', () => { s.hidden = true; }); for (const t of ['Tap Share in your browser.', 'Choose “Add to Home Screen”, then Add.', 'Open Ponman Pad from your home screen.']) list.append(el('li', '', t)); s.replaceChildren(el('h2', '', 'Full screen'), el('p', '', 'This phone allows it only from the home screen.'), list, x); s.hidden = false; });

// ---- the thumb stick, which also works while tilting
{ const s = $('stick'), knob = s.firstElementChild, move = (e) => { if (thumb !== e.pointerId) return; const r = s.getBoundingClientRect(), R = r.width * 0.36; let a = (e.clientX - r.left - r.width / 2) / R, b = -(e.clientY - r.top - r.height / 2) / R; const l = Math.hypot(a, b); if (l > 1) { a /= l; b /= l; } const soft = (v) => { const q = Math.abs(v); return q < 0.12 ? 0 : Math.sign(v) * (q - 0.12) / 0.88; }; x = soft(a); y = soft(b); show(a, b); send(); }, off = (e) => { if (thumb !== e.pointerId) return; thumb = null; x = y = 0; show(0, 0); send(); };
  s.addEventListener('pointerdown', (e) => { e.preventDefault(); if (thumb !== null) return; thumb = e.pointerId || 0.5; s.setPointerCapture(e.pointerId); move(e); }); s.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) s.addEventListener(n, off);
  var show = (a, b) => { knob.style.transform = `translate(${a * 85}%, ${-b * 85}%)`; }; }
// ---- dragging looks around
{ const z = $('look'); let id = null, px = 0, py = 0; z.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; px = e.clientX; py = e.clientY; z.setPointerCapture(id); }); z.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; lookX += (e.clientX - px) * 1.5; lookY += (e.clientY - py) * 1.5; px = e.clientX; py = e.clientY; send(); }); for (const n of ['pointerup', 'pointercancel']) z.addEventListener(n, (e) => { if (e.pointerId === id) id = null; }); }

// ---- tilting. Works out which way is up on the screen, however the phone is held
function lean(e) {
  if (!tilting || e.beta === null || e.gamma === null) return; seen = true; const B = e.beta * rad, G = e.gamma * rad, a = (screen.orientation ? screen.orientation.angle : window.orientation || 0) * rad, ux = -Math.cos(B) * Math.sin(G), uy = Math.sin(B), uz = Math.cos(B) * Math.cos(G);
  const right = ux * Math.cos(a) - uy * Math.sin(a), up = ux * Math.sin(a) + uy * Math.cos(a), turn = Math.asin(clamp(-right, -1, 1)) / rad, pitch = Math.atan2(up, uz) / rad;
  if (level === null) level = clamp(pitch, 5, 80); else if (now.s === 'sit' || now.s === 'nest' || now.s === 'title') level += clamp(clamp(pitch, 5, 80) - level, -0.15, 0.15); // it learns how you hold it while the bird rests
  if (thumb !== null) return; const soft = (v, dead, full) => { const q = Math.abs(v); return q < dead ? 0 : Math.sign(v) * Math.min(1, (q - dead) / (full - dead)); }; const nx = soft(turn, 3, 30), ny = soft(pitch - level, 6, 28); if (Math.abs(nx - x) < 0.008 && Math.abs(ny - y) < 0.008) return; x = nx; y = ny; show(x, y); send();
}
let seen = false, listening = false;
function setTilt(on) { tilting = on; level = null; x = y = 0; show(0, 0); if (on && !listening) { listening = true; window.addEventListener('deviceorientation', lean); } send(); draw(); }
async function askTilt() { // an iPhone asks once, and only right after a touch
  const D = window.DeviceOrientationEvent; let ok = !!D && window.isSecureContext; if (ok && D.requestPermission) try { ok = (await D.requestPermission()) !== 'denied'; } catch { ok = false; } // "prompt" means that it has not decided: then the phone shows whether it tells
   
  setTilt(ok); if (ok) setTimeout(() => { if (tilting && !seen) { setTilt(false); say('This phone does not tell how it is held, so use the thumb stick.'); } }, 1500); else say('Tilting is not allowed, so use the thumb stick.');
}
let quiet = 0; function say(t) { clearTimeout(quiet); $('tell').textContent = t; quiet = setTimeout(() => { drawn = ''; draw(); }, 5000); }

// ---- starting
async function wake() { try { await navigator.wakeLock?.request('screen'); } catch { /* the screen may go dark */ } }
function start() { $('front').hidden = true; $('pad').hidden = false; fill(true); wake(); if (!link) link = new Link('phone', code, kept('ponman.phone', padKey), { hear, changed: draw }); draw(); }
$('go').addEventListener('click', () => { askTilt(); start(); }); $('noTilt').addEventListener('click', start);
const known = PAD_CODE.test(code); if (!known) { $('frontTell').textContent = 'Open Ponman on your computer, choose Phone, and scan the code it shows, or type it here.'; $('go').hidden = $('noTilt').hidden = $('fine').hidden = true; }
$('codeForm').hidden = known && !installed(); if (known && installed()) $('fine').textContent = 'Choose Phone on your computer first. Type its code only if it has changed.';
$('codeForm').addEventListener('submit', (e) => { e.preventDefault(); const c = $('codeIn').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!PAD_CODE.test(c)) { $('frontTell').textContent = 'That is not a full code. It has ten letters and numbers.'; return; } try { localStorage.setItem('ponman.typed', JSON.stringify({ from: asked, code: c })); location.reload(); } catch { location.hash = c; } });
document.addEventListener('visibilitychange', () => { if (document.hidden) { bits = 0; x = y = 0; thumb = null; sent = 0; send(); } else if (link) wake(); }); document.addEventListener('contextmenu', (e) => e.preventDefault()); window.addEventListener('hashchange', () => location.reload());
