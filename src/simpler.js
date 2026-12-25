// A simpler copy of a scanned model for when it stands far off: points close together become one. The outline and the
// picture on it stay; only what is smaller than a dot on the screen goes. `parts` is how finely the longest side is cut.
import * as THREE from 'three';

const made = new Map();
export function simpler(geo, parts) {
  const id = `${geo.uuid} ${parts}`; if (made.has(id)) return made.get(id);
  const p = geo.attributes.position, n = geo.attributes.normal, t = geo.attributes.uv, ix = geo.index, box = new THREE.Box3().setFromBufferAttribute(p), s = box.getSize(new THREE.Vector3()), cell = Math.max(s.x, s.y, s.z) / parts;
  const spots = new Map(), points = new Map(), of = new Uint32Array(p.count), pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = `${Math.round((x - box.min.x) / cell)},${Math.round((y - box.min.y) / cell)},${Math.round((z - box.min.z) / cell)}`; let a = spots.get(k); if (!a) spots.set(k, a = { x: 0, y: 0, z: 0, n: 0 }); a.x += x; a.y += y; a.z += z; a.n++;
    const u = t.getX(i), v = t.getY(i), q = `${k},${Math.floor(u * 7)},${Math.floor(v * 7)}`; let b = points.get(q); if (!b) points.set(q, b = { a, i: points.size, x: 0, y: 0, z: 0, u: 0, v: 0, n: 0 }); b.x += n.getX(i); b.y += n.getY(i); b.z += n.getZ(i); b.u += u; b.v += v; b.n++; of[i] = b.i; // the same place may show two far parts of the picture: those stay two points, standing together
  }
  const list = [...points.values()]; for (const b of list) { const l = Math.hypot(b.x, b.y, b.z) || 1; pos.push(b.a.x / b.a.n, b.a.y / b.a.n, b.a.z / b.a.n); nor.push(b.x / l, b.y / l, b.z / l); uv.push(b.u / b.n, b.v / b.n); }
  const seen = new Set(); for (let i = 0; i < ix.count; i += 3) { const a = of[ix.getX(i)], b = of[ix.getX(i + 1)], c = of[ix.getX(i + 2)], A = list[a].a, B = list[b].a, C = list[c].a; if (A === B || B === C || C === A) continue; const m = Math.min(a, b, c), k = m === a ? `${a},${b},${c}` : m === b ? `${b},${c},${a}` : `${c},${a},${b}`; if (!seen.has(k)) { seen.add(k); idx.push(a, b, c); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.size = geo.size; made.set(id, g); return g;
}
