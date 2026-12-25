// The frame, in order:
//   1. the world without water            → sceneRT (colour + depth)
//   2. the world mirrored in the surface  → mirrorRT
//   3. soft shade where things meet, found from the depth of 1 at half size → shadeRT
//   4. 1 copied with that shade on it, then water and particles → frameRT
//   5. a small blurred copy (glow) and sun shafts
//   6. blended with the frames before it, each moved to where it belongs now: leaf edges and glints hold still
//   7. edge sharpening and colour grade   → screen   (no motion blur: the river and leaves stay crisp)
import { APP } from './device.js';
import * as THREE from 'three';
import { U, LINE } from './materials.js';

const quadVert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pass = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: quadVert, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra });
export const QUALITY = { // part of the screen's width drawn each frame (the rest is filled in from the frames before), mirror size, share of plants, edge samples, looks around each spot for the soft shade
  high: { scale: 0.75, mirror: 0.46, plants: 1, samples: 4, shade: 12 },
  fine: { scale: 0.66, mirror: 0.45, plants: 0.9, samples: 4, shade: 10 },
  medium: { scale: 0.58, mirror: 0.44, plants: 0.8, samples: 2, shade: 8 },
  light: { scale: 0.50, mirror: 0.42, plants: 0.65, samples: 2, shade: 6 },
  low: { scale: 0.42, mirror: 0.40, plants: 0.5, samples: 0, shade: 0 },
};
export const LEVELS = Object.keys(QUALITY);
// In the app. Measured on an iPhone 13 Pro, hot: 0.42 of the width instead of 0.66 saves 5 ms of 29, for less than half the dots.
// So a slow phone gives up the soft shade and the size of the mirror first, and stays sharp.
const APP_SCALE = { high: 0.8, fine: 0.7, medium: 0.66, light: 0.62, low: 0.58 };

export class Pipeline {
  constructor(renderer, scene, camera, water, quality = 'high', device = {}) {
    this.device = device;
    Object.assign(this, { renderer, scene, camera, water });
    renderer.autoClear = false; renderer.info.autoReset = false;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.mirrorCam = new THREE.PerspectiveCamera();
    this.quadScene = new THREE.Scene(); this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.quadScene.add(this.quad);
    scene.matrixWorldAutoUpdate = false; // done once a frame in render(), not once a pass
    this.fade = 0; // black-out used by the nest scene

    // How much of the sky each spot can see: look around it in the depth picture and count what rises above its own
    // surface. Near looks find the bird's feet on a branch, far ones the ground under grass and the space under a roof.
    const lin = 'uniform vec2 uClip; float lin(float d){ return uClip.x * uClip.y / (uClip.y - d * (uClip.y - uClip.x)); }';
    this.clip = { value: new THREE.Vector2(0.1, 2200) };
    this.shade = pass(`uniform sampler2D tDepth; uniform vec4 uProj; uniform vec2 uPx; uniform float uTurn, uTaps, uScale; ${lin} varying vec2 vUv;
      vec3 at(vec2 uv){ uv = (floor(uv / uPx) + 0.5) * uPx; float z = lin(texture2D(tDepth, uv).x); return vec3((uv * 2.0 - 1.0 + uProj.zw) * uProj.xy * z, -z); }
      void main(){
        vec2 me = (floor(vUv / uPx) + 0.5) * uPx; vec3 p = at(me); float z = -p.z; if (z > 70.0) { gl_FragColor = vec4(1.0, z, 0.0, 1.0); return; }
        vec3 l = at(me - vec2(uPx.x, 0.0)), r = at(me + vec2(uPx.x, 0.0)), b = at(me - vec2(0.0, uPx.y)), t = at(me + vec2(0.0, uPx.y));
        vec3 n = normalize(cross(abs(l.z - p.z) < abs(r.z - p.z) ? p - l : r - p, abs(b.z - p.z) < abs(t.z - p.z) ? p - b : t - p));
        float reach = min(0.95 * uScale / z, 0.16), R = reach * z / uScale, sum = 0.0, turn = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uTurn);
        for (int i = 0; i < 12; i++) { if (float(i) >= uTaps) break; float a = (float(i) + 0.5) / uTaps, g = turn + float(i) * 2.39996; vec2 q = vUv + vec2(cos(g) * uPx.x / uPx.y, sin(g)) * reach * a * sqrt(a);
          if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) continue; vec3 v = at(q) - p; float d2 = dot(v, v); sum += max(dot(v, n) / sqrt(d2 + 1e-6) - 0.12, 0.0) * clamp(1.0 - d2 / (R * R), 0.0, 1.0); }
        gl_FragColor = vec4(clamp(1.0 - 3.3 * sum / uTaps, 0.0, 1.0), z, 0.0, 1.0);
      }`, { tDepth: { value: null }, uProj: { value: new THREE.Vector4() }, uPx: { value: new THREE.Vector2() }, uTurn: { value: 0 }, uTaps: { value: 12 }, uScale: { value: 1 }, uClip: this.clip });
    this.calm = pass(`uniform sampler2D t; uniform vec2 dir; varying vec2 vUv; // smooths the shade, but not across edges
      void main(){ vec2 c = texture2D(t, vUv).rg; float s = c.r, w = 1.0; for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 q = texture2D(t, vUv + dir * float(i)).rg; float k = exp(-float(i * i) * 0.14) * max(0.0, 1.0 - abs(q.g - c.g) / (0.04 + c.g * 0.025)); s += q.r * k; w += k; } gl_FragColor = vec4(s / w, c.g, 0.0, 1.0); }`, { t: { value: null }, dir: { value: new THREE.Vector2() } });
    this.shadeOn = { value: 1 };
    this.copy = pass(`uniform sampler2D t, d, tShade; uniform vec2 uHalf, uGone; uniform float uOn; ${lin} varying vec2 vUv;
      void main(){ vec4 c = texture2D(t, vUv); float dep = texture2D(d, vUv).x; gl_FragDepth = dep;
        if (uOn > 0.0 && dep < 0.99995) { float z = lin(dep), s = 0.0, w = 1e-4; vec2 p = vUv / uHalf - 0.5, f = fract(p), o = (floor(p) + 0.5) * uHalf;
          for (int i = 0; i < 4; i++) { vec2 e = vec2(float(i - i / 2 * 2), float(i / 2)), q = texture2D(tShade, o + e * uHalf).rg, m = mix(1.0 - f, f, e); float k = (m.x * m.y + 0.02) / (0.02 + abs(q.g - z) / z); s += q.r * k; w += k; }
          float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722)), a = mix(s / w, 1.0, max(0.6 * smoothstep(0.25, 1.4, l), smoothstep(uGone.x, uGone.y, z))); // sunlight is not held back by what stands around, only the light of the sky
          c.rgb *= mix(vec3(1.0), mix(vec3(a), vec3(1.0), (1.0 - a) * vec3(0.16, 0.13, 0.07)), uOn); }
        gl_FragColor = c; }`,
      { t: { value: null }, d: { value: null }, tShade: { value: null }, uHalf: { value: new THREE.Vector2() }, uGone: { value: new THREE.Vector2(28, 65) }, uOn: this.shadeOn, uClip: this.clip }, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth });
    this.blur = pass(`uniform sampler2D t; uniform vec2 dir; uniform float cut; varying vec2 vUv;
      void main(){ vec3 c = vec3(0.0); float w = 0.0;
        for (int i = -5; i <= 5; i++) { float k = exp(-float(i * i) * 0.09); c += min(texture2D(t, vUv + dir * float(i)).rgb, vec3(12.0)) * k; w += k; }
        c /= w; gl_FragColor = vec4(max(c - cut, 0.0), 1.0); }`, { t: { value: null }, dir: { value: new THREE.Vector2() }, cut: { value: 0 } });
    this.shafts = pass(`uniform sampler2D t, d; uniform vec2 sun; uniform float on; varying vec2 vUv;
      void main(){ vec3 c = vec3(0.0); vec2 s = (sun - vUv) / 24.0; vec2 p = vUv; float k = 1.0;
        if (on > 0.01) for (int i = 0; i < 24; i++) { p += s; k *= 0.955; c += min(texture2D(t, p).rgb, vec3(6.0)) * step(0.99995, texture2D(d, p).x) * k; }
        gl_FragColor = vec4(c / 24.0 * on, 0.18); }`, { t: { value: null }, d: { value: null }, sun: { value: new THREE.Vector2() }, on: { value: 0 } }, { transparent: true }); // laid over the last ones, so the beams do not flutter with the leaves
    // Each frame looks through a slightly different spot of every pixel; together they make one smooth, sharp picture.
    // Old colours are kept only as far as the new surroundings allow, so nothing leaves a trail.
    this.steady = pass(`
      uniform sampler2D tNow, tOld, tDepth; uniform mat4 uInv, uCur, uPrev; uniform vec3 uBird, uMove; uniform vec2 uPx, uIn, uJit; uniform float uFresh; varying vec2 vUv;
      vec3 enc(vec3 c){ c = max(c, 0.0); c /= 1.0 + max(c.r, max(c.g, c.b)); return vec3(dot(c, vec3(0.25, 0.5, 0.25)), dot(c, vec3(0.5, 0.0, -0.5)), dot(c, vec3(-0.25, 0.5, -0.25))); }
      vec3 dec(vec3 c){ c = vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); return max(c, 0.0) / max(1.0 - max(c.r, max(c.g, c.b)), 0.02); }
      vec2 uvOf(mat4 m, vec3 w){ vec4 c = m * vec4(w, 1.0); return c.xy / c.w * 0.5 + 0.5; }
      vec3 old(vec2 uv){ // sharp lookup (Catmull-Rom in five reads)
        vec2 p = uv / uPx, c = floor(p - 0.5) + 0.5, f = p - c, w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w12 = w1 + w2;
        vec2 a = (c - 1.0) * uPx, b = (c + w2 / w12) * uPx, d = (c + 2.0) * uPx; vec4 s = vec4(texture2D(tOld, b).rgb, 1.0) * w12.x * w12.y + vec4(texture2D(tOld, vec2(b.x, a.y)).rgb, 1.0) * w12.x * w0.y + vec4(texture2D(tOld, vec2(a.x, b.y)).rgb, 1.0) * w0.x * w12.y + vec4(texture2D(tOld, vec2(d.x, b.y)).rgb, 1.0) * w3.x * w12.y + vec4(texture2D(tOld, vec2(b.x, d.y)).rgb, 1.0) * w12.x * w3.y; return max(s.rgb / s.a, 0.0);
      }
      void main(){
        // the frame is smaller than the screen: find the drawn points around this pixel and weigh them by how close they are
        vec2 base = floor(vUv / uIn - uJit) + 0.5, off = base + uJit - vUv / uIn, mid = base * uIn; vec3 one = enc(texture2D(tNow, mid).rgb), m = one, q = one * one; float sure = exp(-2.3 * dot(off, off)), sum = sure, dep = texture2D(tDepth, mid).x; vec3 now = one * sure; vec2 at = mid;
        for (int i = 0; i < 8; i++) { vec2 o = i < 3 ? vec2(float(i) - 1.0, -1.0) : i < 5 ? vec2(float(i - 3) * 2.0 - 1.0, 0.0) : vec2(float(i) - 6.0, 1.0); vec2 p = mid + o * uIn, e2 = off + o; vec3 c = enc(texture2D(tNow, p).rgb); float g = exp(-2.3 * dot(e2, e2)); now += c * g; sum += g; m += c; q += c * c; if (i == 0 || i == 2 || i == 5 || i == 7) { float e = texture2D(tDepth, p).x; if (e < dep) { dep = e; at = p; } } }
        now /= sum; m /= 9.0; vec3 dev = sqrt(max(q / 9.0 - m * m, 0.0)) * 1.15 + 0.002;
        vec4 w = uInv * vec4(at * 2.0 - 1.0, dep * 2.0 - 1.0, 1.0); w.xyz /= w.w; vec3 before = w.xyz - uMove * (1.0 - smoothstep(0.35, 0.6, distance(w.xyz, uBird)));
        vec2 go = uvOf(uPrev, before) - uvOf(uCur, w.xyz), src = vUv + go; vec3 h = enc(old(src)), v = (h - m) / dev; float far = max(abs(v.x), max(abs(v.y), abs(v.z))); if (far > 1.0) h = m + (h - m) / far;
        float k = mix(0.085, 0.20, smoothstep(1.0, 24.0, length(go / uPx))) * (0.35 + 0.9 * sure); if (uFresh > 0.5 || src.x < 0.0 || src.y < 0.0 || src.x > 1.0 || src.y > 1.0) k = 1.0;
        gl_FragColor = vec4(dec(mix(h, now, k)), 1.0);
      }`, { tNow: { value: null }, tOld: { value: null }, tDepth: { value: null }, uInv: { value: new THREE.Matrix4() }, uCur: { value: new THREE.Matrix4() }, uPrev: { value: new THREE.Matrix4() }, uBird: { value: new THREE.Vector3() }, uMove: { value: new THREE.Vector3() }, uPx: { value: new THREE.Vector2() }, uIn: { value: new THREE.Vector2() }, uJit: { value: new THREE.Vector2() }, uFresh: { value: 1 } });
    this.focus = new THREE.Vector3(); this.wasAt = new THREE.Vector3(); this.wasBird = new THREE.Vector3(); this.fresh = true;
    this.final = pass(`
      uniform sampler2D tFrame, tGlow, tShaft; uniform vec2 uRes;
      uniform float uUnder, uTime, uDark, uFade, uWarm, uLevel; uniform vec4 uLens; uniform mat4 uInv; uniform vec3 uCam; ${LINE} varying vec2 vUv;
      float rnd(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      vec3 aces(vec3 x){ return clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      vec3 tap(vec2 p){ return min(texture2D(tFrame, p).rgb, vec3(8.0)); }
      void main(){
        vec2 uv = vUv, px = 1.0 / uRes; float side = 1.0;
        if (uLens.w > 0.5) { vec4 w = uInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); side = overLine(normalize(w.xyz / w.w - uCam), uCam); uv.y += (side > 0.0 ? 1.0 : -1.0) * 0.012 * exp(-abs(side) * 160.0); } // the skin of the water bends what is next to it
        if (uUnder > 0.5) uv += vec2(sin(uv.y * 14.0 + uTime * 1.6), cos(uv.x * 11.0 + uTime * 1.3)) * 0.0010;
        vec3 c = tap(uv), n = tap(uv + vec2(0.0, px.y)), s = tap(uv - vec2(0.0, px.y)), e1 = tap(uv + vec2(px.x, 0.0)), w = tap(uv - vec2(px.x, 0.0));
        vec3 lo = min(c, min(min(n, s), min(e1, w))), hi = max(c, max(max(n, s), max(e1, w))); // sharpen, but never past the brightest or darkest neighbour
        c = clamp(c + (c * 4.0 - n - s - e1 - w) * 0.24, lo, hi);
        c += texture2D(tGlow, uv).rgb * 0.30 + texture2D(tShaft, uv).rgb;
        c *= mix(vec3(1.0), vec3(1.06, 1.0, 0.90), uWarm);
        if (uLens.w > 0.5) { c *= mix(vec3(0.74, 1.0, 0.97), vec3(1.0), step(0.0, side)); c = mix(c, c * 0.22 + vec3(0.006, 0.020, 0.020), 0.86 * exp(-pow(side / 0.0052, 2.0))); c += vec3(0.30, 0.36, 0.34) * uLens.w * exp(-pow((side - 0.0085) / 0.0022, 2.0)) * 0.55; }
        c = aces(c * 0.92);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.20);
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.40); c += (1.0 - l) * vec3(-0.004, 0.004, 0.007);
        vec2 e = vUv - 0.5; c *= 1.0 - dot(e, e) * mix(0.55, 1.0, uUnder); c *= 1.0 - smoothstep(0.02, 0.35, dot(e, e)) * uDark; c *= 1.0 - uFade;
        c = pow(max(c, 0.0), vec3(1.0 / 2.2)); c += (rnd(gl_FragCoord.xy + fract(uTime) * 91.0) - 0.5) * 0.005;
        gl_FragColor = vec4(c, 1.0);
      }`, { tFrame: { value: null }, tGlow: { value: null }, tShaft: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uUnder: U.uUnder, uTime: U.uTime, uLevel: U.uLevel, uLens: U.uLens, uInv: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uDark: { value: 0 }, uFade: { value: 0 }, uWarm: { value: 0.5 } });
    this.setQuality(quality);
  }

  setQuality(name) {
    this.quality = name; const q = this.q = this.device.touch ? { ...QUALITY[name], samples: 0, ...(APP && !this.device.weak ? { scale: APP_SCALE[name] } : {}) } : QUALITY[name]; // on a phone the frames before smooth the edges well enough, and the time buys more dots
    this.fit();
  }

  fit() {
    const w = window.innerWidth, h = window.innerHeight;
    const most = this.device.touch ? this.device.weak ? 1.35e6 : 2.1e6 : 3.3e6, fine = APP && !this.device.weak, full = Math.min(window.devicePixelRatio || 1, fine ? 2.5 : 2, Math.sqrt(most / Math.max(w * h, 1))); // the canvas keeps one size; only the picture behind it changes
    if (this.cw !== w || this.ch !== h || this.cr !== full) { this.cw = w; this.ch = h; this.cr = full; this.renderer.setPixelRatio(full); this.renderer.setSize(w, h, false); } const k = fine ? Math.min(full, 2 * this.q.scale) : full * Math.min(1, this.q.scale * Math.max(1, 1.25 / full)); this.resize(w * k, h * k); // small screens keep more of their pixels
  }

  resize(w, h) {
    const W = Math.max(2, Math.round(w)), H = Math.max(2, Math.round(h)), half = { type: THREE.HalfFloatType }, slim = this.renderer.extensions.has('EXT_color_buffer_float') ? { ...half, format: 'RGB', internalFormat: 'R11F_G11F_B10F' } : half; // slim: half the memory to move, for the pictures that are blurred or rippled anyway
    for (const k of ['sceneRT', 'mirrorRT', 'frameRT', 'softRT', 'tmpRT', 'glowRT', 'shaftRT', 'shadeRT', 'calmRT']) if (this[k]) { if (this[k].depthTexture) this[k].depthTexture.dispose(); this[k].dispose(); }
    this.sceneRT = new THREE.WebGLRenderTarget(W, H, { ...half, samples: this.q.samples, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
    this.frameRT = new THREE.WebGLRenderTarget(W, H, { ...half, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
    this.mirrorRT = new THREE.WebGLRenderTarget(Math.ceil(W * this.q.mirror), Math.ceil(H * this.q.mirror), { ...slim, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    for (const k of ['shadeRT', 'calmRT']) this[k] = new THREE.WebGLRenderTarget(Math.ceil(W / 2), Math.ceil(H / 2), { type: THREE.HalfFloatType, format: THREE.RGFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
    const qw = Math.ceil(W / 4), qh = Math.ceil(H / 4);
    for (const k of ['softRT', 'tmpRT', 'glowRT', 'shaftRT']) this[k] = new THREE.WebGLRenderTarget(qw, qh, { ...slim, depthBuffer: false });
    this.lastMirror = null; const s = this.renderer.getDrawingBufferSize(new THREE.Vector2()); this.W = W; this.H = H; this.outW = s.x; this.outH = s.y; this.steady.uniforms.uIn.value.set(1 / W, 1 / H); this.steady.uniforms.uPx.value.set(1 / s.x, 1 / s.y); this.final.uniforms.uRes.value.copy(s);
  }

  draw(mat, target) { this.quad.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.quadScene, this.quadCam); }

  // Camera flipped through the river's surface, with its near plane laid on the water so nothing below leaks in.
  mirror() {
    const c = this.camera, m = this.mirrorCam, dir = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(c.quaternion);
    const L = U.uLevel.value; m.position.set(c.position.x, 2 * L - c.position.y, c.position.z);
    m.up.set(up.x, -up.y, up.z);
    m.lookAt(m.position.x + dir.x, m.position.y - dir.y, m.position.z + dir.z);
    m.near = c.near; m.far = c.far; m.updateMatrixWorld(); m.projectionMatrix.copy(c.projectionMatrix);
    this.water.uniforms.uMirror.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.03 - L).applyMatrix4(m.matrixWorldInverse), P = m.projectionMatrix.elements;
    const cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
    const q = new THREE.Vector4((Math.sign(cp.x) + P[8]) / P[0], (Math.sign(cp.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]);
    cp.multiplyScalar(2 / cp.dot(q)); P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w;
    m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
  }

  render(warm) {
    const r = this.renderer, cam = this.camera, under = U.uUnder.value > 0.5;
    r.info.reset(); cam.updateMatrixWorld(); for (const o of this.scene.children) if (o.visible || o.userData.always) o.updateMatrixWorld(); const st = this.steady.uniforms, P = cam.projectionMatrix, jump = cam.position.distanceToSquared(this.wasAt) > 16;
    // The mirror picture is laid on the water by the place it was taken from, so below the best quality every second one is enough, unless the view swings round.
    const e = cam.matrixWorld.elements, L = this.lastMirror, swing = L ? 1 - (e[8] * L.x + e[9] * L.y + e[10] * L.z) : 1, reflect = !under && (this.quality === 'high' || jump || swing > 0.002 || this.n % 2 === 0); if (reflect) { this.mirror(); this.lastMirror = (L || new THREE.Vector3()).set(e[8], e[9], e[10]); }
    st.uPrev.value.copy(st.uCur.value); st.uCur.value.multiplyMatrices(P, cam.matrixWorldInverse); const halton = (i, b) => { let f = 1, v = 0; while (i > 0) { f /= b; v += f * (i % b); i = Math.floor(i / b); } return v - 0.5; }, step = (this.n || 0) % 16 + 1, p8 = P.elements[8], p9 = P.elements[9]; U.uDither.value = step * 0.618034 % 1;
    st.uJit.value.set(halton(step, 2), halton(step, 3)); P.elements[8] += st.uJit.value.x * 2 / this.W; P.elements[9] += st.uJit.value.y * 2 / this.H; cam.projectionMatrixInverse.copy(P).invert(); st.uInv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
    // 1
    this.n = (this.n || 0) + 1; r.shadowMap.autoUpdate = this.n % 2 === 0; // every other frame is enough, and never the one that draws the mirror
    if (this.n < 3) r.shadowMap.autoUpdate = true; const world = () => { cam.layers.set(0); cam.layers.enable(2); cam.layers.enable(3); }; world();
    r.setRenderTarget(this.sceneRT); r.clear(); r.render(this.scene, cam);
    r.shadowMap.autoUpdate = false;
    // 2 (layer 2, the small plants, is left out; layer 3, the detailed ones, is swapped for the simple ones in layer 4)
    const lens = U.uLens.value.w; if (reflect) { U.uLens.value.w = 0; this.mirrorCam.layers.set(0); this.mirrorCam.layers.enable(4); r.setRenderTarget(this.mirrorRT); r.clear(); r.render(this.scene, this.mirrorCam); U.uLens.value.w = lens; }
    // 3
    this.shadeOn.value = this.q.shade && !this.plain ? 1 : 0; const hw = this.shadeRT.width, hh = this.shadeRT.height;
    if (this.shadeOn.value) {
      const u = this.shade.uniforms, e = P.elements; this.clip.value.set(cam.near, cam.far); u.tDepth.value = this.sceneRT.depthTexture; u.uProj.value.set(1 / e[0], 1 / e[5], e[8], e[9]); u.uPx.value.set(1 / this.W, 1 / this.H); u.uScale.value = e[5] * 0.5; u.uTaps.value = this.q.shade; u.uTurn.value = step * 0.618034 % 1; this.draw(this.shade, this.shadeRT);
      const c = this.calm.uniforms; c.t.value = this.shadeRT.texture; c.dir.value.set(1 / hw, 0); this.draw(this.calm, this.calmRT); c.t.value = this.calmRT.texture; c.dir.value.set(0, 1 / hh); this.draw(this.calm, this.shadeRT);
    }
    this.copy.uniforms.tShade.value = this.shadeRT.texture; this.copy.uniforms.uHalf.value.set(1 / hw, 1 / hh); this.copy.uniforms.uGone.value.set(...(under ? [2, 8] : [28, 65])); // haze swallows it, much sooner under water
    // 4
    const wu = this.water.uniforms;
    wu.tScene.value = this.sceneRT.texture; wu.tDepth.value = this.sceneRT.depthTexture; wu.tRefl.value = this.mirrorRT.texture; wu.uNear.value = cam.near; wu.uFar.value = cam.far;
    this.copy.uniforms.t.value = this.sceneRT.texture; this.copy.uniforms.d.value = this.sceneRT.depthTexture; this.draw(this.copy, this.frameRT);
    cam.layers.set(1); r.render(this.scene, cam); world();
    P.elements[8] = p8; P.elements[9] = p9; cam.projectionMatrixInverse.copy(P).invert();
    for (const k of ['newRT', 'oldRT']) if (!this[k] || this[k].width !== this.outW || this[k].height !== this.outH) { if (this[k]) this[k].dispose(); this[k] = new THREE.WebGLRenderTarget(this.outW, this.outH, { type: THREE.HalfFloatType, depthBuffer: false }); this.fresh = true; } [this.newRT, this.oldRT] = [this.oldRT, this.newRT]; st.tNow.value = this.frameRT.texture; st.tOld.value = this.oldRT.texture; st.tDepth.value = this.frameRT.depthTexture; st.uBird.value.copy(this.focus); st.uMove.value.subVectors(this.focus, this.wasBird); if (st.uMove.value.lengthSq() > 9) st.uMove.value.set(0, 0, 0); st.uFresh.value = this.fresh || jump || this.under !== under || this.split !== lens || this.fade > 0 ? 1 : 0; this.draw(this.steady, this.newRT); this.fresh = false; this.under = under; this.split = lens; this.final.uniforms.uInv.value.copy(st.uCur.value).invert(); this.final.uniforms.uCam.value.copy(cam.position); this.wasAt.copy(cam.position); this.wasBird.copy(this.focus);
    // 5
    const b = this.blur.uniforms, tx = 1 / this.softRT.width, ty = 1 / this.softRT.height;
    const blur = (src, dst, x, y, cut = 0) => { b.t.value = src.texture; b.dir.value.set(x, y); b.cut.value = cut; this.draw(this.blur, dst); };
    blur(this.newRT, this.tmpRT, tx * 0.6, 0); blur(this.tmpRT, this.softRT, 0, ty * 0.6);
    blur(this.softRT, this.tmpRT, tx * 2.4, 0, 0.75); blur(this.tmpRT, this.glowRT, 0, ty * 2.4);
    const s = new THREE.Vector3().copy(U.uSunDir.value).multiplyScalar(500).add(cam.position).project(cam), su = this.shafts.uniforms;
    const facing = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).dot(U.uSunDir.value);
    su.t.value = this.softRT.texture; su.d.value = this.frameRT.depthTexture; su.sun.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5); su.on.value = under ? 0 : Math.max(0, facing - 0.25) * 0.24 * U.uDay.value;
    this.draw(this.shafts, this.shaftRT);
    // 7
    const f = this.final.uniforms;
    f.tFrame.value = this.newRT.texture; f.tGlow.value = this.glowRT.texture; f.tShaft.value = this.shaftRT.texture; f.uWarm.value = under ? 0 : warm; f.uFade.value = this.fade;
    this.draw(this.final, null);
  }
}
