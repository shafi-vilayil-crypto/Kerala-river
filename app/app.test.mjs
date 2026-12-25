import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { page, siteFrom } from './build.mjs';
import { levelFor, APP, startLevel, weak } from '../src/device.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('the app page asks nothing from another server', () => {
  const p = page(html, 'https://example.com/'); assert.ok(!/(src|href)="https?:[^"]*\.(js|css|webmanifest)/.test(p) && !p.includes('cdnjs'));
  const at = (s) => { const i = p.indexOf(s); assert.ok(i > 0, s); return i; };
  assert.ok(at('window.PONMAN_APP') < at('src/door.js') && at('src/door.js') < at('"app.js"') && at('"app.js"') < at('src/main.js'));
});
test('the build stops if index.html changes under it', () => assert.throws(() => page(html.replace('src/main.js', 'src/other.js'), '')));
test('the address of the live game', () => { assert.equal(siteFrom(''), ''); assert.equal(siteFrom('https://a.example'), 'https://a.example/'); assert.equal(siteFrom('https://a.example/?t=ABC'), 'https://a.example/'); assert.throws(() => siteFrom('http://a.example')); });
test('the iPhone project is the same app, and says why it wants the microphone', () => {
  const at = (f) => readFileSync(new URL(f, import.meta.url), 'utf8'), { appId } = JSON.parse(at('capacitor.config.json')), { dependencies: d } = JSON.parse(at('package.json'));
  const ids = [...at('ios/App/App.xcodeproj/project.pbxproj').matchAll(/PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);/g)].map((m) => m[1]); assert.ok(ids.length); for (const id of ids) assert.equal(id, appId);
  assert.match(at('ios/App/App/Info.plist'), /<key>NSMicrophoneUsageDescription<\/key>\s*<string>[^<]+/); assert.equal(d['@capacitor/ios'], d['@capacitor/core']);
});
test('the web always starts at high', () => { assert.equal(APP, false); assert.equal(startLevel(null), 'high'); assert.equal(weak(null), false); });
test('phones start where their chip suggests', () => {
  for (const [gpu, memory, level] of [['Adreno (TM) 750', 8, 'high'], ['ANGLE (Qualcomm, Adreno (TM) 650, OpenGL ES 3.2)', 8, 'medium'], ['Adreno (TM) 619', 6, 'low'], ['Adreno (TM) 506', 4, 'least'], ['Mali-G57 MC2', 4, 'low'], ['Mali-G52 MC2', 4, 'least'], ['Mali-G715', 8, 'fine'], ['Mali-G1-Ultra MC12', 8, 'high'], ['Immortalis-G720', 8, 'high'], ['Mali-T830', 2, 'least'], ['PowerVR Rogue GE8320', 4, 'least'], ['Apple GPU', undefined, 'high'], ['Something new', 8, 'medium'], ['Adreno (TM) 750', 2, 'least']]) assert.equal(levelFor(gpu, memory), level, gpu);
});
