// The owner's page (/admin). It opens only with the password kept as the Worker's secret ADMIN_KEY; without one, or
// with a short one, everything here stays shut. The page sends the password with every question, in a header, so there
// is no cookie another page could make use of.
import { store, message } from './store.js';
import { dayOf, tidy } from '../src/rules.js';

export const KEY_LEAST = 16, NEWS_MAX = 140;
const print = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
export async function opens(req, key) { const said = (req.headers.get('authorization') || '').replace(/^Bearer /, ''); const ours = await print(key); let theirs = await print(''); try { theirs = await print(decodeURIComponent(said)); } catch { /* not a password */ } let d = 0; for (let i = 0; i < 32; i++) d |= ours[i] ^ theirs[i]; return d === 0; }

export async function admin(req, env, board, allowed) { // gives back [answer, status]
  const key = env.ADMIN_KEY || ''; if (key.length < KEY_LEAST) return [{ error: 'closed' }, 503];
  if (!(await allowed())) return [{ error: 'slow down' }, 429]; if (!(await opens(req, key))) return [{ error: 'password' }, 401];
  try {
    const db = await store(env.NOTES); if (req.method === 'GET') return [await office(db, board), 200];
    const m = await message(req, 2000), id = typeof m?.id === 'string' ? m.id : ''; if (!m) return [{ error: 'what' }, 400];
    if (m.do === 'delete' && /^[a-f0-9]{32}$/.test(id)) { await db.batch([db.prepare('DELETE FROM notes WHERE id = ?').bind(id), db.prepare('DELETE FROM done WHERE id = ?').bind(id)]); return [{ ok: true }, 200]; }
    if (m.do === 'done' && /^[a-f0-9]{32}$/.test(id)) { await (m.v ? db.prepare('INSERT INTO done VALUES (?,?) ON CONFLICT (id) DO UPDATE SET at = excluded.at').bind(id, Date.now()) : db.prepare('DELETE FROM done WHERE id = ?').bind(id)).run(); return [{ ok: true }, 200]; }
    if (m.do === 'hide' && /^[a-f0-9]{8}$/.test(id)) { await board.hide(id, !!m.v); return [{ ok: true }, 200]; }
    if (m.do === 'news' && typeof m.text === 'string') { const v = tidy(m.text, NEWS_MAX); await db.prepare("INSERT INTO settings VALUES ('news',?,?) ON CONFLICT (k) DO UPDATE SET v = excluded.v, at = excluded.at").bind(v, Date.now()).run(); return [{ ok: true, news: v }, 200]; }
    return [{ error: 'what' }, 400];
  } catch (e) { console.error('admin', e.message); return [{ error: 'store' }, 503]; }
}

async function office(db, board) {
  const now = Date.now(), [notes, stars, days, all, news] = await db.batch([
    // a note that was written again after it was dealt with is open again
    db.prepare('SELECT notes.*, CASE WHEN done.at >= notes.at THEN 1 ELSE 0 END AS done FROM notes LEFT JOIN done ON done.id = notes.id ORDER BY notes.at DESC LIMIT 500'),
    db.prepare('SELECT stars, COUNT(*) AS n FROM notes GROUP BY stars'), db.prepare('SELECT day, what, n FROM days WHERE day > ?').bind(dayOf(now - 30 * 864e5)),
    db.prepare('SELECT what, SUM(n) AS n FROM days GROUP BY what'), db.prepare("SELECT v FROM settings WHERE k = 'news'"),
  ]);
  const by = {}; for (const r of days.results) (by[r.day] = by[r.day] || {})[r.what] = r.n; const list = []; for (let i = 29; i >= 0; i--) { const day = dayOf(now - i * 864e5); list.push({ day, ...by[day] }); }
  return { now, notes: notes.results, stars: Object.fromEntries(stars.results.map((r) => [r.stars, r.n])), days: list, all: Object.fromEntries(all.results.map((r) => [r.what, r.n])), news: news.results[0]?.v || '', board: await board.office() };
}
