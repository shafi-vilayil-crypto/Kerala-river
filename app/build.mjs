// Collects what the phone app carries into app/www: the web game's own files, three.js, and app.js.
// Nothing in the game's folders is changed. The address of the live game comes from PONMAN_SITE, set in the
// shell or in the .env file next to package.json, because every copy of the game has its own.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const here = new URL('./', import.meta.url), root = new URL('../', here), www = new URL('www/', here);
const WEB_ONLY = new Set(['icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-48.png', 'CREDITS.md', 'share.jpg', 'man.bin', 'models.bin']);

export function siteFrom(value) { // '' plays alone
  if (!value) return ''; const u = new URL(value); if (u.protocol !== 'https:' && u.hostname !== 'localhost') throw new Error(`PONMAN_SITE must start with https://, not ${value}`); return `${u.origin}${u.pathname}`;
}
const once = (s, find, put) => { const n = s.split(find).length - 1; if (n !== 1) throw new Error(`index.html has changed: expected one ${find} but found ${n}. Fix app/build.mjs.`); return s.replace(find, () => put); };
export function page(html, site) {
  html = html.replace(/\s*<link rel="(manifest|icon|apple-touch-icon)"[^>]*>/g, '');
  html = html.replace(/\s*<link rel="modulepreload"[^>]*>/g, '').replace(/[ \t]*<meta (property="og:|name="twitter:)[^>]*>/g, ''); // for browsers and shared links
  const map = html.match(/<script type="importmap">[^]*?<\/script>/g) || []; if (map.length !== 1 || !wanted(map[0])) throw new Error('index.html has changed: cannot find where three.js comes from. Fix app/build.mjs.');
  html = once(html, map[0], `<script>window.PONMAN_APP = ${JSON.stringify({ site }).replace(/</g, '\\u003c')};</script>\n  <script type="importmap">{ "imports": { "three": "./three.module.min.js" } }</script>`);
  if (html.includes('cdnjs')) throw new Error('index.html still asks cdnjs for something. Fix app/build.mjs.');
  const main = '<script type="module" src="src/main.js" id="river"></script>'; return once(html, main, `<script type="module" src="app.js"></script>\n  ${main}`);
}
const wanted = (html) => html.match(/three\.js\/(\d+\.\d+\.\d+)\//)?.[1];

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const env = new URL('.env', root), saved = existsSync(env) ? readFileSync(env, 'utf8').match(/^(?:export\s+)?PONMAN_SITE=["']?([^"'\s]+)/m)?.[1] : '';
  const site = siteFrom(process.env.PONMAN_SITE ?? saved), html = readFileSync(new URL('index.html', root), 'utf8');
  const three = new URL('node_modules/three/', here), have = JSON.parse(readFileSync(new URL('package.json', three), 'utf8')).version;
  if (wanted(html) !== have) throw new Error(`The web game uses three.js ${wanted(html)} but the app has ${have}. Run: cd app && npm install --save-exact three@${wanted(html)}`);
  rmSync(www, { recursive: true, force: true }); mkdirSync(www);
  writeFileSync(new URL('index.html', www), page(html, site));
  for (const f of ['style.css', 'src']) cpSync(new URL(f, root), new URL(f, www), { recursive: true });
  mkdirSync(new URL('assets/', www)); for (const f of readdirSync(new URL('assets/', root))) if (!WEB_ONLY.has(f)) cpSync(new URL(`assets/${f}`, root), new URL(`assets/${f}`, www), { recursive: true });
  cpSync(new URL('app.js', here), new URL('app.js', www)); cpSync(new URL('build/three.module.min.js', three), new URL('three.module.min.js', www)); cpSync(new URL('LICENSE', three), new URL('three.LICENSE.txt', www));
  console.log(site ? `The app will play with the teams on ${site}` : 'No PONMAN_SITE is set, so this build plays alone, without teams. See docs/APP.md.');
}
