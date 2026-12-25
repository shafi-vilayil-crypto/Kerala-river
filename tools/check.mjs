// Checks what a contributor can get wrong without noticing: npm run check
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { PLACES, UPPER_PLACES, UPPER, ALL, BUILDINGS, NAMED } from '../src/places.js';

const root = new URL('..', import.meta.url), wrong = [], say = (m) => wrong.push(m), who = (p) => (p.name ? `"${p.name}"` : `the ${p.build} at z ${p.z}`);

// places
for (const p of ALL) {
  const up = UPPER_PLACES.includes(p);
  if (!Number.isFinite(p.z) || (up ? p.z < UPPER.from + 20 || p.z > UPPER.to - 20 : Math.abs(p.z) > 690)) { say(`${who(p)}: z must be a number from ${up ? `${UPPER.from + 20} to ${UPPER.to - 20}` : '-690 to 690'}`); continue; }
  if (!p.name && !p.build) say(`the place at z ${p.z} has neither a name nor a building`);
  if (p.name && [...p.name].length > 32) say(`${who(p)}: the name is longer than 32 letters`);
  if (p.local && !/[\u0D00-\u0D7F]/.test(p.local)) say(`${who(p)}: "local" should be in Malayalam script`);
  if (p.build === undefined) continue;
  if (!Object.hasOwn(BUILDINGS, p.build)) { say(`${who(p)}: nothing called "${p.build}" can be built. Choose from ${Object.keys(BUILDINGS).join(', ')}`); continue; }
  const b = BUILDINGS[p.build];
  if (!b.crosses && p.side !== 1 && p.side !== -1) say(`${who(p)}: side must be 1 or -1`);
  if (b.crosses && p.side) say(`${who(p)}: a bridge crosses the river, so leave side out`);
  if (Math.abs(p.z) < 45 + b.half) say(`${who(p)}: too close to the nest, keep at least ${45 + b.half} m away`);
}
const built = ALL.filter((p) => Object.hasOwn(BUILDINGS, p.build ?? ''));
built.forEach((a, i) => built.slice(i + 1).forEach((b) => { const A = BUILDINGS[a.build], B = BUILDINGS[b.build], room = A.half + B.half; if ((!a.side || !b.side || a.side === b.side) && Math.abs(a.z - b.z) < room) say(`${who(a)} and ${who(b)} stand in each other's way: they need ${room} m between them`); }));
for (const [k, b] of Object.entries(BUILDINGS)) if (b.one && built.filter((p) => p.build === k).length > 1) say(`only one ${k} fits on the river`);
NAMED.forEach((a, i) => NAMED.slice(i + 1).forEach((b) => { if (a.name === b.name) say(`${who(a)} is in the list twice`); else if (Math.abs(a.z - b.z) < 30) say(`${who(a)} and ${who(b)} are less than 30 m apart, so the bird would never be told about one of them`); }));

// code and files
for (const d of ['src', 'server']) for (const f of readdirSync(new URL(d, root))) if (f.endsWith('.js')) try { execFileSync(process.execPath, ['--check', new URL(`${d}/${f}`, root).pathname], { stdio: 'pipe' }); } catch (e) { say(`${d}/${f} does not run: ${String(e.stderr).split('\n').find((l) => l.includes('Error')) || 'syntax error'}`); }
const models = JSON.parse(readFileSync(new URL('assets/models.json', root), 'utf8')); if (!models) say('assets/models.json is empty');
let size = 0; for (const f of readdirSync(new URL('assets', root))) { const n = statSync(new URL(`assets/${f}`, root)).size; size += n; if (n > 3e6) say(`assets/${f} is ${(n / 1e6).toFixed(1)} MB; keep one file under 3 MB, people play this on phones`); }
if (size > 16e6) say(`assets/ is ${(size / 1e6).toFixed(1)} MB in all; keep it under 16 MB`);

if (wrong.length) { console.log(`${wrong.length} thing${wrong.length > 1 ? 's' : ''} to fix:`); for (const w of wrong) console.log(`  - ${w}`); process.exit(1); }
console.log(`All good: ${NAMED.length} named places, ${built.length} buildings, ${(size / 1e6).toFixed(1)} MB of assets.`);
