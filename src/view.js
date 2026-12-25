// Three ways to see: 1 the river ahead and nothing else, 2 through the bird's eyes with its bill in front, 3 the
// whole bird from behind (updateCamera in main.js). The first two share one steady camera between the eyes: it
// follows where the bird is going, not every wing beat. The bill you see is a copy, held still before the lens.
import * as THREE from 'three';
import { approach, clamp, lerp, turnTo } from './util.js';
import { terrainH } from './world.js';

export const VIEWS = ['front', 'beak', 'bird'];
export const VIEW_TOLD = { front: 'View 1 · only the river ahead', beak: 'View 2 · through the bird’s eyes', bird: 'View 3 · the whole bird' };
const SIZE = 2.1, EYE = [0, 0.128, 0.166]; // the copy is bigger and further off, or the lens would cut through it; where the eye is, seen from the bird

export class Eyes {
  constructor(scene, look) {
    this.g = new THREE.Group(); this.g.visible = false; this.g.scale.setScalar(SIZE); scene.add(this.g); this.in = new THREE.Group(); this.in.position.set(-EYE[0], -EYE[1], -EYE[2]); this.g.add(this.in); this.src = look; this.up = 0.09; this.lag = 0; this.turn = new THREE.Quaternion(); this.about = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
    const copy = (m) => { const c = new THREE.Mesh(m.geometry, m.material); c.frustumCulled = false; return c; }; this.jaw = new THREE.Group(); this.jaw.position.copy(look.jaw.position); this.jaw.add(copy(look.lower)); this.slot = new THREE.Group(); this.slot.position.copy(look.beakSlot.position); this.slot.position.y -= 0.012; this.slot.position.z += 0.02; this.in.add(copy(look.upper), this.jaw, this.slot); this.fish = null;
  }
  // puts the camera between the eyes; returns the field of view
  camera(raw, game) {
    const b = game.bird, cam = game.camera, L = game.look, V = THREE.Vector3, sat = b.perched, still = sat || b.speed < 1.5, surf = game.water.heightAt(b.pos.x, b.pos.z);
    if (L.on) { const q = 1 - Math.exp(-20 * raw); b.yaw += turnTo(b.yaw, L.yaw) * (b.walking ? 0 : 1 - Math.exp(-10 * raw)); game.camYaw += turnTo(game.camYaw, L.yaw) * q; game.camPitch += (L.pitch - game.camPitch) * q; }
    else { const pitch = still ? -0.05 : clamp(Math.atan2(b.vel.y * lerp(0.7, 1, game.camDip), Math.max(b.hSpeed, 2)), -1.35, 1.2); game.camYaw += turnTo(game.camYaw, b.yaw) * (1 - Math.exp(-15 * raw)); game.camPitch += (pitch - game.camPitch) * (1 - Math.exp(-lerp(6, 9, game.camDive) * raw)); }
    this.up = approach(this.up, sat ? 0.17 : 0.09, 6, raw); const f = Math.cos(game.camPitch), p = cam.position.set(b.pos.x + Math.sin(game.camYaw) * 0.04, b.pos.y + this.up, b.pos.z + Math.cos(game.camYaw) * 0.04);
    if (!sat) game.world.solid.push(p, 0.17, game.world.solid.wide); if (game.water.over(p.x, p.z) && b.time - b.lastTransition > 0.15) p.y = b.inWater ? Math.min(p.y, surf - 0.13) : Math.max(p.y, surf + 0.13); p.y = Math.max(p.y, terrainH(p.x, p.z) + 0.16);
    cam.up.set(0, 1, 0); cam.lookAt(new V(p.x + Math.sin(game.camYaw) * f, p.y + Math.sin(game.camPitch), p.z + Math.cos(game.camYaw) * f)); cam.rotateZ(-b.roll * 0.32);
    return lerp(lerp(78, 86, clamp((b.speed - 7) / 14, 0, 1)), 92, game.camDive);
  }
  // after the camera has found its place
  show(on, raw, game) {
    this.g.visible = on; if (!on) return; const b = game.bird, cam = game.camera; this.lag = approach(this.lag, b.steer || 0, 7, raw); this.g.position.copy(cam.position); const beat = b.perched ? 0 : Math.sin(b.lastFlap * 14) * Math.exp(-b.lastFlap * 6) * 0.02;
    this.g.quaternion.copy(cam.quaternion).multiply(this.about).multiply(this.turn.setFromEuler(new THREE.Euler(beat, -this.lag * 0.07, this.lag * 0.10, 'YXZ'))); this.jaw.rotation.x = this.src.jaw.rotation.x;
    const m = b.fishMesh; if ((this.fish && this.fish.of) !== m) { if (this.fish) this.slot.remove(this.fish); this.fish = null; if (m) { this.fish = m.clone(); this.fish.of = m; this.slot.add(this.fish); } }
    if (this.fish) { this.fish.position.copy(m.position); this.fish.rotation.copy(m.rotation); this.fish.scale.copy(m.scale).multiplyScalar(0.62); }
  }
}
