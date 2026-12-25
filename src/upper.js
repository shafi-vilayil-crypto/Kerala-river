// The river above the home river, in stretches (STRETCHES in places.js): first past Edavanna to Mampad, then on to
// Nilambur. Each opens when a Realm reaches its level. It is built while the game goes on, a small piece at a time, so
// a Realm that is not there yet pays nothing for it, and nobody has to load the page again when it opens.
import * as THREE from 'three';
import { reach } from './river.js';
import { splitUp } from './world.js';
import { plant, scatter, Field } from './flora.js';
import { bed } from './riverbed.js';
import { buildRocks } from './scenery.js';
import { buildPlaces } from './shore.js';
import { Rail } from './perches.js';

const BIRDS = [['egret', 868, 1], ['heron', 1016, -1], ['stork', 1284, 1], ['egret', 1590, 1], ['heron', 1812, -1], ['egret', 1902, 1],
  ['egret', 2236, -1], ['stork', 2482, 1], ['heron', 2510, -1], ['egret', 2524, 1], ['heron', 2900, 1], ['egret', 3110, 1], ['stork', 3292, -1], ['egret', 3318, 1]];

function* build(game, up) {
  const W = game.world, S = W.scene; let n = S.children.length, p = W.perches.length;
  const cut = () => { for (const m of S.children.slice(n)) splitUp(m); n = S.children.length; }; // long meshes in lengths of 100 m, as at the start
  W.buildTerrain(up); cut(); yield; W.buildHills(up); yield;
  for (const _ of plant(W, up)) yield; yield;
  buildRocks(W, scatter, Field, up); yield; for (const _ of bed(W, up)) yield; yield;
  n = S.children.length; for (const _ of buildPlaces(W, up.places, up)) yield; cut();
  for (const q of W.perches.slice(p)) if (q.kind === 'branch') W.rails.push(new Rail([q.pos], { spot: q }));
  yield; for (const b of BIRDS) if (b[1] > up.from && b[1] < up.to) { game.creatures.wade(...b); yield; }
}

export class Stretch {
  constructor(game, at, below = null) { this.game = game; this.at = at; this.below = below; this.open = false; this.asked = false; this.steps = null; this.wait = 0; this.said = false; }
  start() { this.asked = true; }
  update(dt) {
    const g = this.game, at = this.at; if (this.open || (this.below && !this.below.open)) return; // one after the other, from the sea up
    if (this.asked && !this.steps) this.steps = build(g, at);
    if (this.steps && (this.wait -= dt) <= 0) { this.wait = g.state === 'play' ? 0.12 : 0; if (this.steps.next().done) return this.ready(); }
    if (!this.said && g.state === 'play' && g.bird.pos.z > at.from - 16) { this.said = true; g.toast(this.steps ? `${at.name} is opening. A moment…` : `The river goes on from here. It opens at level ${at.level} of your Realm.`, '#bff0ff'); }
  }
  ready() {
    const g = this.game; this.steps = null; this.open = true; reach.top = this.at.to; g.creatures.settle(this.at.from); g.eagle.trees = null; g.perches.from.set(1e9, 0, 0); g.world.solid.atWide.set(1e9, 0, 0);
  }
}
