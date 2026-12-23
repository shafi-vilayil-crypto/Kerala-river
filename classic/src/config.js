// All gameplay tunables live here. Change a number, reload, feel the difference.
// Units: pixels, seconds. World y grows DOWNWARD; the water surface is y = 0,
// so the sky is negative y and the riverbed is positive y.

export const CONFIG = {
  world: {
    width: 7200,       // total level width
    wallX: 600,        // x of the vertical mud wall (the nest is in this wall)
    bankTop: -230,     // y of the plateau on top of the mud bank
    waterX1: 6700,     // where the water meets the far (right) bank
    rightBankTop: -70, // y of the paddy-field bank on the right
    maxDepth: 520,     // deepest point of the backwater
  },

  bird: {
    scale: 1.25,       // visual scale of the kingfisher
    radius: 13,        // collision radius (before scale)

    // --- air ---
    gravity: 1150,
    tuckGravityMul: 1.35, // gravity multiplier when wings are tucked (dive)
    thrust: 1300,         // horizontal acceleration from the wings
    maxAirSpeedX: 540,    // horizontal cruise cap when flying (not diving)
    maxDiveSpeed: 1600,   // terminal velocity in a tucked dive
    flapImpulse: 370,     // upward kick of one flap
    flapCooldown: 0.17,   // seconds between flaps
    flapForward: 55,      // small forward push per flap
    airDrag: 1.6,         // wings open: lots of drag
    tuckAirDrag: 0.12,    // wings tucked: like a dart

    // --- water ---
    waterDrag: 2.8,       // wings open underwater: water grabs you
    tuckWaterDrag: 0.85,  // tucked underwater: momentum carries you deep
    buoyancy: 1350,       // upward push (oily feathers trap air)
    waterGravityMul: 0.5, // gravity still acts, weaker than buoyancy
    entryDamp: 0.5,       // speed kept on a sloppy (open-wing) entry
    tuckEntryDamp: 0.84,  // speed kept on a clean, tucked entry
    swimThrust: 560,      // paddle acceleration underwater
    breathSeconds: 5.5,   // how long the bird can stay under
    breathRegen: 3.0,     // breath recovered per second in air
    blackoutSeconds: 1.6, // no control after running out of breath
    catchSpeed: 150,      // minimum speed to snatch a fish
    perchSpeed: 430,      // max speed at which a landing becomes a perch
  },

  water: {
    spacing: 6,      // px between surface springs
    tension: 0.022,  // spring stiffness
    damping: 0.028,  // spring damping
    spread: 0.2,     // how much neighbours pull on each other
    passes: 4,       // propagation passes per frame
  },

  day: { lengthSeconds: 300 }, // full day/night cycle

  snake: {
    firstSpawn: 40,  // seconds before the first keelback appears
    interval: 50,    // seconds between keelbacks (shrinks a little each time)
    speed: 75,       // surface swim speed
    climbSpeed: 26,  // climbing the mud wall
    hp: 3,           // pecks needed to drive it off
    raidSeconds: 3.5 // time at the nest before an egg is lost
  },

  goal: { feeds: 12, eggs: 3 }, // feed the chicks this many fish to win
};
