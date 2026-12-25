// Every tunable number in one place. Units: metres, seconds, radians.
// World axes: y up, water surface at y = 0, the river runs along z. Its shape is in river.js.
// The page where players can buy the maker a coffee, for example 'https://buymeacoffee.com/name'. Empty: no button.
export const COFFEE = 'https://buymeacoffee.com/shafivilay1';

export const CONFIG = {
  world: {
    depth: 9,           // deepest the river gets
    wallX: -40,         // x of the mud wall face (left bank)
    wallZ: 26,          // the wall spans z in [-wallZ, wallZ]
    wallTop: 6,         // height of the bank plateau above the water
    nest: { y: 3.0, z: 0, r: 0.4, depth: 1.6 }, // hole in the wall at (wallX, y, z)
  },
  // Flying into things. into: metres a second straight at the wall. touch: a pass no longer counts; knock: a thud and
  // a loss of speed; hard: from here it costs strength, `harm` for each metre a second more, never over `most`.
  solid: { touch: 0.6, knock: 3.5, hard: 8.5, earth: 6.5, harm: 0.013, most: 0.34 },
  bird: {
    size: 0.42,          // body length in metres (real bird ~0.16; bigger reads better)
    gravity: 14,
    tuckGravityMul: 1.5,
    flapUp: 2.4,         // upward kick per flap
    flapForward: 2.6,    // forward kick per flap
    flapCooldown: 0.2,
    climbMax: 6,         // vertical speed cap from flapping
    liftSpeed: 7.5,      // horizontal speed at which wings fully cancel gravity
    cruiseMax: 16,       // horizontal speed cap with wings open
    diveMax: 42,         // terminal velocity tucked
    airDrag: 0.45,
    tuckAirDrag: 0.04,
    skim: { low: 0.4, high: 1.6, lift: 0.6, drag: 0.42 }, // close over water the air is squeezed under the wings: full lift at 0.6 of the speed, under half the drag
    pull: 5.5,            // how hard open wings can turn a fast fall into forward speed, in gravities
    turnRate: 2.4,       // yaw rad/s wings open
    tuckTurnRate: 0.9,
    waterDrag: 2.6,
    tuckWaterDrag: 0.7,
    buoyancy: 15,
    waterGravityMul: 0.45,
    entryDamp: 0.45,     // speed kept on a flat (open-wing) entry
    tuckEntryDamp: 0.86, // speed kept on a clean (tucked, steep) entry
    swimThrust: 9,
    breathSeconds: 5.5,
    breathRegen: 3,
    blackoutSeconds: 1.6,
    catchSpeed: 3.5,
    catchRadius: 0.45,
    perchSpeed: 6,
  },
  camera: { back: 1.22, up: 0.62, fov: 62, diveFov: 78 },
  struggle: { from: 3, seconds: 15 }, // fish worth this much or more wriggle; whack them on a perch before they slip
  deep: { entry: 9, dive: 0.18, watch: 0.04, rest: 100, stay: [40, 115], rockFrom: 4, mudFrom: 9 }, // chemmeen: speed at the surface you need, the luck of one dive and of ten seconds of watching, about how long until the next, how long they stay (nobody is told); then the speeds at which rock and mud hurt
  fishers: { round: 11, sees: 13, far: 30, draw: 1.1, reload: 1.5, stone: 30, wild: 0.22, hit: 0.36, harm: 0.24, grab: 0.95, slow: 0.9, anger: 9, restock: 150 }, // seconds he takes to look round once, metres he sees, stone speed in m/s, strength lost
  eagle: { from: 22, grace: 2.2, comes: 5, waits: 5.5, safe: 12, speed: 27, turn: 0.35, hit: 0.8, harm: 0.32, rest: 25,
    roam: [45, 110], stays: 55, near: 34, may: 0.75, fast: 19, bite: 0.2, gives: 2.8, passes: 3, hides: 1, tree: 2.6 }, // metres above the river where it notices you, seconds until its call, until it comes, until it strikes; the height where it gives up // and the fish thief: seconds between its visits, how long it circles there, metres and chance to notice a fish in your bill, its speed after you, strength lost, seconds it follows before the first strike, tries, seconds out of sight that lose it, metres from a trunk that hide you
  float: { grace: 2.5, chill: 0.045 }, // sitting on the water: seconds before the cold bites, strength lost each second
  nets: { minutes: 10, seconds: 75, bites: 3, bite: 0.7, reach: 1.9, pulls: 30 }, // how long nets stay in one place, how long a trapped bird has, bites to cut it free, pulls when nobody else is there
  home: { reach: 5, call: 13 }, // metres from the bank: a bird flying at the nest is led in; E flies it home
  fight: { near: 2, weak: 0.72, snake: 0.14, crab: 0.10, wall: { snake: 0.04, crab: 0.03 }, dart: 0.5 }, // raiders: out in the open (more than `near` metres from the bank's face) they bite back hard, and a bird this hurt cannot fight them there; at the wall they hardly bite, but may rush for the nest
  farm: { cycle: 300, sits: 140, short: 45, long: 76, walk: 9, skips: 5, stirs: 7, sees: 17, far: 26, door: 7, ground: 13, fish: 60 }, // the owner's round in seconds: how long he sits at least, his shortest and longest meal, the walk; one round in five he does not go; seconds of warning at the door; metres
  run: { bites: 8, bite: 0.7, reach: 1.7, fades: 0.035, late: 38, short: 11, long: 21, none: 5 }, // the bamboo trap in the stream: bites to open it, how far into a shower the one wave of fish may come, how long it pushes, one shower in five without any, and how slowly the run ends after the rain
  // the rare gathering: seconds from one chance to the next, chances in how many, seconds of signs before, of fish, and of leaving after;
  // metres; a cast net: seconds between throws of one man, of swinging it, in the air and of sinking; strength lost
  chakara: { slot: 900, often: 2, of: 5, signs: 24, short: 30, long: 48, leave: 14, places: [172, 155, 120, -124, -138], kinds: ['chemmeen', 'kuyil', 'chemmeen', 'varaal'], fish: 46, wide: 2.7, zone: 13, boats: 7, round: 7.6, swing: 1.5, flight: 0.9, sink: 1.5, net: 2.5, aim: 1.8, netHarm: 0.2, crows: 9, crow: 13, peck: 0.7, crowHarm: 0.07, snatch: 0.45, rest: 2.6 },
  // the rival kingfisher: Realm level he comes from; seconds until his first visit and between visits; seconds between his dives,
  // fish until he is full, seconds he stays; metres and speed at which you scare him; m/s; metres and seconds on his tail for one round; seconds a chase lasts; strength lost
  rival: { level: 5, first: [70, 130], again: [200, 340], eats: 14, most: 4, stays: 110, scare: 6, fast: 6.5, speed: 7.2, close: 6.5, tail: 2.4, chase: 16, harm: 0.12 },
  kiss: { gap: 0.64, loved: 60, speed: 1.12, breath: 0.7 }, // your mate kisses you for a chemmeen: `loved` seconds of faster wings and longer breath
  heal: { paral: 0.12, manjakoori: 0.2, karimeen: 0.3, varaal: 0.45, kuyil: 0.8, chemmeen: 0.7, thilapia: 0.3 }, // strength a hurt bird gets back from eating
  patience: 2.5,       // seconds of sitting still before the fish below show themselves
  day: { lengthSeconds: 840, nightSpeed: 3 },
};
