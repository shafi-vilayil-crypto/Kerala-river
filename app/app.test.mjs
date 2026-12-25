import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { page, siteFrom } from './build.mjs';
import { APP } from '../src/device.js';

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
test('outside the app nothing changes', () => assert.equal(APP, false));
