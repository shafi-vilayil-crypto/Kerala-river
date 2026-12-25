// Loads the scanned textures and models in assets/ before the world is built.
// They are made from CC0 scans by tools/build_assets.py; see assets/CREDITS.md.
// A first visit gets the light files in assets/light/ (tools/build_light.py), so that nobody waits long; sharpen()
// then brings the full pictures one by one while people already fly.
import * as THREE from 'three';

export const T = {};  // textures by name
export const M = {};  // geometries by name
export const MAN = {}; // the fisherman's parts, sculpted by tools/build_man.mjs

const COLOUR = ['sprigs', 'frond', 'fern', 'shrub', 'anthurium', 'calathea', 'grass', 'litter', 'leafy', 'mud', 'sand', 'rock', 'pebbles', 'bark', 'palmbark', 'laterite', 'rocks', 'driftwood', 'roots'];
const NORMAL = ['rock_n', 'bark_n', 'sand_n', 'litter_n', 'laterite_n', 'rocks_n', 'driftwood_n', 'roots_n'];
const flips = new Set(['sprigs', 'frond']); // the rest come from glTF, whose v runs down the picture
const FULL = new Set(['fern', 'anthurium', 'calathea', 'grass']); // small as they are, no light version
const FIRST = ['sprigs', 'ripple', 'frond', 'leafy', 'sand', 'mud', 'bark', 'bark_n', 'litter']; // what people see most of
const again = async (get) => { for (let i = 0; ; i++) try { return await get(); } catch (e) { if (i > 3) throw e; await new Promise((r) => setTimeout(r, 250 * 2 ** i)); } }; // a dropped connection is not the end
const base = new URL('../assets/', import.meta.url).href;

// Undoes tools/build_light.py: unzip, put the bytes of each number together again, add up the steps. Exactly the old file.
export async function unpack(zipped) {
  const b = new Uint8Array(await new Response(new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const n = new DataView(b.buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), out = b.slice(4 + n);
  for (const [at, count, size, step] of h.runs) {
    const a = new (size === 1 ? Int8Array : size === 2 ? Int16Array : Int32Array)(count), src = 4 + n + at;
    for (let i = 0; i < count; i++) { let u = 0; for (let k = 0; k < size; k++) u |= b[src + k * count + i] << (8 * k); a[i] = (i < step ? 0 : a[i - step]) + ((u >>> 1) ^ -(u & 1)); }
    out.set(new Uint8Array(a.buffer), at);
  }
  if (out.length !== h.size) throw new Error('a packed file is not whole'); return out.buffer;
}

// The full pictures, one at a time and never in a hurry: whoever is flying should not feel it.
export async function sharpen(renderer, enough = () => false) { // enough: this device draws so few dots that only the pictures seen most are worth it
  if (navigator.connection?.saveData) return; const rest = (ms) => new Promise((r) => setTimeout(r, ms)), names = [...new Set([...FIRST, ...COLOUR, ...NORMAL])].filter((n) => !FULL.has(n));
  for (const name of names) {
    if (enough() && !FIRST.includes(name)) continue;
    try {
      const t = T[name], file = await again(async () => { const r = await fetch(base + name + (name === 'ripple' ? '.png' : '.webp')); if (!r.ok) throw new Error(`${r.status}`); return r.blob(); }), plain = new Image(); plain.src = URL.createObjectURL(file); let quick = null;
      if (flips.has(name) || name === 'shrub') await plain.decode(); // see-through ones: every browser agrees on these only as plain pictures
      else { await new Promise((ok, no) => { plain.onload = ok; plain.onerror = () => no(new Error('did not arrive')); }); quick = await createImageBitmap(file, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).catch(() => null); } // unpacked beside the game, not in the middle of a frame
      while (document.hidden) await rest(1000);
      t.dispose(); t.image = quick || plain; t.needsUpdate = true; renderer.initTexture(t);
      if (quick) { t.image = plain; quick.close(); } // held on to, in case the graphics card starts over and asks for everything again
    } catch (e) { console.warn('kept the light picture', name, e.message); }
    await rest(350);
  }
  sharpen.done = true;
}

export async function loadAssets(renderer, progress = () => {}) {
  const loader = new THREE.TextureLoader(), max = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  let done = 0; const all = COLOUR.length + NORMAL.length + 4, tick = (x) => { progress(++done / all); return x; };
  const grab = (f, kind) => again(async () => { const r = await fetch(base + f); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r[kind](); });
  const tex = async (name, srgb) => {
    const t = await again(() => loader.loadAsync(`${base}${FULL.has(name) ? '' : 'light/'}${name}.webp`)); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = max; t.flipY = flips.has(name); t.needsUpdate = true; T[name] = t; tick();
  };
  const models = async () => {
    const [man, buf] = await Promise.all([grab('models.json', 'json').then(tick), grab('light/models.pack', 'arrayBuffer').then(unpack).then(tick)]);
    for (const [name, e] of Object.entries(man)) {
      let o = e.at; const q = new Int16Array(buf.slice(o, o += e.v * 8)), n = new Int8Array(buf.slice(o, o += e.v * 4)), uv = new Uint16Array(buf.slice(o, o += e.v * 4)), idx = new Uint32Array(buf.slice(o, o + e.i * 4));
      const p = new Float32Array(e.v * 3), m = new Float32Array(e.v * 3), w = new Float32Array(e.v * 2), k = e.s / 32767;
      for (let i = 0; i < e.v; i++) { for (let c = 0; c < 3; c++) { p[i * 3 + c] = q[i * 4 + c] * k; m[i * 3 + c] = n[i * 4 + c] / 127; } w[i * 2] = uv[i * 2] / 65535; w[i * 2 + 1] = uv[i * 2 + 1] / 65535; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m, 3)); g.setAttribute('uv', new THREE.BufferAttribute(w, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.size = e.s; M[name] = g;
    }
  };
  const man = async () => { // points, normals, what each point is made of (six kinds, then light), triangles
    const b = await grab('light/man.pack', 'arrayBuffer').then(unpack), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), at = (n + 7) & ~3;
    for (const [k, e] of Object.entries(h.parts)) MAN[k] = { v: e.v, p: Float32Array.from(new Int16Array(b, at + e.p, e.v * 3), (x) => x * h.s / 32767), n: Float32Array.from(new Int8Array(b, at + e.n, e.v * 3), (x) => x / 127), w: new Uint8Array(b, at + e.w, e.v * 7), i: new Uint16Array(b, at + e.t, e.i) }; tick();
  };
  await Promise.all([man(), ...COLOUR.map((n) => tex(n, true)), ...NORMAL.map((n) => tex(n, false)), tex('ripple', false), models()]);
}
