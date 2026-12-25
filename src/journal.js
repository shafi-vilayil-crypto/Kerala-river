// What this player has met on the river. Kept on this device; nothing to lose, only to add to.
import { keep } from './net.js';
import { NAMED, SPOTS } from './places.js';

export const LIFE = {
  paral: ['Paral', 'പരൽ', 'Small and silver, in shoals near the surface. The everyday meal.'], manjakoori: ['Manjakoori', 'മഞ്ഞക്കൂരി', 'A yellow catfish that keeps to the river bed.'], karimeen: ['Karimeen', 'കരിമീൻ', 'Pearl spot, the state fish of Kerala.'],
  varaal: ['Varaal', 'വരാൽ', 'A snakehead that lies still under the reeds. It sees you early.'], kuyil: ['Kuyil', 'കുയിൽ', 'Mahseer, the great fish of the Chaliyar. Too strong for one careless bird.'],
  rival: ['Rival kingfisher', 'പൊന്മാൻ', 'Each kingfisher holds its own stretch of river and chases others away, with loud calls and long flights low over the water.'],
  eagle: ['Hawk-eagle', 'പരുന്ത്', 'Parunthu. It watches the open sky for birds that fly too high for too long. You hear its whistle before you see it.'],
  net: ['Gill net', 'വല', 'A wall of thin cord that fish cannot see. Neither can a diving bird, and many drown in nets like this. Look for the row of floats.'],
  chemmeen: ['Chemmeen', 'ചെമ്മീൻ', 'The big river prawn, also called aattukonchu. Finding it is luck: it shows itself now and then to a bird that dives and watches, and is soon gone again.'],
  thilapia: ['Thilapia', 'തിലാപ്പിയ', 'A farm fish that came from Africa. It belongs in a pond: after floods, farmed fish crowd the river’s own.'], run: ['The fish run', 'ഊത്തകയറ്റം', 'Ooththakayattam. With the first rains, fish climb the streams to lay their eggs in the flooded fields.'],
  lamp: ['The brass lamp', 'നിലവിളക്ക്', 'Nilavilakku. It went down with a rice boat, long before you were hatched, and nobody has come back for it.'],
  chakara: ['Chakara', 'ചാകര', 'One kind of fish or prawn, crowded in one place, and everybody after it. The real one comes at sea, over the mud banks off Alappuzha in the monsoon; this river has a small one of its own.'],
  weaver: ['Baya weaver', 'തൂക്കണാംകുരുവി', 'Thookkanam kuruvi. The male weaves this hanging flask from strips of grass, with a long tube for a door, over water where snakes cannot easily reach.'],
  heron: ['Grey heron', 'ചാരമുണ്ടി', 'Stands like a post, then strikes. Will take a fish from your bill.'], egret: ['Great egret', 'പെരുമുണ്ടി', 'White, slow and patient. A lesson in waiting.'], stork: ['Woolly-necked stork', '', 'Black, white and shy. Look for it by the lotus beds.'], crane: ['Demoiselle crane', '', 'A rare visitor, far off its road. Only here on some days.'],
  cormorant: ['Little cormorant', 'നീർക്കാക്ക', 'Neerkkakka. It swims after fish under water, longer and deeper than you can. Its feathers soak through, so afterwards it must hang its wings out to dry.'],
  crab: ['Mud crab', 'ഞണ്ട്', 'Walks sideways, climbs well, and will take a young bird.'], snake: ['Rat snake', 'ചേര', 'Chera. Two metres long, not venomous, and a friend to farmers. It climbs, swims, and swallows eggs whole.'], hyacinth: ['Water hyacinth', 'കുളവാഴ', 'A garden flower from South America that got away. Dirty water feeds it, and it shuts out the light and air below.'], litter: ['Litter', '', 'Not alive, but it kills. Every piece you return makes room for fish.'], goal: ['A goal', '', 'Scored with a beak at the Thadaparamb ground.'],
};
export class Journal {
  constructor(game) { this.game = game; this.life = keep.read('life', {}); this.places = keep.read('places', {}); }
  see(kind) { if (this.life[kind] || !LIFE[kind] || this.game.state !== 'play') return; this.life[kind] = Date.now(); keep.write('life', this.life); this.game.hud.found(LIFE[kind][0], this.count); }
  visit(name) { if (this.places[name] || this.game.state !== 'play') return; this.places[name] = Date.now(); keep.write('places', this.places); }
  get count() { return `${Object.keys(this.life).length} of ${Object.keys(LIFE).length}`; }
  get rows() { return { life: Object.entries(LIFE).map(([k, v]) => ({ k, name: v[0], local: v[1], text: v[2], got: !!this.life[k] })), spots: SPOTS.map((s) => ({ ...s, got: !!this.places[s.name] })), places: NAMED.map((p) => ({ name: p.name, got: !!this.places[p.name] })) }; }
}
