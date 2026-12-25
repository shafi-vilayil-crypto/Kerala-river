// The upper river: the next stretch of the Chaliyar, from the upper bend past Edavanna to Mampad. It opens when
// a Realm reaches its level (UPPER in places.js). It is built while the game goes on, a small piece at a time, so
// a Realm that is not there yet pays nothing for it, and nobody has to load the page again when it opens.
import * as THREE from 'three';
import { reach } from './river.js';
import { UPPER, UPPER_PLACES } from './places.js';
import { splitUp } from './world.js';
import { plant, scatter, Field } from './flora.js';
import { bed } from './riverbed.js';
import { buildRocks } from './scenery.js';
import { buildPlaces } from './shore.js';
import { Rail } from './perches.js';

const BIRDS = [['egret', 868, 1], ['heron', 1016, -1], ['stork', 1284, 1], ['egret', 1590, 1], ['heron', 1812, -1], ['egret', 1902, 1]];

function* build(game) {
  const W = game.world, S = W.scene; let n = S.children.length, p = W.perches.length;
  const cut = () => { for (const m of S.children.slice(n)) splitUp(m); n = S.children.length; }; // long meshes in lengths of 100 m, as at the start
  W.buildTerrain(true); cut(); yield; W.buildHills(true); yield;
  for (const _ of plant(W, true)) yield; yield;
  buildRocks(W, scatter, Field, true); yield; for (const _ of bed(W, true)) yield; yield;
  n = S.children.length; for (const _ of buildPlaces(W, UPPER_PLACES)) yield; cut();
  for (const q of W.perches.slice(p)) if (q.kind === 'branch') W.rails.push(new Rail([q.pos], { spot: q }));
  yield; for (const b of BIRDS) { game.creatures.wade(...b); yield; }
}

export class Upper {
  constructor(game) { this.game = game; this.open = false; this.steps = null; this.wait = 0; this.said = false; }
  start() { if (!this.open && !this.steps) this.steps = build(this.game); }
  update(dt) {
    const g = this.game;
    if (this.steps && (this.wait -= dt) <= 0) { this.wait = g.state === 'play' ? 0.12 : 0; if (this.steps.next().done) this.ready(); }
    if (!this.open && !this.said && g.state === 'play' && g.bird.pos.z > RIVER_END - 16) { this.said = true; g.toast(this.steps ? 'The upper river is opening. A moment…' : `The river goes on from here. It opens at level ${UPPER.level} of your Realm.`, '#bff0ff'); }
  }
  ready() {
    const g = this.game; this.steps = null; this.open = true; reach.top = UPPER.to; g.creatures.settle(); g.eagle.trees = null; g.perches.from.set(1e9, 0, 0); g.world.solid.atWide.set(1e9, 0, 0);
  }
}
const RIVER_END = reach.top;
