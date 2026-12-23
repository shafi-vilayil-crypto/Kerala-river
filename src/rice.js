// What grows in the paddy: rice at three ages, planted in rows with open water between them, the water itself,
// and a hut and some stakes on the bunds. Where the plots are is in paddy.js.
import * as THREE from 'three';
import { TAU, clamp, lerp, smoothstep, mulberry32 } from './util.js';
import { channelCenter, channelHalf } from './river.js';
import { U, NOISE, HAZE, surface } from './materials.js';
import { terrainH, merge } from './world.js';
import { Field } from './flora.js';
import { Yard } from './factory.js';
import { rail } from './perches.js';
import { dug } from './dug.js';
import { PADDY, WET, PLOTS, within, lineZ, lineD, waver } from './paddy.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h);
const X = (d, z) => channelCenter(z) + channelHalf(z) + d;
const HIGH = [0.34, 0.70, 0.86], PAIR = 0.25; // height at each age; every plant drawn is two hills of rice, this far apart

// Leaves are arching, tapering blades; ears are stems that bow under their grains. One buffer for each.
class Strands {
  constructor() { this.p = []; this.n = []; this.c = []; }
  tri(a, b, c, n, ca, cb, cc) { for (const q of [a, b, c]) this.p.push(q.x, q.y, q.z); for (let i = 0; i < 3; i++) this.n.push(n.x, n.y, n.z); for (const q of [ca, cb, cc]) this.c.push(q.r, q.g, q.b); }
  // from: foot; a: the way it leans; out: how far the tip travels; h: height of the bow; w: width; seg: pieces
  blade(from, a, out, h, droop, w, seg, base, mid, tip) {
    const dx = Math.sin(a), dz = Math.cos(a), at = (t) => V(from.x + dx * out * t * t, from.y + h * (t * (1.55 - 0.55 * t)) - droop * t * t * t, from.z + dz * out * t * t), wide = (t) => w * (t < 0.3 ? 0.55 + t * 1.5 : 1) * (1 - Math.pow(t, 2.4)), tone = (t) => (t < 0.35 ? base.clone().lerp(mid, t / 0.35) : mid.clone().lerp(tip, (t - 0.35) / 0.65)), n = V(dx * 0.35, 0.9, dz * 0.35).normalize();
    const tw = a + 1.2, sx = Math.cos(tw), sz = -Math.sin(tw); for (let i = 0; i < seg; i++) { const t0 = i / seg, t1 = (i + 1) / seg, p0 = at(t0), p1 = at(t1), w0 = wide(t0) / 2, w1 = wide(t1) / 2, c0 = tone(t0), c1 = tone(t1), l = (p, k) => V(p.x + sx * k, p.y, p.z + sz * k); this.tri(l(p0, -w0), l(p0, w0), i === seg - 1 ? p1 : l(p1, w1), n, c0, c0, c1); if (i < seg - 1) this.tri(l(p0, -w0), l(p1, w1), l(p1, -w1), n, c0, c1, c1); }
  }
  ear(from, a, h, detail, rng) {
    const dx = Math.sin(a), dz = Math.cos(a), at = (t) => { const u = t * t; return V(from.x + dx * (0.05 + 0.26 * u), from.y + h * (1 + 0.16 * Math.sin(Math.min(t * 2.2, Math.PI)) - 0.42 * u * t), from.z + dz * (0.05 + 0.26 * u)); }, gold = [C(0xd9bc4e), C(0xc4b04a), C(0xe0c765), C(0xa9ab48)], green = C(0x8a9a34), n = V(dx * 0.5, 0.75, dz * 0.5).normalize();
    if (detail === 0) { // every grain, set along the bowed stem
      for (let i = 0; i < 6; i++) { const p = at(i / 6), q = at((i + 1) / 6), s = V(dz, 0, -dx).multiplyScalar(0.0016); this.tri(p.clone().sub(s), p.clone().add(s), q, n, green, green, green); }
      for (let i = 0; i < 84; i++) { const t = 0.16 + 0.84 * i / 84, p = at(t), q = at(Math.min(1, t + 0.05)), f = q.sub(p).normalize(), side = V(rng() - 0.5, rng() * 0.3 - 0.35, rng() - 0.5).normalize(), k = f.clone().multiplyScalar(0.75).addScaledVector(side, 0.55).normalize(), L = 0.0135, r = 0.0032, o = p.addScaledVector(side, 0.002 + rng() * 0.013 * (1.1 - t * 0.5)), e = o.clone().addScaledVector(k, L), u = V(-k.z, 0, k.x).normalize(), v = V().crossVectors(k, u), m = o.clone().addScaledVector(k, L * 0.45), ring = [0, 1, 2].map((j) => m.clone().addScaledVector(u, Math.cos(j * 2.094) * r).addScaledVector(v, Math.sin(j * 2.094) * r)), c = gold[Math.floor(rng() * 4)], lo = c.clone().multiplyScalar(0.72); for (let j = 0; j < 3; j++) { const A = ring[j], B = ring[(j + 1) % 3], nn = A.clone().add(B).multiplyScalar(0.5).sub(m).normalize(); this.tri(o, B, A, nn, lo, c, c); this.tri(A, B, e, nn, c, c, c); } }
    } else { const seg = detail === 1 ? 10 : 3, w = detail === 1 ? 0.024 : 0.045; for (let i = 0; i < seg; i++) { const t0 = 0.2 + 0.8 * i / seg, t1 = 0.2 + 0.8 * (i + 1) / seg, p = at(t0), q = at(t1), s = V(dz, 0, -dx).multiplyScalar(w * (1 - t0 * 0.35) * 0.5), c = gold[i % 4]; this.tri(p.clone().sub(s), p.clone().add(s), q, n, c, c, gold[(i + 1) % 4]); this.tri(p.clone(), q.clone().add(s), q.clone().sub(s), n, c, c, c); } }
  }
  done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; }
}
const TONES = [[0x55682a, 0x7fa038, 0x93b04a], [0x222d10, 0x557d26, 0x86aa3e], [0x39401a, 0x748234, 0xa8923e]];
// one plant: two hills in a row that runs along x. detail 0 … 3, nearest first
function hill(age, detail) {
  const rng = mulberry32(age * 31 + 7), s = new Strands(), tones = TONES[age].map(C), h = HIGH[age], N = [[7, 5, 3, 2], [24, 10, 5, 3], [19, 8, 4, 3]][age][detail], seg = [5, 3, 2, 1][detail], w = [[0.0085, 0.012, 0.019, 0.036], [0.0095, 0.0165, 0.030, 0.070], [0.0095, 0.017, 0.032, 0.070]][age][detail];
  for (const e of [-1, 1]) for (let i = 0; i < N; i++) { const a = i * 2.4 + rng() * 1.1 + e, r = (age ? 0.030 : 0.012) * Math.sqrt(rng()), k = 0.72 + rng() * 0.36, lean = i / N, f = V(e * PAIR / 2 + Math.sin(a) * r, -0.05, Math.cos(a) * r), j = 0.86 + rng() * 0.28, t = tones.map((c) => c.clone().multiplyScalar(j)); s.blade(f, a, h * (0.10 + lean * (age ? 0.42 : 0.34)) * k, h * k * (1.05 - lean * 0.18), h * (0.03 + 0.34 * lean * rng()), w * (0.8 + rng() * 0.4), seg, ...t); }
  return s.done();
}
function ears(detail) { const rng = mulberry32(99), s = new Strands(); for (const e of [-1, 1]) for (let i = 0; i < [4, 4, 3][detail]; i++) { const a = i * 1.9 + e * 0.8 + rng() * 0.8; s.ear(V(e * PAIR / 2, 0, 0), a, HIGH[2] * (0.80 + rng() * 0.16), detail, rng); } return s.done(); }

export function buildRice(world) {
  const rng = mulberry32(2024), lists = [[], [], []], put = (age, d, z, y, s = 1) => lists[age].push({ x: X(d, z), z, y, s: s * (0.86 + rng() * 0.28), rot: (rng() < 0.5 ? 0 : Math.PI) + (rng() - 0.5) * 0.5, tilt: (rng() - 0.5) * 0.10 });
  for (const p of PLOTS) { const gap = p.age === 0 ? 0.36 : 0.30, n = Math.floor(p.hz * 2 / gap); for (let r = 0; r <= n; r++) { if (r % 9 === 8) continue; /* a lane of open water to walk in */ for (let d = p.d - p.hd; d < p.d + p.hd; d += PAIR * 2) { const z = p.z - p.hz + r * gap + (rng() - 0.5) * 0.05, q = d + (rng() - 0.5) * 0.07, w = within(q, z); if (w.p !== p || w.e < 0.60 || rng() < 0.012) continue; put(p.age, q, z, p.y - 0.10); } } }
  for (let z = PADDY.z0; z < WET.z0 - 1.2; z += 0.36) for (let d = PADDY.near; d < PADDY.far; d += PAIR * 2) { const x = X(d, z), y = terrainH(x, z); if (dug(x, z) || y < 1.9 || Math.floor(z / 0.36) % 9 === 0) continue; put(1, d + (rng() - 0.5) * 0.1, z + (rng() - 0.5) * 0.08, y - 0.02, 0.9); } // drier ground round the stream
  const leaf = surface({ mode: 'leaf', vertexColors: true, side: THREE.DoubleSide, roughness: 0.5, wind: 0.07, detail: 0.16, scale: 1.2, envMapIntensity: 0.5 }), grain = surface({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.55, wind: 0.07, detail: 0.1, scale: 30, bump: 0, thin: 0.9 });
  lists.forEach((items, age) => new Field(world, items, [3.4, 8.5, 20, 115].map((to, k) => ({ to, parts: [{ geo: hill(age, k), mat: leaf }, ...(age === 2 && k < 3 ? [{ geo: ears(k), mat: grain }] : [])] })), { small: true, thin: true }));

  // ---- the water in the plots, one sheet each
  const pos = [], about = [], idx = []; for (const p of PLOTS) { const A = 8, B = 16, o = pos.length / 3; for (let b = 0; b <= B; b++) for (let a = 0; a <= A; a++) { const z = p.z + (b / B * 2 - 1) * (p.hz + 0.1), d = p.d + (a / A * 2 - 1) * (p.hd + 0.1); pos.push(X(d, z), p.y, z); about.push(HIGH[p.age], [1.2, 9, 9][p.age], p.age === 2 ? 1 : 0); if (a < A && b < B) { const q = o + b * (A + 1) + a; idx.push(q, q + A + 1, q + 1, q + 1, q + A + 1, q + A + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('rice', new THREE.Float32BufferAttribute(about, 3)); g.setIndex(idx);
  const water = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U }, vertexShader: 'attribute vec3 rice; varying vec3 vW, vR; void main(){ vW = position; vR = rice; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vW, vR; ${NOISE} ${HAZE}
      void main(){
        vec3 e = vW - cameraPosition; float D = length(e); e /= D; float calm = 1.0 - smoothstep(6.0, 40.0, D);
        float a = vnoise(vec3(vW.xz * 3.1, uTime * 0.35)), b = vnoise(vec3(vW.zx * 3.4 + 7.0, uTime * 0.4)), r = vnoise(vec3(vW.xz * 26.0, uTime * 5.0)) - 0.5;
        vec3 N = normalize(vec3((a - 0.5) * 0.045 * calm + r * uRain * 0.16 * calm, 1.0, (b - 0.5) * 0.045 * calm + r * uRain * 0.16 * calm)), R = reflect(e, N); R.y = max(abs(R.y), 0.015);
        // sky, or the rice standing in the way of it: the flatter the ray, the more leaves it must pass
        vec3 sky = mix(airCol(R), uSkyTop, 1.0 - exp(-R.y * 3.2)); vec2 p = R.xz / (R.y + 0.16) * 1.1; float n = fbm(vec3(p + uTime * 0.006, 1.0)); sky = mix(sky, uSkyBot * 1.0 + uSunCol * 0.22, smoothstep(0.42, 0.66, n) * smoothstep(0.03, 0.22, R.y) * 0.75); sky = mix(sky, vec3(0.040, 0.075, 0.022) * (uSkyBot + uSunCol * 0.6), 0.82 * smoothstep(0.30, 0.16, R.y + 0.12 * (fbm(vec3(R.xz * 14.0 / length(R.xz), 4.0)) - 0.5) * 2.0)); // the trees round the field
        sky += (1.0 - uRain) * uSunCol * pow(max(dot(R, uSunDir), 0.0), 320.0) * 1.6;
        float run = vR.x * length(R.xz) / R.y, blades = 0.45 + 1.1 * vnoise(vec3(vW.x * 9.0, vW.z * 17.0, 2.0)), hit = 1.0 - exp(-run * vR.y * 0.20 * blades);
        vec3 leaf = mix(vec3(0.085, 0.165, 0.022), vec3(0.20, 0.19, 0.045), vR.z) * (0.35 + 0.75 * vnoise(vec3(vW.x * 7.0, vW.z * 13.0, 5.0))) * (uSkyBot * 0.9 + uSunCol * 0.45) * mix(0.6, 1.0, uDay);
        vec3 mirror = mix(sky, leaf, hit); float F = 0.08 + 0.92 * pow(1.0 - clamp(dot(-e, N), 0.0, 1.0), 3.2);
        vec3 mud = vec3(0.062, 0.056, 0.030) * (0.75 + 0.5 * vnoise(vec3(vW.xz * 1.3, 3.0))) * (uSkyBot * 0.7 + uSunCol * 0.5) * (1.0 - 0.45 * clamp(vR.y / 9.0, 0.0, 1.0));
        float cover = mix(0.80, 0.98, F); vec3 c = mix(mud, mirror, clamp(F * 1.35 + 0.10, 0.0, 1.0));
        gl_FragColor = vec4(haze(c, vW, cameraPosition), cover);
      }` })); water.renderOrder = 3; world.scene.add(water);

  // ---- a watchman's hut where four plots meet, and stakes along the bunds: a kingfisher's favourite seats
  const k = new Yard(world), top = (d, z) => terrainH(X(d, z), z), on = (i, j) => { const d = lineD(j), z = lineZ(i); return [d - waver(z), z - waver(d + 9)]; };
  { const [d, z] = on(4, 2), x = X(d, z), y = top(d, z), w = 1.25, L = 1.5, tone = [0x9a8052, 0x86693f, 0xae9362, 0x75603c, 0xa58c5c]; for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod(V(x + a * w, y - 0.7, z + b * L), V(x + a * w, y + 1.75, z + b * L), 0.055, 0.045, 0x7d6540, 8);
    k.box(w * 2.1, 0.05, L * 2.05, x, y + 0.62, z, 0x8f7448); for (let i = 0; i < 12; i++) k.box(w * 2.12, 0.022, 0.05, x, y + 0.655, z - L + i * L * 2 / 11, i % 2 ? 0xa58a56 : 0x86693f); // a floor of split bamboo
    for (const s of [-1, 1]) for (let r = 0; r < 7; r++) for (let i = 0; i < 34; i++) { const u = (r + 0.5) / 7, g2 = new THREE.BoxGeometry(0.42, 0.022, 0.10 + rng() * 0.05); g2.deleteAttribute('uv'); k.paint.push({ geo: g2, color: C(tone[Math.floor(rng() * 5)]).multiplyScalar(0.8 + rng() * 0.35), matrix: new THREE.Matrix4().compose(V(x + s * u * 1.75 + (rng() - 0.5) * 0.05, y + 2.62 - u * 1.12 - (rng() < 0.12 ? 0.03 : 0) + (i % 2) * 0.012, z + (i / 33 - 0.5) * 3.9), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (rng() - 0.5) * 0.14, -s * 0.57)), V(1, 1, 1)) }); }
    k.rod(V(x, y + 2.70, z - 2.0), V(x, y + 2.70, z + 2.0), 0.06, 0.06, 0x6f5a38, 8); rail(world, [V(x, y + 2.765, z - 1.95), V(x, y + 2.765, z + 1.95)]); for (const s of [-1, 1]) for (const e of [-1, 1]) k.rod(V(x + s * w, y + 1.72, z + e * L), V(x, y + 2.62, z + e * L), 0.035, 0.035, 0x6f5a38, 6); }
  for (const [i, j, along] of [[1, 1, 4], [2, 2, -4], [3, 1, 5], [5, 2, 3], [6, 1, -5], [2, 1, 6], [5, 1, -3], [3, 0, 4], [1, 0, 5]]) { const [d] = on(i, j), z = lineZ(i) + along, dd = lineD(j) - waver(z), x = X(dd, z), y = top(dd, z), h = 1.35 + rng() * 0.5, lx = (rng() - 0.5) * 0.2, lz = (rng() - 0.5) * 0.2; k.rod(V(x, y - 0.6, z), V(x + lx, y + h, z + lz), 0.030, 0.022, 0x8a7550, 7); const a = rng() * TAU, r = 0.16; k.rod(V(x + lx - Math.cos(a) * r, y + h, z + lz - Math.sin(a) * r), V(x + lx + Math.cos(a) * r, y + h + 0.02, z + lz + Math.sin(a) * r), 0.016, 0.014, 0x8a7550, 6); rail(world, [V(x + lx - Math.cos(a) * r, y + h + 0.017, z + lz - Math.sin(a) * r), V(x + lx + Math.cos(a) * r, y + h + 0.037, z + lz + Math.sin(a) * r)]); }
  k.done();
}
// places for grass along the tops of the bunds
export function bunds(rng, n) {
  const out = []; for (let i = 0; i < n; i++) { const across = rng() < 0.45, s = (rng() - 0.5) * 0.62; let d, z; if (across) { z = lineZ(Math.floor(rng() * (WET.cols + 1))); d = lerp(WET.d0, WET.d1, rng()); z += s - waver(d + 9); } else { d = lineD(Math.floor(rng() * (WET.rows + 1))); z = lerp(WET.z0, WET.z1, rng()); d += s - waver(z); } const x = X(d, z); out.push({ x, z, y: terrainH(x, z), rot: rng() * TAU, k: 0.32 + rng() * 0.3 }); } return out;
}
