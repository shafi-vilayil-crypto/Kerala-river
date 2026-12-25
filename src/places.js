// The places along the river. THIS IS THE FILE TO EDIT to put your own village on the map.
//
// One line is one place. Run `npm run check` afterwards: it tells you in plain words what does not fit.
//
//   z       metres along the river in the game: 700 is the upstream end, -700 the downstream end, 0 the nest
//           (the upper river, from 700 to 2100, has its own list further down: UPPER_PLACES; Nilambur, from 2100 to 3400, too)
//   name    what the bird is told on arriving, up to 32 letters
//   local   the same name in Malayalam, if you are sure of the spelling
//   build   what stands there (leave it out for a place that is only a name); see BUILDINGS below
//   side    which bank it is on: 1 or -1. The nest is on -1. Bridges cross, so they have none
//
// How to find z: take the two places in this list on either side of yours and measure along the river on
// a real map. If yours is a third of the way from the first to the second, it is a third of the way in z too.
//
// The places come from OpenStreetMap (© OpenStreetMap contributors, ODbL), at their true position along
// the river. A building that really stands further back has been moved nearer, so a bird can see it.
export const PLACES = [
  { z: 640, name: 'The upper bend' },
  { z: 494, name: 'Potti hanging bridge', build: 'hangingBridge' },
  { z: 430, name: 'Nechikund' },
  { z: 330, name: 'The gorge' },
  { z: 268, build: 'drain', side: 1 },
  { z: 220, name: 'Aathadi' },
  { z: 128, build: 'home', side: -1 },
  { z: 98, build: 'ghat', side: 1 },
  { z: 94, name: 'The fish farm', local: 'മീൻകുളം', build: 'farm', side: -1 },
  { z: 62, name: 'Karipathichal' },
  { z: 0, name: 'The nest bank' },
  { z: -52, name: 'The paddy stream', local: 'തോട്', build: 'stream', side: 1 },
  { z: -78, build: 'home', side: -1 },
  { z: -112, build: 'home', side: 1 },
  { z: -146, build: 'temple', side: -1 },
  { z: -166, name: 'Areekode–Maithra bridge', build: 'roadBridge', deck: 9.2, paint: 0xc9c4b2 },
  { z: -190, build: 'mosque', side: 1 },
  { z: -218, build: 'home', side: -1 },
  { z: -230, name: 'Irunnakuzhi' },
  { z: -236, build: 'factory', side: 1 },
  { z: -286, name: 'Areekode', local: 'അരീക്കോട്', build: 'ghat', side: -1 },
  { z: -312, build: 'home', side: 1 },
  { z: -340, build: 'home', side: -1 },
  { z: -355, name: 'Tharammal' },
  { z: -418, name: 'Edavanna road bridge', build: 'roadBridge', deck: 10.4, paint: 0x9fb4b0 },
  { z: -480, name: 'Thadaparamb football ground', build: 'football', side: 1 },
  { z: -532, build: 'factory', side: -1 },
  { z: -572, build: 'home', side: 1 },
  { z: -593, name: 'Chelerikunn' },
  { z: -622, build: 'home', side: -1 },
  { z: -680, name: 'Akkaraparamb' },
];

// The upper river: the next stretch of the same map, closed until a Realm reaches this level. z goes on from 700.
// Edavanna, Mampad and the two bridges are where OpenStreetMap has them; the houses are invented, as they are below.
export const UPPER = { from: 700, to: 2100, level: 5, clean: 0.92, name: 'The upper river', way: 'from the upper bend past Edavanna to Mampad', seed: 0, ledge: [1400, 1556] };
export const UPPER_PLACES = [
  { z: 952, name: 'The long sandbank', local: 'മണൽത്തിട്ട' },
  { z: 1040, build: 'home', side: 1 },
  { z: 1076, build: 'home', side: -1 },
  { z: 1114, name: 'Edavanna', local: 'എടവണ്ണ', build: 'ghat', side: -1 },
  { z: 1148, name: 'Othayi–Edavanna bridge', build: 'roadBridge', deck: 9.8, paint: 0xb9c3a6 },
  { z: 1186, build: 'mosque', side: -1 },
  { z: 1190, build: 'home', side: 1 },
  { z: 1240, build: 'home', side: 1 },
  { z: 1478, name: 'The rock gate' },
  { z: 1596, name: 'The forest sandbank' },
  { z: 1930, build: 'home', side: 1 },
  { z: 1962, name: 'Mampad', local: 'മമ്പാട്', build: 'ghat', side: -1 },
  { z: 1996, build: 'temple', side: 1 },
  { z: 2002, build: 'home', side: -1 },
  { z: 2064, name: 'The bridge at Mampad', build: 'roadBridge', deck: 9.0, paint: 0xc9c4b2 },
];

// The Nilambur stretch, above the upper river. The hanging bridge, the teak plot, the two landings and the bridge at
// Myladi are where OpenStreetMap has them; the houses are invented.
export const NILAMBUR = { from: 2100, to: 3400, level: 8, clean: 0.96, name: 'The Nilambur river', way: 'from Mampad past the teak of Nilambur into the hills', seed: 40000, ledge: [3104, 3256] };
export const NILAMBUR_PLACES = [
  { z: 2180, build: 'home', side: -1 },
  { z: 2362, name: 'Nilambur hanging bridge', local: 'തൂക്കുപാലം', build: 'hangingBridge' },
  { z: 2496, name: 'The heron sands' },
  { z: 2752, name: 'Parakkadavu', build: 'ghat', side: -1 },
  { z: 2776, build: 'home', side: -1 },
  { z: 2809, name: 'Kalathinkadavu', local: 'കളത്തിൻകടവ്', build: 'ghat', side: 1 },
  { z: 2836, build: 'home', side: 1 },
  { z: 2972, build: 'home', side: 1 },
  { z: 3016, name: 'Myladi bridge', local: 'മൈലാടി പാലം', build: 'roadBridge', deck: 9.6, paint: 0xa9b7a0 },
  { z: 3046, build: 'home', side: -1 },
  { z: 3300, name: 'The wide pool below the hills' },
];
// every stretch above the home river, in the order in which they open
export const STRETCHES = [{ ...UPPER, places: UPPER_PLACES }, { ...NILAMBUR, places: NILAMBUR_PLACES }];
// Banks of sand in the wide water of the upper river: off is metres from the middle, rz and rx half the size.
export const SANDBARS = [{ z: 952, off: 6, rz: 42, rx: 11 }, { z: 1596, off: -7, rz: 34, rx: 12 }, { z: 1888, off: 5, rz: 36, rx: 12 }, { z: 2496, off: 7, rz: 40, rx: 13 }, { z: 3300, off: -8, rz: 32, rx: 11 }];

// What can be built, and the clearing each needs: from d0 to d1 metres back from the water's edge, and
// `half` metres to either side along the bank. The shapes themselves are drawn in shore.js.
export const BUILDINGS = {
  ghat: { d0: -4, d1: 13, half: 5 },           // kadavu: bathing steps with canoes
  temple: { d0: -4, d1: 30, half: 9 },
  mosque: { d0: -4, d1: 32, half: 10 },
  football: { d0: 1, d1: 46, half: 17, one: true }, // one on the river: there is only one ball
  factory: { d0: -6, d1: 38, half: 18 },       // its drain feeds the water hyacinth. Invented: never name a real one
  home: { d0: -4, d1: 13.5, half: 8 },         // a small riverside house, with steps, washing and a power line
  farm: { d0: -4, d1: 42, half: 16, one: true },    // a pond with fish in it, its owner and his house
  stream: { d0: -8, d1: 47, half: 6, one: true },   // thodu: it joins the river to the paddy; fish climb it in the first rains
  drain: { d0: -5, d1: 13, half: 4 },          // a village drain, the same trouble in small
  hangingBridge: { d0: -5, d1: 30, half: 3.5, crosses: true },
  roadBridge: { d0: -5, d1: 400, half: 7.5, crosses: true }, // deck: height in metres, paint: colour of the railing
};

// One small island with one house, in the wide water by the nest: off is metres from the middle of the river.
export const ISLET = { z: 66, off: 9, r: 11 };

// Sheets of still water behind the palms (kayal and flooded paddy): d is metres from the bank, rz and rd half the size.
export const LAKES = [{ z: -25, side: 1, d: 128, rz: 105, rd: 50 }, { z: -40, side: -1, d: 175, rz: 120, rd: 72 }, { z: -300, side: 1, d: 150, rz: 110, rd: 62 }, { z: -430, side: -1, d: 135, rz: 95, rd: 48 }, { z: -610, side: 1, d: 140, rz: 110, rd: 60 }];

// Places that open as the Realm rises, one for every level from 2 on. They are invented, not on any map,
// but for levels 11 and 15: those are the river itself, going on. The old teak plot is real too.
//   level   the level that opens it          make   what is built there, see spots.js
//   half    the clearing it needs in the forest, along the bank (only for those that stand on land)
export const SPOTS = [
  { level: 2, name: 'The root tunnel', z: 160, side: 1, make: 'roots', tell: 'A great tree has fallen along the bank. Fly under its roots, if you dare.' },
  { level: 3, name: 'The hidden waterfall', z: 350, side: -1, make: 'waterfall', tell: 'Water comes over the wall of the upper gorge. There is a dry seat behind it.' },
  { level: 4, name: 'The split rock', z: -392, side: 0, make: 'cleft', tell: 'Two boulders in the lower gorge, and a gap just wide enough for one bird.' },
  { level: 5, name: 'The upper river', z: 760, side: 0, make: 'upper', tell: 'The Chaliyar goes on past the upper bend, clear and full of fish: Edavanna, its bridge, the rock gate and Mampad.' },
  { level: 5, name: 'The bamboo arch', z: 604, side: 1, make: 'bamboo', tell: 'Green shade at the upper bend, where the bamboo meets over the water.' },
  { level: 6, name: 'The old ferry', local: 'കടവ്', z: 450, side: 1, half: 7, make: 'ferry', tell: 'A boat on a rope, and a tea shop with a very good roof to sit on.' },
  { level: 7, name: 'Egret island', z: -600, side: 0, make: 'island', tell: 'A sandbank with one tree. The egrets say it is theirs.' },
  { level: 8, name: 'The Nilambur river', local: 'നിലമ്പൂർ', z: 2130, side: 0, make: 'nilambur', tell: 'The Chaliyar goes on past Mampad to Nilambur: a hanging bridge, very old teak, and water straight from the hills.' },
  { level: 8, name: 'The sunken boat', z: 18, side: 1, make: 'wreck', tell: 'An old rice boat lies on the river bed near your nest. Dive between its ribs, and look for the lamp.' },
  { level: 8, name: 'The old teak plot', local: 'തേക്ക്', z: 2414, side: 1, half: 32, make: 'oldteak', tell: 'Teak planted at Nilambur in the 1840s, beside the hanging bridge. Look for the giant.' },
  { level: 9, name: 'The snake boat', local: 'ചുണ്ടൻ വള്ളം', z: -650, side: 1, make: 'snakeboat', tell: 'Twenty-five metres long, and as proud as a cobra. It rests here between two races.' },
  { level: 10, name: 'The great banyan', local: 'പേരാൽ', z: 556, side: -1, half: 13, make: 'banyan', tell: 'One tree that is nearly a forest. Lamps burn under it at night.' },
  { level: 11, name: 'The timber raft', local: 'ചങ്ങാടം', z: 2640, side: -1, make: 'raft', tell: 'Teak once floated down this river to the sea, tied into rafts like this one.' },
  { level: 12, name: 'The boulder run', z: 1330, side: 0, make: 'boulders', tell: 'Granite blocks stand all over the river. The fast way is between them.' },
  { level: 13, name: 'The teak wood', local: 'തേക്ക്', z: 1720, side: 1, half: 21, make: 'teak', tell: 'Tall trunks in straight rows, like those planted near Nilambur long ago. Fly down one row and back up the next.' },
  { level: 14, name: 'The golden sand', local: 'പൊന്മണൽ', z: 1888, side: 0, make: 'gold', tell: 'People have long washed gold dust out of the sand here. Look closely when the sun is low.' },
  { level: 15, name: 'The stairway falls', z: 3180, side: -1, make: 'cascade', tell: 'Water from the hills comes down in three steps. There is a seat on every one.' },
];
// is this bit of forest kept open for one of them?
export const glade = (d, side, z) => SPOTS.some((s) => s.half && s.side === side && Math.abs(z - s.z) < s.half && d < s.half * 1.7);

export const ALL = [...PLACES, ...UPPER_PLACES, ...NILAMBUR_PLACES], NAMED = ALL.filter((p) => p.name);
export const CLEARINGS = ALL.filter((p) => p.build).map((p) => ({ ...BUILDINGS[p.build], z: p.z, side: p.side || 0 }));
export const nearestPlace = (z) => NAMED.reduce((a, b) => (Math.abs(b.z - z) < Math.abs(a.z - z) ? b : a));
