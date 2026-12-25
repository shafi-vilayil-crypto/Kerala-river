// Testing helpers for the browser console: `await (await import('/tools/lab.js')).lab()`. Never loaded by the game.
export async function lab() {
  for (let i = 0; i < 160 && !(window.game && game.begin); i++) await new Promise((r) => setTimeout(r, 250)); await new Promise((r) => setTimeout(r, 700)); if (!window.newcomer) localStorage.setItem('ponman.flown', '1'); // the first flight has a test of its own
  const G = window.G = game; G.begin('Tester', 'Test nest'); await new Promise((r) => setTimeout(r, 900)); G.loop = () => {}; G.fixedQuality = true; G.pipeline.setQuality('high'); window.toasts = []; const say = G.toast.bind(G); G.toast = (t, c) => { toasts.push(t); say(t, c); };
  window.V3 = G.bird.pos.constructor; window.R = await import('/src/river.js'); const B = G.bird;
  window.tick = (n, f) => { for (let i = 0; i < n; i++) { G.wall += 1 / 60; G.update(1 / 60); if (f && f(i)) break; G.input.endFrame(); } };
  window.put = (x, y, z, yaw = 0) => { Object.assign(B, { landing: null, perched: null, netted: null, inWater: false, blackout: 0, breath: 5.5, swallow: null, tucked: false, floating: false, yaw }); B.pos.set(x, y, z); B.vel.set(0, 0, 0); };
  window.cam = (p, t) => { const c = G.camera; c.position.copy(p); c.lookAt(t); c.updateMatrixWorld(); };
  window.ui = (v) => { for (const id of ['panel', 'side', 'calls', 'hint', 'points', 'banner', 'toasts', 'marks']) { const e = document.getElementById(id); if (e) e.style.display = v ? '' : 'none'; } }; document.getElementById('overlay').style.display = 'none'; ui(false);
  window.look = (p, t, dayT, n = 24) => { if (dayT !== undefined) G.dayT = dayT; put(p.x, p.y, p.z); B.perched = { kind: 'ground' }; tick(4); B.group.visible = false; cam(p, t); G.hyacinth.at.set(1e9, 0, 0); G.hyacinth.update(0.016, G.camera, 'high'); for (const f of G.world.fields) f.at.set(1e9, 0, 0); G.world.update(0, G.dayT, G.camera, p, 1, 0); for (let i = 0; i < n; i++) { cam(p, t); G.draw(1 / 60); } };
  const gl = G.renderer.getContext(), px = new Uint8Array(4);
  window.bench = (n = 24) => { const t = []; for (let i = 0; i < n; i++) { const a = performance.now(); G.wall += 1 / 60; G.update(1 / 60); G.input.endFrame(); const b = performance.now(); G.draw(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push([b - a, performance.now() - b]); } const m = (k) => { const s = t.map((q) => q[k]).sort((a, b) => a - b); return +s[s.length >> 1].toFixed(1); }; return [m(0), m(1), +(G.renderer.info.render.triangles / 1e6).toFixed(2)]; };
  // flicker: how much each pixel jumps back and forth between frames (second difference), mean of 255, with the camera gliding
  window.flicker = (from, to, target, n = 24) => { const w = 480, h = 300, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, f = []; for (let i = 0; i < n + 12; i++) { G.wall += 1 / 60; G.update(1 / 60); B.group.visible = false; cam(from.clone().lerp(to, i / (n + 12)), target); G.draw(1 / 60); if (i < 12) continue; const a = new Uint8Array(w * h * 4); gl.readPixels((W - w) >> 1, (H - h) >> 1, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); f.push(a); } let s = 0, big = 0, c = 0; for (let i = 2; i < f.length; i++) for (let k = 0; k < w * h * 4; k += 4) { const d = Math.abs(f[i][k + 1] - 2 * f[i - 1][k + 1] + f[i - 2][k + 1]) / 2; s += d; if (d > 20) big++; c++; } B.group.visible = true; return [+(s / c).toFixed(2), +(big / c * 100).toFixed(2) + '%']; };
  return 'ready';
}
// the sitting bird from one side: a is the angle round it (0 = from the front), d the distance
export function portrait(a, d = 1.25, lift = 0.05, dayT = 0.16) {
  const G = window.G, B = G.bird; G.sit(); G.dayT = dayT; B.satFor = 9; tick(70); B.group.visible = true; const c = B.group.position.clone(); c.y -= 0.03; const y = B.yaw + a, p = c.clone().add(new V3(Math.sin(y) * d, lift, Math.cos(y) * d)); G.camera.fov = 32; G.camera.updateProjectionMatrix();
  for (let i = 0; i < 26; i++) { cam(p, c); G.draw(1 / 60); }
}
