// Takes the six pictures shown while the river loads (assets/lobby/), from the game itself. Run `python3 serve.py 8765`
// beside it, then `node tools/lobby.mjs`, after changing LOBBY in src/main.js or the look of the river. Needs Playwright and cwebp.
import { chromium } from 'playwright'; import { execFileSync } from 'node:child_process'; import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const tmp = mkdtempSync(join(tmpdir(), 'lobby-')), b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
for (const [name, width, height] of [['wide', 1440, 810], ['tall', 720, 1280]]) {
  const p = await b.newPage({ viewport: { width, height } }); await p.goto('http://localhost:8765/'); await p.waitForFunction(() => document.body.classList.contains('alive'), null, { timeout: 60000 }); await p.addStyleTag({ content: '#hud, #lobby { display: none !important; }' });
  await p.waitForFunction(async () => (await import('/src/assets.js')).sharpen.done, null, { timeout: 60000 });
  for (let i = 0; i < 3; i++) { await p.evaluate((n) => { game.shot = () => n; game.lobby = null; game.wall = 0; game.fixedQuality = true; }, i); await p.waitForTimeout(2500); await p.evaluate(() => { game.wall = 0; }); await p.waitForTimeout(150); const f = join(tmp, `${name}-${i}`); await p.screenshot({ path: `${f}.png` }); execFileSync('cwebp', ['-quiet', '-q', '52', '-m', '6', `${f}.png`, '-o', new URL(`../assets/lobby/${name}-${i}.webp`, import.meta.url).pathname]); }
  await p.close();
}
await b.close();
