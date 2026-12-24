// Counts visits for the owner's page (server/count.js): sums per day, nothing about anybody. This browser remembers by
// itself whether it was already counted today. The answer brings the owner's message for the front door, if there is one.
import { dayOf } from './rules.js';
import { keep } from './net.js';

const began = performance.now(), once = (k) => { const d = dayOf(Date.now()); if (keep.read(k, '') === d) return false; keep.write(k, d); return true; };
const real = !!document.querySelector('meta[name="version"]')?.content; // the local preview has no server to count
const say = async (m) => { if (!real) return null; try { const r = await fetch('/api/count', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(m) }); return r.ok ? await r.json() : null; } catch { return null; } };
let hid = document.hidden, sent = null; document.addEventListener('visibilitychange', () => { if (document.hidden) { hid = true; minutes(); } }); addEventListener('pagehide', () => minutes());

export async function opened() {
  const ever = !keep.read('dayOpen', '') && !keep.read('flown', 0) && !keep.read('seconds', 0), a = await say({ k: 'open', today: once('dayOpen'), ever, phone: matchMedia('(pointer: coarse)').matches });
  const text = typeof a?.news === 'string' ? a.news : '', p = document.getElementById('news'); if (p) { p.textContent = text; p.hidden = !text; }
}
let ready = null;
export function loaded() { ready = hid ? null : Math.round((performance.now() - began) / 1000); } // a hidden page loads at its own pace
export function flying() { sent = +keep.read('seconds', 0) || 0; const m = { k: 'fly', today: once('dayFly') }; if (ready !== null) m.wait = ready; say(m); }
function minutes() {
  if (!real || sent === null) return; const now = +keep.read('seconds', 0) || 0, n = Math.min(240, Math.floor((now - sent) / 60)); if (n < 1) return;
  try { if (navigator.sendBeacon('/api/count', JSON.stringify({ k: 'min', n }))) sent += n * 60; } catch { /* not counted */ }
}
