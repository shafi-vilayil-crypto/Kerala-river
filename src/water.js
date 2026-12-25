// The river surface. The scene without water is rendered first; this shader then bends that
// picture (refraction), fades it with depth, and lays a mirrored render on top (reflection).
import * as THREE from 'three';
import { U, NOISE, HAZE } from './materials.js';
import { T } from './assets.js';
import { terrainH } from './world.js';

const MAX_SPLASH = 12;

// Keep in sync with wave() in the shader. Used so pads and the bird can bob.
export function waveH(x, z, t) {
  return U.uLevel.value + 0.03 * Math.sin(x * 0.8 + t * 1.3) + 0.02 * Math.sin(z * 1.1 - t * 1.7) + 0.015 * Math.sin((x + z) * 1.9 + t * 2.3);
}

const vert = /* glsl */`
  uniform float uTime, uLevel; uniform vec4 uSplash[${MAX_SPLASH}], uSkim; uniform vec2 uPress; uniform mat4 uMirror;
  varying vec3 vW; varying vec3 vN; varying float vFoam; varying vec4 vRefl; varying vec4 vClip;
  float wave(vec2 p, float t){ return 0.03 * sin(p.x * 0.8 + t * 1.3) + 0.02 * sin(p.y * 1.1 - t * 1.7) + 0.015 * sin((p.x + p.y) * 1.9 + t * 2.3); }
  float disp(vec2 p, out float foam){
    float h = wave(p, uTime); foam = 0.0;
    if (uPress.x > 0.01) { vec2 q = p - uSkim.xy; float al = -dot(q, uSkim.zw), cr = dot(q, vec2(uSkim.w, -uSkim.z)); h += uPress.x * (-0.050 * exp(-dot(q, q) * 7.0) + 0.020 * smoothstep(0.0, 0.5, al) * exp(-al * 0.55) * (exp(-pow((abs(cr) - 0.16 - al * 0.30) * 5.5, 2.0)) - 0.8 * exp(-cr * cr * 22.0))); } // a low bird's air presses a hollow that runs out into two small waves
    for (int i = 0; i < ${MAX_SPLASH}; i++) {
      vec4 s = uSplash[i]; float age = uTime - s.z;
      if (s.w > 0.0 && age > 0.0 && age < 5.0) {
        float w = distance(p, s.xy) - age * 2.4;
        float env = exp(-age * 1.1) * exp(-abs(w) * 1.4) * s.w;
        h += env * sin(w * 7.0) * 0.16; foam += env * exp(-age * 1.6);
      }
    }
    return h;
  }
  void main(){
    vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
    float f, g, near = 1.0 - smoothstep(30.0, 90.0, distance(p.xz, cameraPosition.xz));
    float h = 0.0, hx = 0.0, hz = 0.0; f = 0.0; if (near > 0.0) { h = disp(p.xz, f); hx = disp(p.xz + vec2(0.2, 0.0), g); hz = disp(p.xz + vec2(0.0, 0.2), g); } // far waves are only drawn on, not raised
    vN = normalize(vec3((h - hx) / 0.2 * near, 1.0, (h - hz) / 0.2 * near));
    p.y += h * near; vFoam = f; vW = p;
    vRefl = uMirror * vec4(p.x, uLevel, p.z, 1.0);
    vClip = projectionMatrix * viewMatrix * vec4(p, 1.0); gl_Position = vClip;
  }
`;

const frag = /* glsl */`
  uniform vec4 uSkim; uniform vec2 uPress; uniform sampler2D tScene, tDepth, tRefl, tRipple; uniform float uNear, uFar;
  varying vec3 vW; varying vec3 vN; varying float vFoam; varying vec4 vRefl; varying vec4 vClip; uniform mat4 uMirror;
  ${NOISE} ${HAZE}
  float viewZ(vec2 uv){ float d = texture2D(tDepth, uv).x; return uNear * uFar / (uFar - d * (uFar - uNear)); }
  // slopes of small waves, drawn from one ripple picture laid down at four sizes, all sliding downstream
  vec3 rip(vec2 p, float size, vec2 drift, float turn){ float c = cos(turn), s = sin(turn); vec2 q = mat2(c, s, -s, c) * (p + drift * uTime) / size; vec3 t = texture2D(tRipple, q).rgb * 2.0 - 1.0; return vec3(mat2(c, -s, s, c) * t.xy, t.z); }
  vec2 rings(vec2 p, float cell){ // raindrops landing
    vec2 g = floor(p / cell), f = fract(p / cell) - 0.5; float h = hash3(vec3(g, 1.0)), t = fract(uTime * 1.3 + h), tick = floor(uTime * 1.3 + h);
    vec2 c = f - (vec2(hash3(vec3(g, tick)), hash3(vec3(g, tick + 9.0))) - 0.5) * 0.5; float r = length(c), w = (r - t * 0.42) * 26.0; return c / max(r, 1e-3) * sin(w) * exp(-w * w * 0.25) * (1.0 - t) * step(hash3(vec3(g, tick + 4.0)), 0.75);
  }
  void main(){
    vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
    vec2 p = vW.xz; float calm = 0.30 + 0.70 * smoothstep(0.35, 0.65, vnoise(vec3(p * 0.045, 2.0))); // glassy patches between breezes
    vec3 r1 = rip(p, 9.0, vec2(0.05, 0.55), 0.3), r2 = rip(p, 3.7, vec2(-0.12, 0.62), 1.9), r3 = rip(p, 1.35, vec2(0.10, 0.70), 4.0), r4 = rip(p, 0.52, vec2(-0.06, 0.60), 2.7);
    float near = 1.0 - smoothstep(2.0, 12.0, dist), r0 = r1.z * 0.5 + r2.z * 0.3 + 0.5;
    vec2 dr = (r1.xy * 0.55 + r2.xy * 0.55 * (1.0 - smoothstep(40.0, 160.0, dist)) + r3.xy * 0.40 * (1.0 - smoothstep(8.0, 38.0, dist)) + r4.xy * 0.20 * near) * calm;
    if (uRain > 0.01) dr += (rings(p, 0.42) + rings(p + 7.3, 0.31) + rings(p * 1.07 + 3.1, 0.55)) * uRain * 1.5 * (1.0 - smoothstep(6.0, 34.0, dist)) + r3.xy * 0.4 * uRain;
    if (uPress.x > 0.01) { // cat's paws under a skimming bird, and fine ripples along both arms of its wake
      vec2 q = p - uSkim.xy, sd = vec2(uSkim.w, -uSkim.z); float al = -dot(q, uSkim.zw), cr = dot(q, sd), r = length(q), arm = abs(cr) - 0.16 - al * 0.30;
      dr += uPress.x * (q / max(r, 0.05) * sin(r * 30.0 - uTime * 26.0) * exp(-r * 3.2) * (0.9 + 1.3 * uPress.y) + sd * sign(cr) * sin(arm * 34.0) * exp(-arm * arm * 26.0) * smoothstep(0.0, 0.3, al) * exp(-al * 0.42) * 1.5 + r3.xy * exp(-r * r * 1.6) * 1.2);
    }
    vec3 N = normalize(vN + vec3(-dr.x, 0.0, -dr.y) * 0.135 / (1.0 + dist * 0.010));
    vec2 uv = vClip.xy / vClip.w * 0.5 + 0.5; vec3 col;

    bool low = wet(-V, cameraPosition); if (uLens.w > 0.5 && low == (V.y > 0.0)) discard; // the lens itself is already on that side of the surface
    if (low) { // looking up: a window of sky overhead, a teal mirror everywhere else
      vec3 d = -V, T = refract(d, -N, 1.33);
      vec3 through = texture2D(tScene, clamp(uv + N.xz * 0.06, 0.002, 0.998)).rgb;
      vec3 sky = (uSkyTop + uSunCol * pow(max(dot(normalize(T + 1e-4), uSunDir), 0.0), 24.0) * 3.0) * vec3(0.55, 0.95, 0.9);
      vec3 mirror = waterCol(reflect(d, -N)) * (0.75 + 1.1 * r0); sky *= 1.0 - 0.86 * uBloom; // the mat shuts the light out
      col = dot(T, T) < 0.01 ? mirror : mix(mirror, sky, 0.75 * (1.0 - pow(1.0 - max(T.y, 0.0), 3.0)));
      col = mix(col, vec3(0.8, 0.95, 0.95) * uDay, clamp(vFoam * 1.2, 0.0, 0.8));
      gl_FragColor = vec4(haze(col, vW, cameraPosition), 1.0); return;
    }

    float here = vClip.w, cosV = max(dot(N, V), 0.02);
    vec2 bend = N.xz * 0.35 / (1.0 + dist * 0.12);
    float z = viewZ(uv + bend); if (z < here) { bend = vec2(0.0); z = viewZ(uv); }
    float thick = max(z - here, 0.0) * dist / here;               // metres of water along the view ray
    vec3 below = texture2D(tScene, uv + bend).rgb;
    float flood = clamp(uLevel / 1.8, 0.0, 1.0); // muddy when the river is up
    vec3 T = exp(-thick * mix(mix(vec3(0.34, 0.13, 0.17), vec3(0.72, 0.66, 0.95), uFoul), vec3(0.9, 1.1, 1.5), flood));
    float sunK = 0.35 + 0.65 * max(uSunDir.y, 0.0);
    vec3 body = mix(vec3(0.020, 0.034, 0.012), vec3(0.008, 0.026, 0.024), smoothstep(0.0, 9.0, thick * V.y)) * (0.4 + 0.6 * sunK) * 1.6 * uDay; body = mix(body, vec3(0.044, 0.041, 0.021) * uDay, uFoul * 0.85); body = mix(body, vec3(0.105, 0.070, 0.034) * uDay, flood); body = mix(body, vec3(0.014, 0.013, 0.004) * uDay, uBloom * 0.9); T = mix(T, T * T * T, uBloom);
    col = below * T + body * (1.0 - T);

    vec2 ruv = vRefl.xy / vRefl.w + N.xz * vec2(0.55, 0.9) / (1.0 + dist * 0.03);
    vec4 far = uMirror * vec4(cameraPosition.x - V.x * 2000.0 / max(length(V.xz), 1e-3), uLevel, cameraPosition.z - V.z * 2000.0 / max(length(V.xz), 1e-3), 1.0); float hz = far.y / far.w, sd = vRefl.y / vRefl.w > hz ? 1.0 : -1.0; ruv.y = hz + sd * max(abs(ruv.y - hz) * step(0.0, (ruv.y - hz) * sd), 0.004); // nothing is drawn beyond the mirrored horizon, so ripples must not reach past it
    vec3 refl = texture2D(tRefl, clamp(ruv, 0.002, 0.998), 0.6).rgb; refl *= min(1.0, 1.9 / max(max(refl.r, refl.g), 0.01)); // the mirrored sun glows, it does not burn a hole
    float F = 0.02 + 0.98 * pow(1.0 - cosV, 5.0);
    col = mix(col, refl, clamp(F * 1.15 + 0.03, 0.0, 1.0));
    float scum = uFoul * smoothstep(0.60, 0.74, vnoise(vec3(p * 0.33 + dr * 0.4, uTime * 0.02)) * 0.7 + vnoise(vec3(p * 1.7, 4.0)) * 0.3) * smoothstep(0.0, 0.3, V.y + 0.12); col = mix(col, vec3(0.20, 0.19, 0.13) * uDay, scum * 0.42); // a dull film gathers where nobody cleans
    vec3 H = normalize(uSunDir + V);
    col += uSunCol * pow(max(dot(N, H), 0.0), 700.0) * 8.0 * (1.0 - uRain);       // glitter

    float shore = 1.0 - smoothstep(0.0, 0.07, thick * V.y);
    float foam = clamp(shore * smoothstep(0.52, 0.7, vnoise(vec3(p * 5.0, uTime * 0.6))) * 0.16 + vFoam * smoothstep(0.25, 0.6, vnoise(vec3(p * 6.0, uTime))) * 1.5, 0.0, 0.9);
    col = mix(col, vec3(0.75, 0.8, 0.78) * uDay, foam);
    gl_FragColor = vec4(haze(col, vW, cameraPosition), 1.0);
  }
`;

export class Water {
  constructor(scene) {
    // a grid that is fine near the camera and coarse far away; it follows the camera
    const n = matchMedia('(pointer: coarse)').matches ? 150 : 220, pos = [], idx = [], g = (i) => { const u = i / n * 2 - 1; return Math.sign(u) * (Math.abs(u) * 14 + Math.pow(Math.abs(u), 3.2) * 900); };
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) pos.push(g(i), 0, g(j));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    // in four quarters round the camera, so the ones behind you cost nothing
    const at = new THREE.Float32BufferAttribute(pos, 3), quarters = [0, 1, 2, 3].map((q) => { const geo = new THREE.BufferGeometry(), sx = q % 2 ? 1 : -1, sz = q > 1 ? 1 : -1, l = []; for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 6) if ((i < n / 2 ? -1 : 1) === sx && (j < n / 2 ? -1 : 1) === sz) for (let e = 0; e < 6; e++) l.push(idx[k + e]); geo.setAttribute('position', at); geo.setIndex(l); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(sx * 457, 0, sz * 457), 660); return geo; });
    this.splashes = Array.from({ length: MAX_SPLASH }, () => new THREE.Vector4(0, 0, -100, 0));
    this.uniforms = { ...U, uSplash: { value: this.splashes }, uSkim: { value: new THREE.Vector4(0, 0, 0, 1) }, uPress: { value: new THREE.Vector2() }, uMirror: { value: new THREE.Matrix4() }, tScene: { value: null }, tDepth: { value: null }, tRefl: { value: null }, tRipple: { value: T.ripple }, uNear: { value: 0.1 }, uFar: { value: 1000 } };
    this.mesh = new THREE.Mesh(quarters[0], new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: this.uniforms, side: THREE.DoubleSide }));
    for (const g of quarters.slice(1)) this.mesh.add(new THREE.Mesh(g, this.mesh.material)); for (const m of [this.mesh, ...this.mesh.children]) m.layers.set(1); // layer 1 is drawn after the opaque world, see render.js
    scene.add(this.mesh);
    this.slot = 0; this.time = 0;
  }
  splash(x, z, strength) { this.splashes[this.slot].set(x, z, this.time, strength); this.slot = (this.slot + 1) % MAX_SPLASH; }
  // The bird close above: how hard its air presses on the water, and which way it goes.
  under(dt, b) {
    const s = this.uniforms.uSkim.value, k = this.uniforms.uPress.value, v = b.hSpeed, on = !b.inWater && !b.perched && b.over < 2 ? Math.max(b.skim, 0) * Math.min(1, 0.35 + v / 9) : 0; k.x += (on - k.x) * Math.min(1, dt * 7); k.y += ((b.lastFlap < 0.22 ? 1 : 0) - k.y) * Math.min(1, dt * 14); if (k.x < 0.01) return;
    s.x = b.pos.x; s.y = b.pos.z; if (v > 0.5) { const t = Math.min(1, dt * 5); s.z += (b.vel.x / v - s.z) * t; s.w += (b.vel.z / v - s.w) * t; const l = Math.hypot(s.z, s.w) || 1; s.z /= l; s.w /= l; } // the wake swings round a little late, as real ones do
  }
  over(x, z) { return terrainH(x, z) < U.uLevel.value; } // is there water at this spot?
  heightAt(x, z) { return waveH(x, z, this.time); }
  update(dt, camera) { this.time += dt; U.uTime.value = this.time; this.mesh.position.set(camera.position.x, U.uLevel.value, camera.position.z); }
}
