// Trees far away are pictures of trees: every kind is photographed once, at the start, into one sheet, and
// from then on a distant one is a single card that always turns to face you. A whole forest costs next to nothing.
import * as THREE from 'three';
import { surface } from './materials.js';

// kinds: { name: [{ geo, map, color, shift }] } → { name: { geo, mat } }
export function photograph(renderer, kinds) {
  const names = Object.keys(kinds), cols = 4, rows = Math.ceil(names.length / cols), size = 512, scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -60, 60);
  const rt = new THREE.WebGLRenderTarget(cols * size, rows * size, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const was = { t: renderer.getRenderTarget(), auto: renderer.autoClear, c: renderer.getClearColor(new THREE.Color()), a: renderer.getClearAlpha(), sh: renderer.shadowMap.autoUpdate }; renderer.shadowMap.autoUpdate = false; renderer.autoClear = false;
  renderer.setRenderTarget(rt); renderer.setClearColor(0x141c08, 0); renderer.clear(); const out = {};
  names.forEach((name, i) => {
    const box = new THREE.Box3(), made = kinds[name].map((p) => { const m = new THREE.Mesh(p.geo, new THREE.MeshBasicMaterial({ map: p.map || null, color: p.color || 0xffffff, vertexColors: !!p.geo.attributes.color, alphaTest: p.map && p.cut !== false ? 0.3 : 0, side: THREE.DoubleSide })); if (p.shift) m.position.copy(p.shift); m.updateMatrixWorld(); scene.add(m); box.expandByObject(m); return m; });
    const half = Math.max(Math.abs(box.min.x), Math.abs(box.max.x)) * 1.02, lo = Math.max(box.min.y, -0.4), hi = box.max.y * 1.01, x = i % cols, y = Math.floor(i / cols), pad = 6; Object.assign(cam, { left: -half, right: half, bottom: lo, top: hi }); cam.updateProjectionMatrix();
    rt.viewport.set(x * size + pad, y * size + pad, size - 2 * pad, size - 2 * pad); rt.scissor.copy(rt.viewport); rt.scissorTest = true; renderer.setRenderTarget(rt); renderer.render(scene, cam); for (const m of made) { scene.remove(m); m.material.dispose(); }
    const u0 = (x * size + pad) / (cols * size), u1 = ((x + 1) * size - pad) / (cols * size), v0 = (y * size + pad) / (rows * size), v1 = ((y + 1) * size - pad) / (rows * size), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-half, lo, 0, half, lo, 0, half, hi, 0, -half, hi, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([-0.7, 0.15, 0.6, 0.7, 0.15, 0.6, 0.6, 0.9, 0.4, -0.6, 0.9, 0.4], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v0, u1, v0, u1, v1, u0, v1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); out[name] = { geo: g };
  });
  rt.viewport.set(0, 0, cols * size, rows * size); rt.scissorTest = false; renderer.setRenderTarget(was.t); renderer.setClearColor(was.c, was.a); renderer.autoClear = was.auto; renderer.shadowMap.autoUpdate = was.sh; rt.texture.anisotropy = 4;
  const mat = surface({ mode: 'leaf', map: rt.texture, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.8, detail: 0.1, scale: 0.5, envMapIntensity: 0.5, card: true }), trees = surface({ mode: 'leaf', map: rt.texture, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.8, detail: 0.1, scale: 0.5, envMapIntensity: 0.5, card: true, blooms: true }); for (const n of names) out[n].mat = /^\d/.test(n) ? trees : mat; return out;
}
