// One pool of points for spray, mist, bubbles, stirred-up mud and hearts. Drawn on layer 1, after the water.
import * as THREE from 'three';
import { rand } from './util.js';
import { U } from './materials.js';

const N = 3200, DROP = 0, BUBBLE = 1, MUD = 2, MIST = 3, HEART = 4;
const vert = `
  attribute vec4 aInfo; uniform float uPx; varying vec4 vI; // aInfo: type, size, alpha, seed
  void main(){ vI = aInfo; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = clamp(aInfo.y * uPx / max(-m.z, 0.05), 1.0, 420.0); }`;
const frag = `
  uniform vec3 uSkyBot, uSunCol; uniform float uDay, uUnder; varying vec4 vI;
  void main(){
    vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p);
    if (vI.x > 3.5) { // a heart, soft at the rim, lit from the upper left
      vec2 h = vec2(p.x + 0.12 * sin(vI.w * 40.0) * p.y, 0.12 - p.y) * 1.32; float q = dot(h, h) - 0.72, e = q * q * q - h.x * h.x * h.y * h.y * h.y * 1.6; float in_ = smoothstep(0.03, -0.05, e); if (in_ < 0.01) discard;
      vec3 rose = mix(vec3(0.72, 0.02, 0.07), vec3(0.95, 0.12, 0.22), fract(vI.w * 7.0)) * (0.45 + 0.45 * uDay); rose += vec3(0.9, 0.7, 0.7) * smoothstep(0.34, 0.0, length(p - vec2(-0.36, -0.36))) * 0.4;
      gl_FragColor = vec4(rose, in_ * vI.z); return;
    }
    if (r > 1.0) discard;
    vec3 lit = uSkyBot * 0.75 + uSunCol * 0.45; vec3 c; float a;
    if (vI.x < 0.5) { a = smoothstep(1.0, 0.55, r) * (0.45 + 0.55 * r); c = lit * (0.55 + 1.7 * smoothstep(0.45, 0.0, length(p - vec2(-0.3, -0.35)))); }
    else if (vI.x < 1.5) { a = 0.16 + 0.75 * smoothstep(0.62, 0.92, r) * smoothstep(1.0, 0.94, r) + smoothstep(0.28, 0.1, length(p - vec2(-0.32, -0.4))); c = vec3(0.62, 0.95, 0.92) * (0.35 + uDay * 0.75); }
    else if (vI.x < 2.5) { a = (1.0 - r) * 0.5; c = vec3(0.16, 0.12, 0.07) * (0.3 + uDay); }
    else { a = (1.0 - r) * (1.0 - r) * (0.55 + 0.45 * sin(vI.w * 40.0 + p.x * 5.0) * sin(p.y * 6.0 + vI.w * 17.0)); c = mix(lit * 0.95, vec3(0.45, 0.85, 0.82) * uDay, uUnder); }
    gl_FragColor = vec4(c, clamp(a, 0.0, 1.0) * vI.z);
  }`;

export class Particles {
  constructor(scene) {
    this.pos = new Float32Array(N * 3).fill(-999); this.info = new Float32Array(N * 4);
    this.vel = new Float32Array(N * 3); this.life = new Float32Array(N); this.max = new Float32Array(N).fill(1); this.size = new Float32Array(N); this.next = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); geo.setAttribute('aInfo', new THREE.BufferAttribute(this.info, 4));
    this.uPx = { value: 800 };
    this.points = new THREE.Points(geo, new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { ...U, uPx: this.uPx }, transparent: true, depthWrite: false }));
    this.points.frustumCulled = false; this.points.renderOrder = 11; this.points.layers.set(1); scene.add(this.points);
  }

  emit(type, x, y, z, vx, vy, vz, life, size, alpha = 1) {
    const i = this.next; this.next = (this.next + 1) % N; const a = i * 3, b = i * 4;
    this.pos[a] = x; this.pos[a + 1] = y; this.pos[a + 2] = z; this.vel[a] = vx; this.vel[a + 1] = vy; this.vel[a + 2] = vz;
    this.info[b] = type; this.info[b + 1] = size; this.info[b + 2] = alpha; this.info[b + 3] = Math.random();
    this.size[i] = size; this.life[i] = this.max[i] = life;
  }
  // a crown of drops around the hole, a jet up the middle and white mist between them
  spray(x, y, z, speed, n, up = 1) {
    for (let i = 0; i < n * 5; i++) {
      const a = rand(Math.PI * 2), ring = i % 3 > 0, s = rand(0.35, 1) * speed, out = ring ? 0.55 : 0.16, r = ring ? 0.16 : 0.05;
      this.emit(DROP, x + Math.cos(a) * r, y, z + Math.sin(a) * r, Math.cos(a) * s * out, rand(0.4, 1.15) * speed * up * (ring ? 0.75 : 1.15), Math.sin(a) * s * out, rand(0.5, 1.5), rand(0.003, 0.012) * (Math.random() < 0.1 ? 1.7 : 1), 0.9);
    }
    for (let i = 0; i < n * 0.7; i++) { const a = rand(Math.PI * 2), s = rand(0.1, 0.45) * speed; this.emit(MIST, x + Math.cos(a) * 0.12, y + 0.03, z + Math.sin(a) * 0.12, Math.cos(a) * s * 0.5, rand(0.15, 0.75) * speed * up, Math.sin(a) * s * 0.5, rand(0.3, 0.85), rand(0.18, 0.5), 0.5); }
  }
  // the white tube of air a dive drags down
  plunge(x, y, z, v, n) {
    for (let i = 0; i < n; i++) { const t = rand(1); this.emit(BUBBLE, x + rand(-0.14, 0.14), y - t * 0.3, z + rand(-0.14, 0.14), v.x * t * 0.35 + rand(-0.5, 0.5), v.y * t * 0.35 + rand(-0.3, 0.6), v.z * t * 0.35 + rand(-0.5, 0.5), rand(0.6, 2.2), rand(0.004, 0.018), 0.8); }
    for (let i = 0; i < n * 0.25; i++) { const t = rand(1); this.emit(MIST, x, y - t * 0.4, z, v.x * t * 0.3 + rand(-0.4, 0.4), v.y * t * 0.3, v.z * t * 0.3 + rand(-0.4, 0.4), rand(0.4, 1.1), rand(0.2, 0.5), 0.35); }
  }
  drop(x, y, z, vx, vy, vz) { for (let i = 0; i < 3; i++) this.emit(DROP, x + rand(-0.03, 0.03), y + rand(-0.03, 0.03), z + rand(-0.03, 0.03), vx * rand(0.7, 1.2), vy * rand(0.7, 1.2), vz * rand(0.7, 1.2), rand(0.4, 1.2), rand(0.002, 0.007), 0.8); }
  bubble(x, y, z) { for (let i = 0; i < 5; i++) this.emit(BUBBLE, x + rand(-0.04, 0.04), y, z + rand(-0.04, 0.04), rand(-0.15, 0.15), rand(0.3, 0.9), rand(-0.15, 0.15), rand(0.8, 2.6), rand(0.003, 0.012), 0.8); }
  hearts(x, y, z, n = 1) { for (let i = 0; i < n; i++) this.emit(HEART, x + rand(-0.06, 0.06), y + rand(-0.02, 0.06), z + rand(-0.07, 0.07), rand(-0.3, 0.3), rand(0.12, 0.45), rand(-0.34, 0.34), rand(1.8, 3.2), rand(0.03, 0.085), 0); }
  mud(x, y, z, n) { for (let i = 0; i < n; i++) this.emit(MUD, x, y, z, rand(-0.7, 0.7), rand(0.1, 0.8), rand(-0.7, 0.7), rand(1, 2.2), rand(0.25, 0.6), 0.8); }

  update(dt, water) {
    const p = this.pos, v = this.vel, info = this.info;
    for (let i = 0; i < N; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt; const a = i * 3, b = i * 4, t = info[b], k = this.life[i] / this.max[i];
      if (t === DROP) v[a + 1] -= 11 * dt;
      else if (t === HEART) { const d = 1 / (1 + 1.6 * dt); v[a] = v[a] * d + Math.sin(this.life[i] * 4 + i) * 0.22 * dt; v[a + 1] = v[a + 1] * d + 0.42 * dt; v[a + 2] = v[a + 2] * d + Math.cos(this.life[i] * 3.4 + i) * 0.22 * dt; info[b + 1] = this.size[i] * Math.min(1, (1 - k) * 7) * (1 + 0.08 * Math.sin(this.life[i] * 9)); info[b + 2] = Math.min(1, k * 2.5) * 0.95; }
      else if (t === BUBBLE) { const d = 1 / (1 + 3.5 * dt); v[a] = v[a] * d + Math.sin(this.life[i] * 9 + i) * 0.5 * dt; v[a + 1] = v[a + 1] * d + 2.6 * dt; v[a + 2] *= d; }
      else { const d = 1 / (1 + (t === MIST ? 3 : 1.5) * dt); v[a] *= d; v[a + 1] = v[a + 1] * d - (t === MIST ? 1.5 * dt : 0); v[a + 2] *= d; info[b + 1] = this.size[i] * (1 + (1 - k) * 1.6); info[b + 2] = k * (t === MIST ? 0.5 : 0.8); }
      p[a] += v[a] * dt; p[a + 1] += v[a + 1] * dt; p[a + 2] += v[a + 2] * dt;
      if (t === DROP && v[a + 1] < 0 && p[a + 1] < U.uLevel.value + 0.05 && p[a + 1] < water.heightAt(p[a], p[a + 2]) && water.over(p[a], p[a + 2])) this.life[i] = 0;
      if (t === BUBBLE && p[a + 1] > U.uLevel.value - 0.05 && p[a + 1] > water.heightAt(p[a], p[a + 2])) this.life[i] = 0;
      if (this.life[i] <= 0) p[a + 1] = -999;
    }
    this.points.geometry.attributes.position.needsUpdate = this.points.geometry.attributes.aInfo.needsUpdate = true;
  }
}
