// How many people come, and how long they fly: sums per day and nothing about anybody. The browser itself remembers
// whether it was here before, so no number, name or internet address is needed or kept. Like points, counts can be faked.
import { store, message } from './store.js';
import { dayOf } from '../src/rules.js';

// what one message adds to the day
export function sums(m) {
  const on = {};
  if (m.k === 'open') { on.opens = 1; if (m.today === true) { on.visitors = 1; if (m.ever === true) on.newcomers = 1; if (m.phone === true) on.phones = 1; } }
  else if (m.k === 'fly') { on.flights = 1; if (m.today === true) on.players = 1; if (Number.isInteger(m.wait) && m.wait >= 0 && m.wait <= 600) { on.waits = 1; on.waited = m.wait; } }
  else if (m.k === 'min' && Number.isInteger(m.n) && m.n >= 1) on.minutes = Math.min(m.n, 240);
  return on;
}

export async function count(req, db, allowed) { // gives back [answer, status]
  const m = await message(req, 300), on = m && Object.entries(sums(m)); if (!on || !on.length) return [{ error: 'count' }, 400];
  if (!(await allowed())) return [{ error: 'slow down' }, 429]; if (!db) return [{ error: 'closed' }, 503];
  try {
    await store(db); const day = dayOf(Date.now()), adds = on.map(([what, n]) => db.prepare('INSERT INTO days VALUES (?,?,?) ON CONFLICT (day, what) DO UPDATE SET n = n + excluded.n').bind(day, what, n));
    if (m.k !== 'open') { await db.batch(adds); return [{ ok: true }, 200]; }
    const [r] = await db.batch([db.prepare("SELECT v FROM settings WHERE k = 'news'"), ...adds]); return [{ ok: true, news: r.results[0]?.v || '' }, 200];
  } catch (e) { console.error('count', e.message); return [{ error: 'store' }, 503]; }
}
