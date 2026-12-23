// Loads the scanned textures and models in assets/ before the world is built.
// They are made from CC0 scans by tools/build_assets.py; see assets/CREDITS.md.
import * as THREE from 'three';
import { weak } from './device.js';

export const T = {};  // textures by name
export const M = {};  // geometries by name
export const MAN = {}; // the fisherman's parts, sculpted by tools/build_man.mjs

const COLOUR = ['sprigs', 'frond', 'fern', 'shrub', 'anthurium', 'calathea', 'grass', 'litter', 'leafy', 'mud', 'sand', 'rock', 'pebbles', 'bark', 'palmbark', 'laterite', 'rocks', 'driftwood', 'roots'];
const NORMAL = ['rock_n', 'bark_n', 'sand_n', 'litter_n', 'laterite_n', 'rocks_n', 'driftwood_n', 'roots_n'];
const flips = new Set(['sprigs', 'frond']); // the rest come from glTF, whose v runs down the picture
const cut = new Set(['sprigs', 'frond', 'fern', 'shrub', 'anthurium', 'calathea', 'grass', 'ripple']); // cut-out leaves would get dark edges from a canvas
const halve = (img) => { const c = document.createElement('canvas'); c.width = img.width / 2; c.height = img.height / 2; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); return c; };

export async function loadAssets(renderer, progress = () => {}) {
  const loader = new THREE.TextureLoader(), base = new URL('../assets/', import.meta.url).href, max = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const small = weak(renderer); let done = 0; const all = COLOUR.length + NORMAL.length + 4, tick = (x) => { progress(++done / all); return x; };
  const again = async (get) => { for (let i = 0; ; i++) try { return await get(); } catch (e) { if (i > 3) throw e; await new Promise((r) => setTimeout(r, 250 * 2 ** i)); } }; // a dropped connection is not the end
  const grab = (f, kind) => again(async () => { const r = await fetch(base + f); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r[kind](); });
  const tex = async (name, file, srgb) => {
    const t = await again(() => loader.loadAsync(base + file)); if (small && !cut.has(name)) t.image = halve(t.image); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = max; t.flipY = flips.has(name); t.needsUpdate = true; T[name] = t; tick();
  };
  const models = async () => {
    const [man, buf] = await Promise.all([grab('models.json', 'json').then(tick), grab('models.bin', 'arrayBuffer').then(tick)]);
    for (const [name, e] of Object.entries(man)) {
      let o = e.at; const q = new Int16Array(buf.slice(o, o += e.v * 8)), n = new Int8Array(buf.slice(o, o += e.v * 4)), uv = new Uint16Array(buf.slice(o, o += e.v * 4)), idx = new Uint32Array(buf.slice(o, o + e.i * 4));
      const p = new Float32Array(e.v * 3), m = new Float32Array(e.v * 3), w = new Float32Array(e.v * 2), k = e.s / 32767;
      for (let i = 0; i < e.v; i++) { for (let c = 0; c < 3; c++) { p[i * 3 + c] = q[i * 4 + c] * k; m[i * 3 + c] = n[i * 4 + c] / 127; } w[i * 2] = uv[i * 2] / 65535; w[i * 2 + 1] = uv[i * 2 + 1] / 65535; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m, 3)); g.setAttribute('uv', new THREE.BufferAttribute(w, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.size = e.s; M[name] = g;
    }
  };
  const man = async () => { // points, normals, what each point is made of (six kinds, then light), triangles
    const b = await grab('man.bin', 'arrayBuffer'), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), at = (n + 7) & ~3;
    for (const [k, e] of Object.entries(h.parts)) MAN[k] = { v: e.v, p: Float32Array.from(new Int16Array(b, at + e.p, e.v * 3), (x) => x * h.s / 32767), n: Float32Array.from(new Int8Array(b, at + e.n, e.v * 3), (x) => x / 127), w: new Uint8Array(b, at + e.w, e.v * 7), i: new Uint16Array(b, at + e.t, e.i) }; tick();
  };
  await Promise.all([man(), ...COLOUR.map((n) => tex(n, n + '.webp', true)), ...NORMAL.map((n) => tex(n, n + '.webp', false)), tex('ripple', 'ripple.png', false), models()]);
}
