// The places along the river. THIS IS THE FILE TO EDIT to put your own village on the map.
//
// One line is one place. Run `npm run check` afterwards: it tells you in plain words what does not fit.
//
//   z       metres along the river in the game: 700 is the upstream end, -700 the downstream end, 0 the nest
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

export const NAMED = PLACES.filter((p) => p.name);
export const CLEARINGS = PLACES.filter((p) => p.build).map((p) => ({ ...BUILDINGS[p.build], z: p.z, side: p.side || 0 }));
export const nearestPlace = (z) => NAMED.reduce((a, b) => (Math.abs(b.z - z) < Math.abs(a.z - z) ? b : a));
