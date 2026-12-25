// A year on the river: four seasons, and each one tells another story. The monsoon (the nest, the eggs, the flood) is
// in story.js; this file has the other three, and what a bird can be asked to do in them. All of it is true to how
// kingfishers live, or nearly: they do teach by dropping fish on the water, and they do send their young away.
//
// kind   what counts towards `need`
//   find    fly close to somebody who is calling            sit    sit on a marked perch and call
//   gates   fly through rings of light, one after another   drop   let a fish go beside somebody
//   feed    points of fish brought to the nest              haul   take something here, put it down there
//   fly     stay beside a flock in the air
import * as THREE from 'three';
import { TAU, clamp, approach, smoothstep } from './util.js';
import { U, surface } from './materials.js';
import { CONFIG } from './config.js';
import { channelCenter, channelHalf, cleared, gorge } from './river.js';
import { terrainH, merge } from './world.js';
import { MANGROVES } from './scenery.js';
import { canoe } from './shore.js';
import { Rail } from './perches.js';
import { Wader } from './waders.js';
import { TASK_POINTS, BLOOM, zoneOf } from './rules.js';

export const TALES = [
  { id: 'monsoon', name: 'The monsoon', local: 'കാലവർഷം', over: '', next: '' },
  { id: 'after', name: 'After the rain', local: 'ഓണക്കാലം', open: 'The river is clear and full, and the light is golden. Your young can fly, but they know nothing at all.', over: 'Three young kingfishers have rivers of their own', stages: [
    { id: 'seek', kind: 'find', who: 'young', need: 3, unit: 'found', name: 'Where did they go?', tell: 'The flood scattered your three young along the river. Listen for their calls, and fly close to each of them.', done: 'All three are found' },
    { id: 'school', kind: 'gates', young: 'here', need: 7, unit: 'rings', name: 'Flying school', tell: 'A young one flies behind you. Lead it through the rings of light, low over the water and between the rocks. Not too fast!', done: 'They fly like arrows. Nearly' },
    { id: 'fetch', kind: 'drop', who: 'young', need: 4, unit: 'lessons', name: 'The first catch', tell: 'This is how real kingfishers teach: catch a fish, let it go on the water in front of the young one, and let it dive.', done: 'They can fish' },
    { id: 'feast', kind: 'feed', need: 24, unit: 'points', whom: 'the young', name: 'One last feast', tell: 'They have never eaten so much as now. Bring home 24 points of fish, all of you together.', done: 'Nobody is hungry' },
    { id: 'part', kind: 'sit', young: 'nest', need: 3, unit: 'settled', name: 'A river of their own', tell: 'Every kingfisher needs its own stretch of water. Meet a young one at the nest, lead it to its new perch, and sit there with it one last time.', done: 'They are on their own' }] },
  { id: 'mist', name: 'The misty months', local: 'മഞ്ഞുകാലം', open: 'Cool mornings, and the river smokes. Birds from the far north are passing through.', over: 'The cranes are on their way home', stages: [
    { id: 'claim', kind: 'sit', need: 5, unit: 'perches', name: 'This river is taken', tell: 'Strangers come looking for a home in the cool months. Sit on the marked perches and call, so that everybody knows whose river this is.', done: 'The whole river has heard you' },
    { id: 'guest', kind: 'drop', who: 'crane', need: 4, unit: 'meals', name: 'The lost crane', tell: 'A crane fell behind its flock in the mist, too tired to fly on. Catch fish, and let them go beside it.', done: 'The crane can stand tall again' },
    { id: 'voices', kind: 'find', who: 'crane', shy: true, need: 3, unit: 'found', name: 'Voices in the mist', tell: 'Others of its flock are lost too. You will see where they are only while they call. Fly towards the voice.', done: 'The flock is together' },
    { id: 'sun', kind: 'gates', need: 9, unit: 'lights', name: 'Race the sun', tell: 'The mist hides the way north. Fly from light to light up the river and through the gorge, and it will open behind you.', done: 'The sky is open' },
    { id: 'vee', kind: 'fly', need: 8, unit: 'long breaths', name: 'Fly with the cranes', tell: 'They are leaving. Climb up and fly beside them, wing to wing, until they are sure of the way.', done: 'They are gone' }] },
  { id: 'dry', name: 'The dry months', local: 'വേനൽക്കാലം', open: 'No rain for weeks. The river draws back from its banks, and the konna trees stand in yellow flower.', over: 'The first rain is here, and the river breathes', stages: [
    { id: 'rescue', kind: 'haul', what: 'fish', need: 6, unit: 'saved', name: 'The river is shrinking', tell: 'Fish lie gasping in the last shallows along the edge. Fly slowly over one to take it, and let it go in deep water before it dries.', done: 'They swim again' },
    { id: 'wake', kind: 'sit', homes: true, need: 4, unit: 'houses', name: 'Wake the village', tell: 'Sand boats are digging away the river bed, and your nest bank could fall. Sit by the marked houses and call until people come out to look.', done: 'The sand boats are leaving' },
    { id: 'plant', kind: 'haul', what: 'seed', need: 5, unit: 'planted', name: 'Roots for the bank', tell: 'Mangrove roots hold a bank together. Take seedlings from the old mangroves and set them in the mud at the marks. They will still stand here next year.', done: 'The bank will hold' },
    { id: 'lean', kind: 'feed', need: 20, unit: 'points', whom: 'your mate', name: 'Lean days', tell: 'The water is low and warm, and the fish hide deep. Bring home 20 points of fish, and eat something yourself.', done: 'You came through the worst' },
    { id: 'storm', kind: 'gates', need: 10, unit: 'rings', name: 'The first rain', tell: 'Clouds from the sea! Fly up the river ahead of the rain, from ring to ring, all the way home.', done: 'Rain!' }] },
];

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h), W = CONFIG.world, bit = (i) => 1 << i, GASP = 32, RING = 2.7, TREES = 40;
const pickOne = (l, k) => l[Math.floor(k * l.length) % l.length];
// the same number for everybody, from the season, the stage and a count
export const dice = (n, stage, i) => { let t = Math.imul((n + 1) * 7919 + stage * 104729 + i * 1299709, 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), 1 | t); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// where the bank meets water of this depth, seen from the middle of the river
function shore(z, side, height) { const c = channelCenter(z), h = channelHalf(z); for (let d = h * 0.3; d < h + 6; d += 0.25) { const x = c + side * d; if (terrainH(x, z) > height) return V(x, height, z); } return V(c + side * h, height, z); }
// where the Realm's own mangroves stand: forty places, the same for every Realm
function grovePlaces() {
  const out = []; for (let i = 0, k = 0; out.length < TREES && k < 900; k++) { const z = (dice(77, 1, k) * 2 - 1) * (120 + i * 5), side = dice(77, 2, k) < 0.5 ? -1 : 1; if ((side < 0 && Math.abs(z) < W.wallZ + 8) || gorge(z) > 0.2 || cleared(0, side, z) || cleared(3, side, z) || MANGROVES.some((m) => m[1] === side && Math.abs(m[0] - z) < 7) || out.some((q) => q.distanceTo(V(q.x, q.y, z)) < 4 && q.side === side)) continue; const p = shore(z, side, -0.22); p.side = side; out.push(p); i++; }
  return out;
}
function saplingGeometry() { // a young mangrove: stilt roots, a thin stem, and leathery leaves in whorls
  const parts = [], rod = (a, b, r0, r1, col) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 6, 1); g.deleteAttribute('uv'); parts.push({ geo: g.toNonIndexed(), color: C(col), matrix: new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)) }); };
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + (i % 2) * 0.3, r = 0.24 + (i % 3) * 0.08, k = V(Math.cos(a) * r * 0.62, 0.27 + (i % 2) * 0.06, Math.sin(a) * r * 0.62); rod(V(0, 0.42 + (i % 3) * 0.05, 0), k, 0.014, 0.013, 0x6d5238); rod(k, V(Math.cos(a) * r, -0.12, Math.sin(a) * r), 0.013, 0.010, 0x5c4630); }
  rod(V(0, 0.3, 0), V(0.03, 1.0, 0.02), 0.022, 0.013, 0x6d5a40); const tips = [V(0.03, 1.0, 0.02)]; for (let i = 0; i < 6; i++) { const a = i * 2.4, y = 0.55 + i * 0.075, t = V(Math.cos(a) * 0.3, y + 0.2, Math.sin(a) * 0.3); rod(V(0.02, y, 0.01), t, 0.010, 0.006, 0x7a6a44); tips.push(t); }
  tips.forEach((t, j) => { for (let i = 0; i < 9; i++) { const a = i * 2.4 + j, g = new THREE.PlaneGeometry(1, 1, 2, 5), p = g.attributes.position; for (let q = 0; q < p.count; q++) { const u = p.getX(q) * 2, v = p.getY(q) + 0.5; p.setXYZ(q, u * 0.030 * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.85)), 0.7), 0.012 * Math.abs(u) - 0.03 * v * v, v * 0.13); } g.computeVertexNormals(); g.deleteAttribute('uv'); parts.push({ geo: g.toNonIndexed(), color: C([0x3f6b1c, 0x55821f, 0x2f5716][i % 3]), matrix: new THREE.Matrix4().compose(t, new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.55 + (i % 3) * 0.35, a, 0, 'YXZ')), V(1, 1, 1)) }); } });
  return merge(parts);
}
const COURSE = { school: [[-36, 1.2], [-92, 2.2], [-134, 1.3], [-172, 2.4], [-238, 1.2], [-312, 3.2], [-395, 2.2]], school2: [[42, 1.2], [104, 2.2], [160, 1.3], [222, 2.6], [282, 1.4], [330, 2.4], [404, 3.0]], sun: Array.from({ length: 9 }, (_, i) => [40 + i * 71, [1.6, 3.4, 2.2, 5, 2.6, 1.8, 4.2, 2.4, 6][i]]), storm: Array.from({ length: 10 }, (_, i) => [-596 + i * 62, [2, 4.5, 2.4, 1.4, 5.5, 2.2, 3.4, 1.5, 3, 2.4][i]]) };
const LESSON = ['It dives, misses, and pretends that was the plan', 'It comes up with a leaf, and is very proud of it', 'Got it! Upside down, but it got it', 'A clean dive and a clean catch. You did that'], MEAL = ['The crane swallows it whole and looks at you for more', 'It takes one careful step. That is a good sign', 'It bows. Cranes do that', 'It spreads its wings, and they hold'];
const DOORS = ['A window opens. “Who is shouting at this hour?”', 'A dog answers you. Then all the dogs do', 'An old man comes out, sees the boats, and puts down his tea', 'Half the village is on the bank now. The boats start to move'], KNOWN = ['One is found! It pretends it was never lost', 'The second one! It has been sitting very still, very bravely', 'All three! The last one was asleep'];
const SOLD = ['The first perch is yours', 'Somebody answered, far away, and flew off', 'Your call runs down the water', 'Even the crows look up', 'Now everybody knows'], BYE = ['It looks at the water, and then not at you any more. That is how it should be', 'It calls once. It sounds like you', 'The last one. The nest is quiet tonight'];

export class Tasks {
  constructor(game) {
    this.game = game; this.world = game.world; this.key = ''; this.at = []; this.t = 0; this.sitT = 0; this.flyT = 0; this.sites = this.world.perches.filter((p) => p.kind === 'branch' && !p.mate).map((p) => p.pos.clone()); this.taken = new Map(); this.flock = []; const scene = this.world.scene;
    // the ring: motes of light that drift in a loose circle
    const n = 150, pos = new Float32Array(n * 3), inf = new Float32Array(n * 3); for (let i = 0; i < n; i++) { inf[i * 3] = i / n * TAU + Math.random() * 0.05; inf[i * 3 + 1] = Math.random(); inf[i * 3 + 2] = 0.4 + Math.random() * 0.6; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('inf', new THREE.BufferAttribute(inf, 3));
    const mat = (k) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uPx: this.world.flyPx, uGlow: { value: k } }, vertexShader: `attribute vec3 inf; uniform float uTime, uPx; varying float vA; void main(){ float a = inf.x + uTime * 0.25, w = uTime * (0.6 + inf.y) + inf.y * 40.0, r = ${RING.toFixed(1)} + 0.16 * sin(w) + (inf.y - 0.5) * 0.35; vec4 m = modelViewMatrix * vec4(cos(a) * r, sin(a) * r, 0.25 * sin(w * 0.7), 1.0); gl_Position = projectionMatrix * m; gl_PointSize = clamp(uPx * 0.26 * inf.z / max(-m.z, 0.3), 4.0, 60.0); vA = inf.z * (0.55 + 0.45 * sin(w * 2.0)); }`, fragmentShader: 'uniform float uGlow, uDay; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0, k = smoothstep(1.0, 0.0, d); gl_FragColor = vec4((vec3(1.0, 0.62, 0.18) * k * k * 0.55 + vec3(4.6, 3.3, 1.5) * smoothstep(0.30, 0.04, d)) * vA * uGlow * (0.45 + 0.75 * uDay), 1.0); }' });
    this.rings = [1, 0.4].map((k) => { const p = new THREE.Points(g, mat(k)); p.frustumCulled = false; p.visible = false; p.renderOrder = 12; p.layers.set(1); scene.add(p); return p; });
  }
  get st() { return this.game.story.stage; }
  get sky() { return this.st.kind === 'fly'; } // the eagle leaves a flock of cranes alone
  has(i) { return !!((this.game.story.s.done || 0) & bit(i)); }

  // ---- where things are, worked out once for each step of a season
  open(p, r = 2.6) { return !this.world.solid.around(p, r).size && terrainH(p.x, p.z) < p.y - 1; }
  perchIn(z0, z1, k) { const l = this.sites.filter((p) => p.z > z0 && p.z < z1 && p.y > 0.9 && p.y < 9); return l.length ? pickOne(l, k).clone() : V(channelCenter((z0 + z1) / 2), 2, (z0 + z1) / 2); }
  places() {
    const { n, stage } = this.game.story.s, st = this.st, d = (i) => dice(n, stage + 20, i), lv = this.game.story.usual;
    if (st.kind === 'gates') {
      const line = COURSE[st.id === 'school' && n % 8 > 4 ? 'school2' : st.id]; return line.map(([z, y], i) => { const c = channelCenter(z), h = channelHalf(z) * (1 - 0.55 * gorge(z)); let p; for (let k = 0; k < 14; k++) { const off = (d(i * 20 + k) * 2 - 1) * h * 0.42; p = V(c + off, lv + y + (k > 9 ? 2 : 0), z); if (this.open(p)) break; } return p; });
    }
    if (st.who === 'crane') return st.kind === 'drop' ? [this.wading(d(0) < 0.5 ? 150 + d(1) * 40 : -210 - d(1) * 40, d(2) < 0.5 ? -1 : 1)] : [[-420, -180], [110, 300], [420, 620]].map(([a, b], i) => this.wading(a + (b - a) * d(i), d(i + 5) < 0.5 ? -1 : 1));
    if (st.kind === 'find') return [[-620, -300], [-280, -70], [80, 480]].map(([a, b], i) => this.perchIn(a, b, d(i)));
    if (st.id === 'fetch') return [this.perchIn(...(d(0) < 0.5 ? [-150, -28] : [28, 150]), d(1))];
    if (st.id === 'part') return [[-640, -400], [-330, -180], [380, 640]].map(([a, b], i) => this.perchIn(a, b, d(i)));
    if (st.id === 'claim') return [[-330, -190], [-180, -60], [40, 130], [140, 260], [270, 480]].map(([a, b], i) => this.perchIn(a, b, d(i)));
    if (st.homes) return this.houses();
    if (st.what === 'fish') return Array.from({ length: 10 }, (_, i) => { const side = i % 2 ? 1 : -1; let z = (d(i) * 2 - 1) * 60 + (i - 4.5) * 34; if (side < 0 && Math.abs(z) < W.wallZ + 6) z += z < 0 ? -36 : 36; return shore(z, side, lv - 0.05); });
    if (st.what === 'seed') { const G = this.groves || (this.groves = grovePlaces()), from = this.game.story.s.from || 0; return Array.from({ length: st.need }, (_, i) => G[(from + i) % G.length].clone()); }
    return [];
  }
  wading(z, side) { for (let k = 0; k < 12 && (BLOOM.includes(zoneOf(z)) || cleared(-1, side, z) || (side < 0 && Math.abs(z) < 34)); k++) z += z > 0 ? 17 : -17; const p = shore(z, side, this.game.story.usual - 0.3); p.side = side; return p; }
  houses() { // something to sit on by four of the houses
    const out = []; for (const [z, side] of [[-78, -1], [128, -1], [-112, 1], [-218, -1]]) { const x = channelCenter(z) + side * (channelHalf(z) + 7); let best = null, top = -1e9; for (const r of this.game.perches.fixed) { if (r.frame) continue; const d = Math.hypot(r.c.x - x, r.c.z - z); if (d > 13 || r.c.y < 2 || r.c.y > 11) continue; const w = r.c.y - d * 0.4; if (w > top) { top = w; best = r; } } out.push(best ? best.at(best.len / 2) : V(x, 4, z)); } return out;
  }

  // ---- what each step needs to be seen, made when it is first wanted
  begin() {
    const st = this.st, g = this.game; this.at = st.kind ? this.places() : []; this.sitT = this.flyT = 0; this.callT = 2; this.parked = this.met = null; this.taken.clear(); if (!g.story.lead) g.young.end(); if (this.crane) this.crane.group.visible = false; for (const c of this.flock) c.group.visible = false; for (const b of this.boats || []) b.visible = false; for (const m of this.stranded || []) m.visible = false; if (this.pods) this.pods.visible = false;
    if (st.what === 'fish' && !this.stranded) this.stranded = this.at.map((_, i) => { const k = ['manjakoori', 'varaal', 'karimeen'][i % 3], m = new THREE.Mesh(g.creatures.held[k], g.creatures.mat); m.userData.kind = k; m.castShadow = true; this.world.scene.add(m); return m; });
    if (st.what === 'seed' && !this.pods) { const pod = g.twigs.geo.seed, L = MANGROVES.flatMap(([z, side]) => Array.from({ length: 9 }, (_, i) => [z, side, i])), m = this.pods = new THREE.InstancedMesh(pod, g.twigs.mat, L.length), o = new THREE.Object3D(); L.forEach(([z, side, i], k) => { const x = channelCenter(z) + side * (channelHalf(z) - 2.5), u = i / 8; o.position.set(x - side * (0.6 + u * 3.6), 2.72 + u * 0.85 + (i % 2) * 0.05, z + 0.12 + u * 0.55 + (i % 3 - 1) * 0.1); o.rotation.set(Math.PI / 2 + 0.15 * (i % 3 - 1), i * 2.1, 0); o.scale.setScalar(1 + (i % 3) * 0.15); o.updateMatrix(); m.setMatrixAt(k, o.matrix); }); m.frustumCulled = false; this.world.scene.add(m); }
    if (st.homes && !this.boats) this.boats = [[-44, 0.12, 0.3], [-96, -0.2, -0.25], [108, -0.15, 0.2]].map(([z, k, ry]) => {
      const f = new THREE.Group(), parts = [], w = { rails: [], perches: [] }; canoe({ add: (geo, color, matrix) => parts.push({ geo, color: C(color), matrix }) }, w, 0, 0, 0, 0, 7.4); const heap = new THREE.SphereGeometry(1, 22, 10, 0, TAU, 0, Math.PI / 2), p = heap.attributes.position; for (let i = 0; i < p.count; i++) { const w = 1 - 0.25 * Math.abs(p.getZ(i)); p.setXYZ(i, p.getX(i) * 0.45 * w, 0.10 + Math.pow(p.getY(i), 1.3) * 0.40 + 0.018 * Math.sin(i * 7.1), p.getZ(i) * 2.0 - 0.4); } heap.computeVertexNormals(); parts.push({ geo: heap, color: C(0x86704e) }); const pole = new THREE.CylinderGeometry(0.022, 0.026, 4.2, 6); parts.push({ geo: pole, color: C(0xa88a52), matrix: new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.2, 0, 0.32)).setPosition(0.7, 0.2, 1.6) }); const pail = new THREE.CylinderGeometry(0.2, 0.14, 0.26, 14, 1, true); parts.push({ geo: pail, color: C(0x3c4a52), matrix: new THREE.Matrix4().setPosition(0.02, 0.28, 2.0) });
      for (const q of parts) q.geo.deleteAttribute('uv'); const m = new THREE.Mesh(merge(parts), surface({ vertexColors: true, detail: 0.5, scale: 3, bump: 0.012, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; f.add(m); f.position.set(channelCenter(z) + k * channelHalf(z), 0, z); f.rotation.y = ry; this.world.scene.add(f); this.world.solid.mover(f, 'boat'); for (const r of w.rails) this.world.rails.push(new Rail(r.p, { frame: f })); return f;
    });
    if (st.id === 'part' || st.id === 'fetch' || st.who === 'young') g.young.group.visible = false;
  }

  // ---- every frame
  update(dt) {
    const g = this.game, S = g.story, s = S.s, st = this.st, b = g.bird, lv = U.uLevel.value, play = g.state === 'play', key = `${s.n}.${s.tale}.${s.stage}`; this.t += dt; this.trees(s, lv);
    if (key !== this.key) { this.key = key; this.begin(); } this.rings[0].visible = this.rings[1].visible = false; if (!st.kind) return;
    const near = (i) => this.at[i].distanceTo(b.pos), left = this.at.map((_, i) => i).filter((i) => !this.has(i)), next = left.reduce((a, i) => (a < 0 || near(i) < near(a) ? i : a), -1);
    if (st.young) this.student(dt, st, left.length, lv, play);
    if (st.kind === 'gates') {
      [0, 1].forEach((k) => { const p = this.at[s.got + k], r = this.rings[k]; if (!p) return; const q = this.at[s.got + k + 1] || p, was = this.at[s.got + k - 1] || p, dir = Math.sign(q.z - was.z || 1); r.visible = Math.abs(p.z - g.camera.position.z) < 260; r.position.copy(p); r.rotation.y = dir > 0 ? 0 : Math.PI; });
      const p = this.at[s.got]; if (play && p && !b.perched && s.got !== this.flown && this.was && Math.abs(p.z - b.pos.z) < 8) { const a = this.was.z - p.z, c = b.pos.z - p.z; if (a * c <= 0 && Math.hypot(b.pos.x - p.x, b.pos.y - p.y) < RING) { if (st.young && g.young.lag > 15) { if (this.t > (this.slowT || 0)) { this.slowT = this.t + 5; g.toast('Slower! It cannot keep up', '#ffd27a'); } } else { this.flown = s.got; S.act('spot', this.word(s.got)); } } } if (s.got !== this.flown) this.flown = -1; this.was = (this.was || V()).copy(b.pos);
    }
    if (st.kind === 'find' || st.kind === 'drop') {
      const i = st.kind === 'drop' ? 0 : next, p = this.at[i]; if (p) {
        const d = near(i), with_ = this.met && this.met.until > this.t ? this.met : null; if (st.who === 'young') { if (with_) g.young.lead(dt, b, lv); else this.sits(g.young, p, dt, d); } else if (with_) this.stands(with_.p, dt, with_.p.distanceTo(b.pos)); else this.stands(p, dt, d); // the one just found stays with you for a while
        if ((this.callT -= dt) <= 0) { this.callT = st.shy ? 5.5 : 6 + dice(s.n, 9, Math.floor(this.t)) * 4; this.heardT = this.t + 2.2; const v = clamp(1 - d / 340, 0.05, 1); if (play && st.kind === 'find') this.cry(st.who, v); }
        if (st.kind === 'find' && play && d < 5.5 && !this.taken.has(i)) { this.taken.set(i, 1); S.act('spot', this.word(i)); }
      }
    }
    if (st.kind === 'sit' && next >= 0) {
      const p = this.at[next], ok = play && b.perched && b.perched.kind !== 'nest' && b.pos.distanceTo(p) < (st.homes ? 4 : 2.6), friend = st.young ? g.young.on && g.young.lag < 1.6 : true; if (!ok) this.sitT = 0; else if (friend && !this.taken.has(next)) { this.sitT += dt; g.quiet = 0; if (this.sitT > 1.4 && !this.sung) { this.sung = true; g.fx.whistle(1); } if (this.sitT > 2.6) { this.sung = false; this.taken.set(next, 1); g.fx.whistle(1.1); S.act('spot', this.word(next)); } } else if (!friend && this.t > (this.slowT || 0)) { this.slowT = this.t + 9; g.toast(g.young.on ? 'Wait for it…' : 'Nobody is with you. Meet a young one at the nest first', '#ffd27a'); }
    }
    if (st.what === 'fish') this.shallows(dt, lv, play); if (st.what === 'seed') this.seeds(play); if (st.kind === 'fly') this.fly(dt, s, lv, play);
    for (const f of (st.homes && this.boats) || []) { f.visible = Math.abs(f.position.z - g.camera.position.z) < 220; f.position.y = lv + 0.0 + Math.sin(this.t * 0.8 + f.position.z) * 0.02; f.rotation.z = Math.sin(this.t * 0.6 + f.position.z) * 0.015; }
    const c = b.carrying; if (c && c.rescue !== undefined && (c.gasp -= dt) <= 0) { b.dropFish(); g.toast('Too long out of the water. Quicker next time', '#ffb199'); g.fx.plop(); }
  }
  word(i) { const s = this.game.story.s; return { i, st: s.stage, tale: s.tale }; }
  cry(who, v) { const f = this.game.fx; if (who === 'crane') { f.tone(620, 0.16, 'triangle', 0.10 * v, 820); setTimeout(() => f.tone(780, 0.3, 'triangle', 0.11 * v, 560), 150); f.noise(0.3, 900, 2, 0.03 * v, 700); } else [0, 110, 230].forEach((t) => setTimeout(() => f.tone(4300, 0.08, 'sine', 0.075 * v, 5200), t)); }
  sits(y, p, dt, d) { const b = this.game.bird; y.group.visible = d < 220; if (!y.group.visible) return; y.time += dt; y.on = false; y.pos.set(p.x, p.y + 0.105, p.z); y.vel.set(0, 0, 0); y.perched = { kind: 'branch', at: p }; const to = Math.atan2(b.pos.x - p.x, b.pos.z - p.z); let q = to - y.yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); y.yaw += q * (1 - Math.exp(-2.5 * dt)); y.pitch = Math.sin(y.time * 9) * 0.10 * (d < 25 ? 1 : 0.3); y.lastFlap = 9; y.animate(dt, false, 0); y.sync(); }
  stands(p, dt, d) { const g = this.game; if (!this.crane) { this.crane = new Wader(this.world.scene, 'crane', p.z, p.side); } const c = this.crane; c.group.visible = d < 240; if (!c.group.visible) return; c.t += dt; c.state = 'stand'; c.vel.set(0, 0, 0); c.walking = 0; c.pos.set(p.x, Math.max(terrainH(p.x, p.z), U.uLevel.value - 0.5) + c.leg, p.z); if (d < 30) c.aim = Math.atan2(g.bird.pos.x - p.x, g.bird.pos.z - p.z); c.neck = this.bow > this.t ? 'look' : d < 14 ? 'up' : this.st.kind === 'drop' && !g.story.s.got ? 'rest' : Math.sin(c.t * 0.4) > 0 ? 'up' : 'rest'; c.show(dt, [g.bird], g); }
  // the young one that flies behind you
  student(dt, st, left, lv, play) {
    const g = this.game, y = g.young, b = g.bird, home = this.world.nest, atHome = Math.hypot(b.pos.x - home.x, b.pos.y - home.y, b.pos.z - home.z) < 12; if (!play && !y.on) return;
    if (!y.on) { if (st.young === 'here' ? !b.perched && !b.inWater : left && atHome) { if (st.young === 'here') { const f = b.forward; y.begin({ x: b.pos.x - f.x * 3, y: b.pos.y + 0.3, z: b.pos.z - f.z * 3 }); y.yaw = b.yaw; } else { y.begin(home); g.toast('A young one comes out and follows you. Fly gently!', '#ffe08a'); } g.fx.chirps(); this.parked = null; } else if (this.parked) this.sits(y, this.parked, dt, this.parked.distanceTo(b.pos)); else y.group.visible = false; return; }
    if (b.perched && b.perched.kind === 'nest') { y.end(); return; } if (!y.lead(dt, b, lv) && y.lag > 60) y.end();
  }

  // ---- fish left behind by the water
  shallows(dt, lv, play) {
    const g = this.game, b = g.bird, c = b.carrying; this.at.forEach((p, i) => {
      const m = this.stranded[i], gone = this.has(i) || this.taken.get(i) > this.t; m.visible = !gone && Math.abs(p.z - g.camera.position.z) < 120; if (!m.visible) return; const f = this.t * 1.7 + i * 2.3, kick = Math.max(0, Math.sin(f)) ** 6; m.position.set(p.x, Math.max(terrainH(p.x, p.z), lv - 0.03) + 0.045 + kick * 0.13, p.z); m.rotation.set(0, i * 1.7 + Math.sin(f * 0.5) * 0.5, 1.35 + kick * 0.8 * Math.sin(f * 9)); m.scale.setScalar(1.35);
      if (kick > 0.92 && Math.random() < 0.25) { g.water.splash(p.x, p.z, 0.12); g.particles.spray(p.x, lv + 0.02, p.z, 0.9, 3, 0.5); }
      if (play && !c && !b.swallow && !b.netted && !b.tucked && b.speed < 13 && b.pos.distanceTo(m.position) < 1.25) { this.taken.set(i, this.t + 45); g.creatures.give(b, m.userData.kind); Object.assign(b.carrying, { alive: 0, dry: true, rescue: i, gasp: GASP }); g.fx.catchFx(); g.toast('It is still breathing. Quick, to deep water!', '#b6f09c'); }
    });
  }
  deepNear(p) { // the closest water deep enough for a fish
    const lv = U.uLevel.value; let best = null, top = 1e9; for (let dz = -16; dz <= 16; dz += 4) { const z = clamp(p.z + dz, -640, 640), c = channelCenter(z), h = channelHalf(z); for (let k = -0.7; k <= 0.71; k += 0.1) { const x = c + h * k, d = Math.hypot(x - p.x, z - p.z); if (d < top && terrainH(x, z) < lv - 2.3) { top = d; best = V(x, lv + 0.3, z); } } } return best || V(channelCenter(p.z), lv + 0.3, p.z);
  }
  seeds(play) {
    const g = this.game, b = g.bird, c = b.carrying; this.pods.visible = true; if (!play || b.netted || b.inWater) return;
    if (!c && !b.swallow && b.speed < 14) { for (const [z, side] of MANGROVES) if (Math.abs(z - b.pos.z) < 5) { const p = this.source(z, side); if (p.distanceTo(b.pos) < 2.4 && this.t > (this.seedT || 0)) { this.seedT = this.t + 2; b.carry(g.twigs.held('seed'), { kind: 'seed', litter: true, stuff: true, name: 'seedling' }); g.fx.noise(0.1, 2400, 1.5, 0.1, 1200); g.toast('A mangrove seedling. Set it in the mud at a mark', '#b6f09c'); return; } } }
    if (c && c.kind === 'seed') this.at.forEach((p, i) => { if (!this.has(i) && !this.taken.has(i) && Math.hypot(p.x - b.pos.x, p.z - b.pos.z) < 1.9 && b.pos.y < p.y + 2.6 && b.speed < 13 && b.carrying === c) { this.taken.set(i, 1); b.dropFish(); g.fx.plop(); g.story.act('spot', this.word(i)); } });
  }
  source(z, side) { const x = channelCenter(z) + side * (channelHalf(z) - 2.5); return V(x - side * 2.4, 3.1, z + 0.4); }
  // the Realm's own mangroves, those of this year still small
  trees(s, lv) {
    const n = s.trees || 0, now = this.st.what === 'seed', young = now ? s.done || 0 : 0, key = `${n}.${young}.${now}`; if (key === this.grown) return; this.grown = key; if (!n && !young) { if (this.wood) this.wood.count = 0; return; }
    const G = this.groves || (this.groves = grovePlaces()); if (!this.wood) { this.wood = new THREE.InstancedMesh(saplingGeometry(), surface({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.55, detail: 0.3, scale: 14 }), TREES); this.wood.castShadow = this.wood.receiveShadow = true; this.wood.frustumCulled = false; this.world.scene.add(this.wood); }
    const o = new THREE.Object3D(), from = s.from || 0; let k = 0; G.forEach((p, i) => { const fresh = now && young & bit(i - from) && i >= from && i < from + 5; if (i >= (now ? Math.min(from, n) : n) && !fresh) return; const age = Math.floor((n - 1 - i) / 5); o.position.set(p.x, terrainH(p.x, p.z), p.z); o.rotation.set(0, i * 2.4, 0); o.scale.setScalar(fresh ? 0.75 : Math.min(1.1 + age * 0.55, 3)); o.updateMatrix(); this.wood.setMatrixAt(k++, o.matrix); }); this.wood.count = k; this.wood.instanceMatrix.needsUpdate = true;
  }
  // six cranes in a V, up and down the river. They follow the season's clock, so friends see them in the same place
  fly(dt, s, lv, play) {
    const g = this.game, b = g.bird; if (this.flock.length < 6 && (this.makeT = (this.makeT || 0) - dt) <= 0) { this.makeT = 0.25; const c = new Wader(this.world.scene, 'crane', 0, 1); c.state = 'fly'; c.pos.set(1e4, 0, 0); this.flock.push(c); }
    const L = 1120, path = (t) => { const u = ((t * 9.4 + 500) % (2 * L) + 2 * L) % (2 * L), z = (u < L ? u : 2 * L - u) - L / 2; return V(channelCenter(z) * 0.8 + channelCenter(clamp(z + 60, -690, 690)) * 0.2, lv + 10 + Math.sin(t * 0.21) * 1.6, z); }, p = path(s.t), q = path(s.t + 1), f = q.sub(p).setY(0).normalize(), sx = -f.z, sz = f.x; let d = 1e9;
    this.flock.forEach((c, i) => { const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1, t = V(p.x - f.x * row * 2.5 + sx * side * row * 1.9, p.y + Math.sin(this.t * 0.9 + i * 1.7) * 0.25 - row * 0.12, p.z - f.z * row * 2.5 + sz * side * row * 1.9); if (c.pos.distanceTo(t) > 60) c.pos.copy(t); const o = c.pos.clone(); c.pos.lerp(t, 1 - Math.exp(-2.2 * dt)); c.vel.copy(c.pos).sub(o).multiplyScalar(1 / Math.max(dt, 1e-3)); c.group.visible = c.pos.distanceTo(b.pos) < 330; c.aim = Math.atan2(c.vel.x, c.vel.z); c.neck = 'reach'; c.state = 'fly'; c.vel.y = clamp(c.vel.y, -1, 1); if (c.group.visible) c.show(dt, [b], g); d = Math.min(d, c.pos.distanceTo(b.pos)); });
    this.lead = this.flock[0]; this.beside = play && d < 6.5 && !b.perched && !b.inWater; if (!this.beside) return; this.flyT += dt; if ((this.honkT = (this.honkT || 2) - dt) <= 0) { this.honkT = 4 + Math.random() * 3; this.cry('crane', 0.5); } if (this.flyT > 5) { this.flyT = 0; g.story.act('spot', this.word(s.got)); }
  }

  // ---- a fish let go: true if it meant something here
  dropped(c, p, wet) {
    const st = this.st, g = this.game; if (c.rescue !== undefined) {
      if (!wet) { g.toast('Not here! It needs water', '#ffd27a'); return true; } if (terrainH(p.x, p.z) > U.uLevel.value - 1.8) { g.toast('Too shallow. It will lie dry again tomorrow', '#ffd27a'); return true; } if (st.what === 'fish') g.story.act('spot', this.word(c.rescue)); return true;
    }
    if (st.kind !== 'drop' || c.litter) return false; const q = this.at[0], d = Math.hypot(p.x - q.x, p.z - q.z); if (d > 7) return false; if (c.weak) { g.toast('A starved fish is no meal for anybody', '#ffd27a'); return true; } if (this.t < (this.dropT || 0)) return false; this.dropT = this.t + 2; g.story.act('spot', this.word(g.story.s.got)); return true;
  }
  // something was done, here or by a friend
  told(who, d, mine) {
    const g = this.game, st = this.st, s = g.story.s; if (d.st !== s.stage || d.tale !== s.tale) return; const name = mine ? '' : `${g.nameOf(who)}: `, i = clamp(d.i | 0, 0, 9), k = clamp(s.got, 0, 9), more = `. +${TASK_POINTS}`, say = (l, col = '#b6f09c') => g.toast(`${name}${l[Math.min(k, l.length - 1)]}${more}`, col);
    this.taken.set(i, st.what === 'fish' ? 1e9 : 1); const p = this.at[st.kind === 'drop' ? 0 : i] || g.bird.pos;
    if (st.kind === 'gates') { g.fx.fine(Math.min(s.got % 5, 4)); if (Math.abs(p.z - g.bird.pos.z) < 60) for (let q = 0; q < 14; q++) { const a = q / 14 * TAU; g.particles.drop(p.x + Math.cos(a) * 2, p.y + Math.sin(a) * 2, p.z, Math.cos(a) * 2, Math.sin(a) * 2 + 1, 0); } if (!mine) g.toast(`${g.nameOf(who)} flew the next ring${more}`, '#ffe08a'); return; }
    if (st.kind === 'fly') { g.fx.fine(2); if (mine) g.toast(`Wing to wing${more}`, '#ffe08a'); return; }
    if (st.kind === 'find') { if (mine) this.met = { p: p.clone(), until: this.t + 9 }; this.bow = this.t + 3; if (st.who === 'young') { if (mine) { g.young.on = true; g.young.group.visible = true; } g.fx.chirps(); say(KNOWN); } else { this.cry('crane', 0.8); say(['Here is one! It answers your call', 'Another! They have heard each other now', 'The last one. The mist is full of voices']); } return; }
    if (st.kind === 'drop') { const y = U.uLevel.value; if (st.who === 'young') { setTimeout(() => { g.water.splash(p.x + 1, p.z, 0.5); g.particles.spray(p.x + 1, y, p.z, 2.4, 14); if (p.distanceTo(g.bird.pos) < 40) g.fx.splashNear(0.8); g.fx.chirps(); }, 700); say(LESSON); } else { this.bow = this.t + 2.5; g.fx.gulp(); say(MEAL); } return; }
    if (st.id === 'claim') return say(SOLD, '#9be7ff'); if (st.homes) { g.fx.clack(); return say(DOORS, '#ffe08a'); }
    if (st.id === 'part') { if (mine) { this.parked = p.clone(); g.young.on = false; } g.fx.chirps(); return say(BYE, '#ffd9a0'); }
    if (st.what === 'fish') { g.fx.plop(); return say(['It swims off', 'Another one is safe', 'Straight down into the cool', 'It does not even look back', 'One more', 'The deep water is full of life again']); }
    if (st.what === 'seed') { g.fx.fine(3); return say(['The first root is in the ground', 'It stands, a little crooked', 'The mud holds it', 'One more and the bank is safe', 'A small forest, planted by birds']); }
  }
  // on the host: does it count?
  count(d) {
    const S = this.game.story, s = S.s, st = this.st; if (!st.kind || d.st !== s.stage || d.tale !== s.tale) return; const i = d.i | 0; if (st.kind === 'gates' ? i !== s.got : st.kind === 'find' || st.kind === 'sit' || st.kind === 'haul') { if (st.kind === 'gates' || i < 0 || i > 15 || this.has(i)) return; s.done = (s.done || 0) | bit(i); }
    if (st.what === 'seed') s.trees = Math.min(TREES, (s.trees || 0) + 1); if (++s.got >= st.need) S.next(); S.share(true);
  }

  // ---- for the panel and the markers
  tell() {
    const s = this.game.story.s, st = this.st, n = Math.min(s.got, st.need), out = { text: `${n} / ${st.need} ${st.unit}`, chip: `${n}/${st.need}`, full: n / st.need }, c = this.game.bird.carrying; if (c && c.gasp) { out.text = `It needs water: ${Math.ceil(c.gasp)} s`; out.warn = c.gasp < 12; } if (st.kind === 'fly' && this.beside) out.text = `Wing to wing · ${n} / ${st.need}`; return out;
  }
  points(b, pts) {
    const g = this.game, s = g.story.s, st = this.st, m = (p) => Math.round(p.distanceTo(b.pos)), add = (at, label, color = '#ffe08a', kind = 'bin') => pts.push({ at, kind, label, color }), touch = g.input.touchSeen, up = (p, y = 0.5) => p.clone().setY(p.y + y); if (!st.kind) return;
    const left = this.at.map((_, i) => i).filter((i) => !this.has(i)).sort((x, y) => m(this.at[x]) - m(this.at[y])), c = b.carrying;
    if (st.kind === 'gates') { const p = this.at[s.got]; if (p && m(p) > 9) add(p, `${st.id === 'sun' ? 'Next light' : 'Next ring'} ${m(p)} m`); }
    else if (st.kind === 'find') { const p = this.at[left[0]]; if (p && (!st.shy || this.t < this.heardT || m(p) < 22)) add(up(p, st.who === 'crane' ? 1.6 : 0.5), `${st.shy ? 'A call' : 'A young one calls'} ${m(p)} m`); }
    else if (st.kind === 'drop') { const p = this.at[0], near = m(p) < 7; if (p) add(up(p, st.who === 'crane' ? 1.7 : 0.5), c && !c.litter ? (near ? `Let it go here${touch ? '' : ': X'}` : `Bring it here ${m(p)} m`) : `${st.who === 'crane' ? 'The crane' : 'Your pupil'} ${m(p)} m`); }
    else if (st.id === 'part') { if (g.young.on) { const p = this.at[left[0]]; if (p) add(up(p), `Its new perch ${m(p)} m`); } else if (left.length) add(V(this.world.nest.x + 0.4, this.world.nest.y + 0.9, 0), `A young one waits ${Math.round(Math.hypot(this.world.nest.x - b.pos.x, b.pos.z))} m`); }
    else if (st.kind === 'sit') for (const i of left.slice(0, 2)) add(up(this.at[i]), `${st.homes ? 'Wake this house' : 'Sit and call'} ${m(this.at[i])} m`);
    else if (st.what === 'fish') { if (c && c.rescue !== undefined) { const p = this.deepNear(b.pos), ok = terrainH(b.pos.x, b.pos.z) < U.uLevel.value - 1.8; add(p, ok ? `Deep water${touch ? '' : ': press X'}` : `Deep water ${m(p)} m`, '#9be7ff'); } else if (!c) for (const i of left.filter((q) => !(this.taken.get(q) > this.t)).slice(0, 2)) add(up(this.at[i], 0.3), `Gasping fish ${m(this.at[i])} m`, '#ffb98a'); }
    else if (st.what === 'seed') { if (c && c.kind === 'seed') { if (left.length) add(up(this.at[left[0]], 0.3), `Plant it here ${m(this.at[left[0]])} m`, '#b6f09c'); } else if (!c) { const p = MANGROVES.map(([z, q]) => this.source(z, q)).sort((x, y) => m(x) - m(y))[0]; add(p, `Seedlings ${m(p)} m`, '#b6f09c'); } }
    else if (st.kind === 'fly' && this.lead && !this.beside) add(up(this.lead.pos, 0.8), `The cranes ${m(this.lead.pos)} m`);
  }
}
