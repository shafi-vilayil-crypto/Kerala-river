// What players wrote: npm run notes        (add --local for the notes of a server on your own computer)
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
const root = new URL('..', import.meta.url), env = { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' }, more = process.argv.slice(2), file = new URL('.env', root);
if (existsSync(file)) { const m = readFileSync(file, 'utf8').match(/^CLOUDFLARE_ACCOUNT_ID=["']?([a-f0-9]{32})/m); if (m) env.CLOUDFLARE_ACCOUNT_ID = m[1]; }
const [cmd, ...pre] = process.env.WRANGLER ? [process.env.WRANGLER] : ['npx', 'wrangler'], r = spawnSync(cmd, [...pre, 'd1', 'execute', 'ponman-notes', ...(more.includes('--local') ? more : ['--remote', ...more]), '--json', '--command', 'SELECT * FROM notes ORDER BY at DESC LIMIT 1000'], { cwd: root, env, encoding: 'utf8' });
let rows; try { rows = JSON.parse(r.stdout.slice(r.stdout.indexOf('[')))[0].results; } catch { const why = `${r.stdout}${r.stderr}`; console.log(/no such table/.test(why) ? 'No notes yet.' : `The notes could not be read. Are you logged in (npx wrangler login)?\n${why.slice(0, 400)}`); process.exit(/no such table/.test(why) ? 0 : 1); }
if (!rows.length) { console.log('No notes yet.'); process.exit(); }
console.log(`${rows.length} ${rows.length === 1 ? 'note' : 'notes'}, ${(rows.reduce((s, n) => s + n.stars, 0) / rows.length).toFixed(1)} stars on average\n`);
for (let i = 5; i; i--) { const n = rows.filter((q) => q.stars === i).length; console.log(`${'★'.repeat(i).padEnd(5, '☆')}  ${String(n).padStart(4)}  ${'█'.repeat(Math.round(30 * n / rows.length))}`); }
for (const [k, t] of [['loved', 'Loved'], ['better', 'Could be better']]) { const c = {}; for (const n of rows) for (const w of (n[k] || '').split(', ').filter(Boolean)) c[w] = (c[w] || 0) + 1; const l = Object.entries(c).sort((a, b) => b[1] - a[1]); if (l.length) console.log(`\n${t}: ${l.map(([w, n]) => `${w} ${n}`).join(' · ')}`); }
console.log(''); for (const n of rows) console.log(`${new Date(n.at).toISOString().slice(0, 16).replace('T', ' ')}  ${'★'.repeat(n.stars).padEnd(5, '☆')}  ${n.device}, ${n.minutes} min${n.better ? `  [${n.better}]` : ''}${n.text ? `\n    ${n.text}` : ''}`);
