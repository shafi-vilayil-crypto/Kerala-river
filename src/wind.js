// The air a fast bird meets: thin pale streaks that rush past it, straight against the way it falls.
// Everything moves in the shader; the game only says where the bird is, how it flies and how hard.
import * as THREE from 'three';
import { U } from './materials.js';

const N = 90;
export class Wind {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(), seed = new Float32Array(N * 4); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
    for (let i = 0; i < N * 4; i++) seed[i] = Math.random(); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = N;
    this.u = { uSkyBot: U.uSkyBot, uSunCol: U.uSunCol, uAt: { value: new THREE.Vector3() }, uWay: { value: new THREE.Vector3(0, -1, 0) }, uRun: { value: 0 }, uK: { value: 0 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `
      attribute vec4 aSeed; uniform vec3 uAt, uWay; uniform float uRun, uK; varying vec2 vQ; varying float vA;
      void main(){
        vec3 s = normalize(cross(uWay, abs(uWay.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0))), t = cross(uWay, s); float a = aSeed.x * 6.2832, close = step(aSeed.w, 0.35), go = fract(aSeed.z - uRun / 9.0);
        float along = mix(4.0, -5.0, go) * mix(1.0, 0.28, close), r = mix(0.35 + aSeed.y * aSeed.y * 2.6, 0.10 + 0.05 * aSeed.y + 0.05 * max(-along, 0.0), close); // some slide along the body itself
        float len = mix(0.9, 0.35, close) * (0.5 + aSeed.w) * uK; vec3 c = uAt + (s * cos(a) + t * sin(a)) * r + uWay * (along - position.y * len);
        vec3 side = normalize(cross(uWay, cameraPosition - c)); float d = distance(c, cameraPosition); c += side * position.x * mix(0.0045, 0.0022, close) * (0.6 + 0.3 * d);
        vQ = position.xy; vA = uK * smoothstep(0.0, 0.18, go) * smoothstep(1.0, 0.7, go) * smoothstep(0.35, 1.0, d) * mix(0.30, 0.42, close); gl_Position = projectionMatrix * viewMatrix * vec4(c, 1.0);
      }`, fragmentShader: `
      uniform vec3 uSkyBot, uSunCol; varying vec2 vQ; varying float vA;
      void main(){ float a = vA * (1.0 - vQ.x * vQ.x) * sin(3.1416 * vQ.y); gl_FragColor = vec4(uSkyBot * 0.8 + uSunCol * 0.45 + 0.05, a); }` }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 12; this.mesh.layers.set(1); scene.add(this.mesh);
  }
  update(dt, bird, under) {
    const k = under || bird.inWater || bird.perched ? 0 : Math.max(bird.stoop, Math.min(1, Math.max(0, (bird.speed - 17) / 14)) * 0.7); this.u.uK.value = k; this.mesh.visible = k > 0.03; if (!this.mesh.visible) return;
    this.u.uAt.value.copy(bird.pos); this.u.uWay.value.copy(bird.vel).normalize(); this.u.uRun.value = (this.u.uRun.value + bird.speed * 0.8 * dt) % 9;
  }
}
