// One pool of points for spray, mist, bubbles, stirred-up mud, hearts and lost feathers. Drawn on layer 1, after the water.
import * as THREE from 'three';
import { rand } from './util.js';
import { U } from './materials.js';

const N = 3200, DROP = 0, BUBBLE = 1, MUD = 2, MIST = 3, HEART = 4, FEATHER = 5;
const vert = `
  attribute vec4 aInfo; uniform float uPx; varying vec4 vI; // aInfo: type, size, alpha, seed
  void main(){ vI = aInfo; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = clamp(aInfo.y * uPx / max(-m.z, 0.05), 1.0, 420.0); }`;
const frag = `
  uniform vec3 uSkyBot, uSunCol; uniform float uDay, uUnder; varying vec4 vI;
  void main(){
    vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p);
    if (vI.x > 4.5) { // a small feather, turning as it falls: the seed holds its colour (tens) and its angle
      float k = floor(vI.w / 10.0), a = vI.w - k * 10.0, c0 = cos(a), s0 = sin(a); vec2 f = vec2(c0 * p.x - s0 * p.y, s0 * p.x + c0 * p.y) * 1.08; f.x = (f.x + 0.16 * f.y * f.y - 0.05) / mix(0.4, 1.0, abs(cos(a * 1.7)));
      float w = 0.36 * sqrt(max(0.0, 1.0 - f.y * f.y)) * (0.75 - 0.35 * f.y) * smoothstep(-0.86, -0.35, f.y), vane = smoothstep(0.04, -0.04, abs(f.x) - w) * smoothstep(-0.86, -0.7, f.y), quill = smoothstep(0.045, 0.015, abs(f.x)) * step(abs(f.y), 0.94), in_ = max(vane, quill); if (in_ < 0.03) discard;
      vec3 hue = k < 0.5 ? vec3(0.02, 0.36, 0.44) : k < 1.5 ? vec3(0.80, 0.26, 0.04) : vec3(0.86, 0.80, 0.68); hue *= 0.92 + 0.10 * sin((f.y + abs(f.x) * 1.4) * 46.0) - 0.25 * smoothstep(0.2, 0.9, f.y); hue = mix(hue, vec3(0.75, 0.70, 0.60), quill * 0.6);
      gl_FragColor = vec4(hue * (uSkyBot * 0.55 + uSunCol * 0.5 + 0.06) * mix(vec3(1.0), vec3(0.4, 0.8, 0.8), uUnder), in_ * vI.z); return;
    }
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
  // a blow knocks feathers loose: a quick puff that slows at once, then rocks down and floats away
  feathers(p, v, n) { for (let i = 0; i < n; i++) { const at = this.next * 4 + 3, a = rand(Math.PI * 2), s = rand(0.5, 2.4); this.emit(FEATHER, p.x + rand(-0.06, 0.06), p.y + rand(-0.04, 0.08), p.z + rand(-0.06, 0.06), v.x * 0.8 + Math.cos(a) * s, v.y * 0.2 + rand(0.2, 1.8), v.z * 0.8 + Math.sin(a) * s, rand(3.5, 7), rand(0.028, 0.07), 1); this.info[at] = Math.floor(rand(3)) * 10 + rand(6.28); } }
  mud(x, y, z, n) { for (let i = 0; i < n; i++) this.emit(MUD, x, y, z, rand(-0.7, 0.7), rand(0.1, 0.8), rand(-0.7, 0.7), rand(1, 2.2), rand(0.25, 0.6), 0.8); }

  update(dt, water) {
    const p = this.pos, v = this.vel, info = this.info;
    for (let i = 0; i < N; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt; const a = i * 3, b = i * 4, t = info[b], k = this.life[i] / this.max[i];
      if (t === DROP) v[a + 1] -= 11 * dt;
      else if (t === HEART) { const d = 1 / (1 + 1.6 * dt); v[a] = v[a] * d + Math.sin(this.life[i] * 4 + i) * 0.22 * dt; v[a + 1] = v[a + 1] * d + 0.42 * dt; v[a + 2] = v[a + 2] * d + Math.cos(this.life[i] * 3.4 + i) * 0.22 * dt; info[b + 1] = this.size[i] * Math.min(1, (1 - k) * 7) * (1 + 0.08 * Math.sin(this.life[i] * 9)); info[b + 2] = Math.min(1, k * 2.5) * 0.95; }
      else if (t === FEATHER) {
        const s = this.life[i] * 2.6 + i, wet = p[a + 1] < U.uLevel.value + 0.06 && water.over(p[a], p[a + 2]), d = 1 / (1 + 2.4 * dt), q = Math.floor(info[b + 3] / 10) * 10; v[a] = v[a] * d + (wet ? 0 : Math.sin(s) * 1.5 * dt); v[a + 2] = v[a + 2] * d + (wet ? 0 : Math.cos(s * 0.8) * 1.5 * dt); info[b + 2] = Math.min(1, k * 4);
        if (wet) { v[a + 1] = 0; p[a + 1] = Math.max(p[a + 1], Math.min(p[a + 1] + dt, water.heightAt(p[a], p[a + 2]) + 0.015)); } else { v[a + 1] = v[a + 1] * d - 1.5 * dt; info[b + 3] = q + (info[b + 3] - q + (1.2 + Math.sin(s) * 2.2) * dt + 6.283) % 6.283; }
      } else if (t === BUBBLE) { const d = 1 / (1 + 3.5 * dt); v[a] = v[a] * d + Math.sin(this.life[i] * 9 + i) * 0.5 * dt; v[a + 1] = v[a + 1] * d + 2.6 * dt; v[a + 2] *= d; }
      else { const d = 1 / (1 + (t === MIST ? 3 : 1.5) * dt); v[a] *= d; v[a + 1] = v[a + 1] * d - (t === MIST ? 1.5 * dt : 0); v[a + 2] *= d; info[b + 1] = this.size[i] * (1 + (1 - k) * 1.6); info[b + 2] = k * (t === MIST ? 0.5 : 0.8); }
      p[a] += v[a] * dt; p[a + 1] += v[a + 1] * dt; p[a + 2] += v[a + 2] * dt;
      if (t === DROP && v[a + 1] < 0 && p[a + 1] < U.uLevel.value + 0.05 && p[a + 1] < water.heightAt(p[a], p[a + 2]) && water.over(p[a], p[a + 2])) this.life[i] = 0;
      if (t === BUBBLE && p[a + 1] > U.uLevel.value - 0.05 && p[a + 1] > water.heightAt(p[a], p[a + 2])) this.life[i] = 0;
      if (this.life[i] <= 0) p[a + 1] = -999;
    }
    this.points.geometry.attributes.position.needsUpdate = this.points.geometry.attributes.aInfo.needsUpdate = true;
  }
}
