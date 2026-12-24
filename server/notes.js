// Stars and notes from players: written here, and read only by the owner with `npm run notes`. No address of the game
// ever gives them out. The browser sends its own random number, so that somebody who changes their mind replaces their
// note; it has nothing to do with their Realm. The internet address is counted for the limit and never kept.
import { tidy } from '../src/rules.js';
import { LOVED, BETTER, NOTE_MAX } from '../src/notes.js';

const YEAR = 365 * 864e5, MOST = 20000; // so many notes are kept at most
const some = (list, of) => (Array.isArray(list) ? of.filter((k) => list.includes(k)).join(', ') : '');

// what is worth keeping of a message, or null if it is not one
export function read(m) {
  if (!m || typeof m !== 'object' || !/^[a-f0-9]{32}$/.test(m.id) || !Number.isInteger(m.stars) || m.stars < 1 || m.stars > 5) return null;
  return { id: m.id, stars: m.stars, loved: some(m.loved, LOVED), better: some(m.better, BETTER), text: tidy(m.text, NOTE_MAX), device: m.device === 'phone' ? 'phone' : 'computer', version: /^[a-f0-9]{12}$/.test(m.version) ? m.version : '', minutes: Number.isInteger(m.minutes) && m.minutes > 0 ? Math.min(m.minutes, 1e5) : 0 };
}

export async function take(req, db, allowed) { // gives back [answer, status]
  const long = Number(req.headers.get('content-length')); if (!(long > 0 && long < 6000)) return [{ error: 'size' }, 413];
  let n = null; try { n = read(JSON.parse(await req.text())); } catch { /* not a note */ } if (!n) return [{ error: 'note' }, 400];
  if (!(await allowed())) return [{ error: 'slow down' }, 429]; if (!db) return [{ error: 'closed' }, 503];
  try {
    const now = Date.now(); await db.prepare('CREATE TABLE IF NOT EXISTS notes (id TEXT PRIMARY KEY, at INTEGER, stars INTEGER, loved TEXT, better TEXT, text TEXT, device TEXT, version TEXT, minutes INTEGER)').run();
    const [, had] = await db.batch([db.prepare('DELETE FROM notes WHERE at < ?').bind(now - YEAR), db.prepare('SELECT COUNT(*) AS n FROM notes')]); if (had.results[0].n >= MOST) return [{ error: 'full' }, 503];
    await db.prepare('INSERT INTO notes VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT (id) DO UPDATE SET at=excluded.at, stars=excluded.stars, loved=excluded.loved, better=excluded.better, text=excluded.text, device=excluded.device, version=excluded.version, minutes=excluded.minutes').bind(n.id, now, n.stars, n.loved, n.better, n.text, n.device, n.version, n.minutes).run();
    return [{ ok: true }, 200];
  } catch (e) { console.error('note', e.message); return [{ error: 'store' }, 503]; }
}
