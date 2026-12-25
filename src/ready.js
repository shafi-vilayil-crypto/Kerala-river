// Getting under way without a freeze: the world grows in short turns, the graphics card learns its programs and
// pictures before take-off, and the first quality fits the device.
import * as THREE from 'three';
import { T } from './assets.js';
import { keep } from './net.js';

const line = new MessageChannel(), waiting = []; line.port1.onmessage = () => waiting.shift()?.(); // a timer would be held back while the page is hidden
export const breath = () => new Promise((r) => { waiting.push(r); line.port2.postMessage(0); });

// Runs a building plan (a generator) a little at a time, so that the page stays awake in between.
export async function pace(plan, told = () => {}, slice = 12) {
  let n = 0, t = performance.now(); for (;;) { const s = plan.next(); if (s.done) return s.value; told(++n); if (performance.now() - t > slice) { await breath(); t = performance.now(); } }
}

// One material on both single things and many copies makes three.js look up its program again at every change between
// them, many times a frame. Each kind gets a twin that shares everything with the first, colours and all.
export function twins(scene) {
  const by = new Map();
  scene.traverse((o) => {
    if (o.isLight) o.layers.enableAll(); // a lamp that one pass cannot see makes every material start over in the next
    if (!o.isMesh || Array.isArray(o.material)) return; const m = o.material, kind = `${!!o.isInstancedMesh}${!!o.instanceColor}${!!o.geometry.morphAttributes.position}`; let k = by.get(m); if (!k) by.set(m, k = new Map());
    if (!k.has(kind)) k.set(kind, k.size ? Object.create(m) : m); o.material = k.get(kind);
  });
}

// Everything the first flight will need, prepared while the page still says "Loading".
export async function warm(game) {
  const { renderer: r, pipeline: P, scene, camera } = game; r.setRenderTarget(P.sceneRT); const soon = r.compileAsync(scene, camera).catch(() => {}); r.setRenderTarget(null); await breath();
  for (const t of Object.values(T)) { r.initTexture(t); await breath(); }
  await Promise.race([soon, new Promise((ok) => setTimeout(ok, 6000))]);
  for (const p of [...r.info.programs]) { p.getUniforms(); p.getAttributes(); await breath(); } // asked now, not at the first glimpse of each thing
}

// What the shadows are drawn with is chosen inside three.js (getDepthMaterial). Here each caster wears the same for a moment.
function shades(scene, compile) {
  const S = [THREE.BackSide, THREE.FrontSide, THREE.DoubleSide], worn = []; scene.traverse((o) => {
    if (!o.isMesh || !o.castShadow || Array.isArray(o.material)) return; const m = o.material, d = o.customDepthMaterial || new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    d.side = m.shadowSide ?? S[m.side]; d.alphaMap = m.alphaMap || null; d.alphaTest = m.alphaTest; d.map = m.map || null; worn.push([o, m]); o.material = d;
  });
  try { compile({ traverse: (f) => worn.forEach(([o]) => f(o)), traverseVisible() {} }); } finally { for (const [o, m] of worn) o.material = m; }
}
// The lamp in the nest throws a shadow, and with one more shadow every material needs another program. They are made
// behind the front page, or the first look into the nest would stand still for a second or more.
export async function warmNest(game) {
  const { renderer: r, pipeline: P, scene, camera, world } = game, had = new Set(r.info.programs), lamp = world.shaft, was = lamp.castShadow, to = r.getRenderTarget();
  lamp.castShadow = true; r.setRenderTarget(P.sceneRT); try { r.compile(scene, camera); shades(scene, (list) => r.compile(list, camera, scene)); } finally { r.setRenderTarget(to); lamp.castShadow = was; }
  const list = r.info.programs.filter((p) => !had.has(p)); for (let i = 0; i < 200 && list.some((p) => !p.isReady()); i++) await new Promise((ok) => setTimeout(ok, 50)); for (const p of list) { p.getUniforms(); p.getAttributes(); await breath(); }
}

// ---------------------------------------------------------------- what this device can carry
const WEAK = /Adreno \(TM\) ([2-5]\d\d|6[01]\d)|Mali-(T|4|G3|G5[0-7])|PowerVR|VideoCore|Intel.*HD Graphics|SwiftShader|llvmpipe|Vivante/i;
export const touch = () => matchMedia('(pointer: coarse)').matches;
export function device(renderer) {
  let chip = ''; try { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); chip = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch { /* then the rest must do */ }
  const weak = WEAK.test(chip) || (navigator.deviceMemory || 8) <= 3 || (navigator.hardwareConcurrency || 8) <= 4 && touch() && !/Apple/.test(chip); return { chip, weak, touch: touch() };
}
const DAYS = 864e5;
export function firstQuality(d, levels) {
  const was = keep.read('picture4', null), guess = d.weak ? d.touch ? 'light' : 'medium' : d.touch ? 'fine' : 'high'; if (!was || !levels.includes(was.q) || !(was.at > 0)) return guess;
  const i = levels.indexOf(was.q); return Date.now() - was.at < 3 * DAYS ? was.q : levels[Math.max(levels.indexOf(guess), i - 1)]; // a phone can have a bad day: after a while it may try one step more
}
export const keepQuality = (q) => keep.write('picture4', { q, at: Date.now() });
