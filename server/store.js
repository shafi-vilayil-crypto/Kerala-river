// The small database (D1): notes from players, how many people came each day, and the owner's settings.
const TABLES = [
  'CREATE TABLE IF NOT EXISTS notes (id TEXT PRIMARY KEY, at INTEGER, stars INTEGER, loved TEXT, better TEXT, text TEXT, device TEXT, version TEXT, minutes INTEGER)',
  'CREATE TABLE IF NOT EXISTS done (id TEXT PRIMARY KEY, at INTEGER)', // notes the owner has dealt with
  'CREATE TABLE IF NOT EXISTS days (day TEXT, what TEXT, n INTEGER, PRIMARY KEY (day, what))',
  'CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT, at INTEGER)',
];
const ready = new WeakSet();
export async function store(db) { if (!ready.has(db)) { await db.batch(TABLES.map((s) => db.prepare(s))); ready.add(db); } return db; }

// A JSON message of a sensible size, or null.
export async function message(req, most) {
  const long = Number(req.headers.get('content-length')); if (!(long > 0 && long < most)) return null;
  try { const m = JSON.parse(await req.text()); return m && typeof m === 'object' && !Array.isArray(m) ? m : null; } catch { return null; }
}
