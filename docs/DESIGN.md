# Ponman — design notes

## Pillars

1. **The dive is the game.** Everything else exists to make the moment of
   tucking your wings and hitting the water feel right: the acceleration,
   the brief slow-motion, the spray, the sudden silence of being under, the
   breath running out, the burst back through the surface with water
   streaming off your feathers.
2. **The water pushes back.** The bird is not a submarine. Oily feathers
   trap air, so buoyancy is always pulling up; open wings are a drag
   anchor; momentum is the only way to get deep. Surfacing is free,
   staying down costs.
3. **A living edge.** The backwater is an ecotone: paddy on one side, palms
   and mud on the other, water in between. Everything in it has a small
   behaviour of its own and reacts to the player. The world should feel
   busy even when you just sit on a branch.
4. **Kerala, specifically.** Not a generic jungle. Coconut, banana, paddy,
   mangrove, lotus, karimeen, kokku, cheena vala on the far shore, the
   Ghats behind. Names in Malayalam where it feels natural.
5. **Readable code over clever code.** Someone should be able to add a
   frog in an afternoon.

## The physics, in words

All numbers are in `src/config.js`.

**Air, wings open.** Gravity pulls, flaps kick upward, horizontal thrust is
strong but capped, drag is high. The bird is nimble and slow.

**Air, tucked (hold ↓).** Drag almost disappears, gravity is multiplied,
horizontal control shrinks to a nudge, and the body aligns with its
velocity. Within half a second you are a dart.

**Entry.** On crossing the surface the velocity is scaled by
`entryDamp` (sloppy) or `tuckEntryDamp` (clean: tucked *and* mostly
vertical). A ring of waves spreads in proportion to speed, spray
particles are thrown, time briefly slows, the camera shakes.

**Underwater.** Buoyancy (upward) beats gravity (downward, halved).
Drag is heavy with wings open and light when tucked, so a clean dive
keeps carrying you down while a flat one stops dead. Paddling works but
is weak. Breath drains; at zero the bird blacks out, drops any fish, and
bobs up uncontrolled for a moment.

**Exit.** Droplets are flung along the body's velocity, the surface gets
a negative impulse (water piled up behind the bird), and `wetness` goes
to 1. In air, wetness decays and sheds droplets. Perching triggers a
feather shake that throws the rest off.

**Perching.** Everything a kingfisher could sit on is a *rail* (`src/perches.js`): a line through a
branch, a boat's edge, a net pole or a bridge railing. Fly slowly onto one, or press E for the marked
spot. Sitting, you look around by dragging with the mouse or a finger, walk along the rail to its very tip, and
take off the way you are looking. To make something new sittable, call `rail(world, points)`.

**The nest under threat.** While there are eggs, rat snakes cross the grass behind the bank and come down the
wall; two pecks send one off, unharmed. Once the chicks hatch, crabs swim over and climb up instead. Where to meet them
is the choice: out in the open they bite back hard (`CONFIG.fight`), and a badly hurt bird cannot fight there at all;
at the wall they cost little strength, but a struck snake may dart for the eggs and a crab may cling on and hurry. One bird guarding while the others fish is the plan the game wants you to find.

**Afloat.** A bird that comes to rest at the surface floats (`float()` in `src/bird.js`), and the lens sits right on
the water line: the river above, its bed below. After a short grace the cold takes strength every second. Quick
flaps get it out, and a weaker bird needs more of them. The split picture is one render: `wet()` in
`src/materials.js` decides for each pixel which side of the ripples it is on, and the last pass draws the line.

**Danger from above.** Staying high for long brings an eagle (`src/eagle.js`): you hear it, then see it circle, then it
stoops. Close by it is committed to its line, so a sharp turn at the right moment escapes; so does dropping low
or landing. Flying straight on does not.

**The fish thief.** Every minute or two the same eagle circles over a stretch of the river. A bird without a fish can
pass under it in peace. With a fish in the bill, coming within 34 m may start a chase (three times in four): it closes in
behind you for about three seconds, strikes, and swings round for two more tries. It loses you after a second close to a trunk, under water (afloat does
not count) or in the nest. If it hits, the fish is gone and 20% strength with it.

**Pain you can see.** Any real blow (`pain()` in `src/main.js`) knocks feathers loose, which rock down and float away,
and turns the edges of the picture red for one second. A harder blow gives more of both.

**Danger from people.** Fishermen (`src/fishers.js`) can be robbed when they look away, and have a slingshot. Net traps
hold a bird until a friend bites it free. The points of that flight are at stake, never the coins.

**The fish farm.** `plan(now)` in `src/farm.js` turns the clock into where the owner is: on his stool, walking, or
indoors. No messages are needed, because every player's clock gives the same answer. He sees birds within 13 m of
the pond: a flying one at once, a sitting one after a few seconds. The house door is behind his back, so a bird
sitting there is safe, and it alone gets the warning seven seconds before he comes out. Pond fish are never sent over the network.
In the flood the pond runs over and its fish are gone.

**The net over the pond.** From Realm level 4 the owner hangs a net (`src/pondnet.js`). Level 4: three wide gaps, open sides.
Level 7: narrower gaps, and it hangs down to the ground. Level 10: two gaps. Level 14: one gap, 1.7 m wide, somewhere else in
each of the owner's rounds. Gaps follow from the level and the clock, so friends see the same. Flying into the mesh stops the
bird, costs a little strength and makes the owner look up; after five bumps from inside it tears, so nobody stays shut in.
Out through a gap with a fish: 2 to 5 points.

**The cormorant.** From Realm level 6 little cormorants (`src/cormorant.js`) dive for the river's fish from old stakes in the
water. They dry their wings, swim, dive, and come up to swallow. Low levels: they keep to fish away from you. With `toughAt` they
swim faster, swallow sooner and race you for the fish nearest to you. Under water one may take the fish in your bill.
Fly past at 5 m/s or more while it swallows and you snatch its fish; slower, and it pecks. The host moves them; the bird that
snatches decides for itself and tells the others.

**Harder with the level.** `toughAt` in `src/rules.js` goes from 0 (level 2) to 1 (level 15). With it the eagle strikes and
returns sooner, fishermen look up longer, and slingshots are drawn faster. The first flight stays at 0.

**The rival.** From Realm level 5 another kingfisher comes now and then (`src/rival.js`), sits by the water and eats up to four
of your fish. A fast flight at him makes him flee low over the river; 2.4 seconds close on his tail wins a round. He gives up
after two rounds at level 5, up to four at level 15, for 3 to 5 points. Later he is faster and may turn on you: swerve. He
belongs to one player's game; friends do not see him yet.

**Into the nest.** Behind a bird in the tunnel there is only earth, so the camera waits outside while the picture darkens, then
opens in the chamber. `warmNest` in `src/ready.js` prepares the lamp's programs behind the front page.

**The paddy.** `src/paddy.js` cuts the field into 21 flooded plots with bunds between them, each with its own water
level and one of three ages: seedlings, green, ripe. `src/rice.js` draws every pair of plants in four forms, from single
grains at your feet to three broad blades far off. The plots' water is not a mirror: its shader works out how much
rice a reflected ray must pass and mixes leaves into the sky.

**Eggs and young.** `Fish.age` in `src/creatures.js` makes some fish `ripe` (round and rosy) and some `young` (half size),
worked out from the fish's number so that all friends see the same. The server gives and takes the points; each release
in the shallows also brings six hours of extra young fish.

**The fish run.** In showers of the egg stage, and early in the chick stage, fish swim from the river up the stream.
A trap stops them. Once per shower, and in one shower of five not at all, they push against it for 11 to 21 seconds
(`wave` in `src/farm.js`); only then do eight bites open it (`gnaw`, then `open`). Bites are lost when the wave ends. The server pays once in four
minutes at most, and `fry` in the river's record adds fish for two days.

**Chakara.** `gathering(now)` in `src/chakara.js` works out from the clock whether one is on, where, and of which kind, so
no message is needed and all friends agree; `cast(P, i)` does the same for the throws of the two men. Numbers are in
`CONFIG.chakara`. Three dangers with different answers: the nets can be read (watch the swing, dive after one has
landed), the eagle can be dodged with a hard turn, and the crows punish staying. A net costs 20% strength and the fish,
the eagle 32%, a crow 7%. While it lasts, height gives no safety from the eagle, only water and a perch do.

**A season only moves forward.** After a broken line the copy that is further on wins (`Story.ahead`), so eggs that hatched
stay hatched. Snakes or cold can take every egg; then she lays again for one more fine fish. Crabs never get the last
young one: the mate throws them off, and the fright only makes it hungry. What was fed to the young is never lost.

**Coming home** should be easy, the hunt is the hard part: a bird flying at the hole is led in from 5 m, E (`goHome`) flies it home from 13 m
(`CONFIG.home`), and diving or steering away breaks it off. With a raider on the wall the pull is narrow, so you can strike.

**Chemmeen are luck** (`src/deep.js`). No fixed place, no height to climb to. Each dive rolls the dice once, ten seconds of
watching rolls a smaller one, and clean water helps. A find goes to the whole Realm as `mark` (place, seed, how long they
stay); every bird sees the distance, nobody sees the time. One group at a time, then a pause.

**Inside the nest** (`src/nestlife.js`). The view turns freely round the chamber and never leaves its walls; the entrance
is really open, so the river shows. In the doorway a bird keeps watch and can jab at raiders, but warms nothing. On the
eggs it now and then rises, reaches over one with the bill and rolls it back under the breast, as real kingfishers do;
turned eggs warm a little better (at most once in 11 seconds). The mate comes in when called, shares the warmth for a
minute, also while everybody is out, then rests (`HEAT.mate`, `HEAT.rest`). Friends at home see each other. Once in a
while there is a small trouble: a sneeze, a mate who wants the warm side, a young one that bites a tail.

**A silent host.** If the host sends nothing for ten seconds (a phone that fell asleep), the server lets the next bird
lead, so what is fed and warmed always counts. The sleeper leads again after its first word, from the newest season.

**Rain.** `src/rainsound.js` makes rain one drop at a time: dull taps on leaves, small round plops on the river, and a
hush from the forest far away. Among the trees you hear leaves, over the river you hear water. In light rain single drops
stand out; in heavy rain they melt together; afterwards the trees drip for about a minute. Quiet light rain comes and goes
in the calm stages and never starts the fish run (that follows `story.shower`). Lightning is rare and far: two soft glows,
one thin fork, and thunder that rolls in seconds later. It follows the season's clock, so a Realm sees the same one.

**What you hear.** `src/airsound.js` follows the hour: small birds sing most from dawn to mid-morning, jackals and a dog
answer each other far off at dusk, and crickets and cicadas (*cheeveedu*) carry the night. All stay well below the river.
Within about 165 m of a factory they fade out, and a low hum takes their place: silence is the warning.

**What is solid** (`src/solid.js`). The builders hand over the same parts they draw (`solid.parts`), so a wall is felt
exactly where it is seen. Plants and stones that stand in many copies are `solid.stand`: trunks and branches thicker than a
finger as tapering limbs, stones by their triangles. Moving things (houseboat, canoes, the tipping nets) are `solid.mover`
and are felt in their own space. Nothing is worked out until the bird is close. The bird is a ball of 15 cm that moves in
small steps, so even a stoop cannot pass a wall. It slides, bounces a little and is turned along the wall, so nobody beats
against it. `CONFIG.solid` says when a touch becomes a thud and when it costs strength. Wires, twigs, leaves and people do
not stop it. The camera is kept on the bird's side of walls and roofs.
The ground is felt as it is drawn (`groundH` in `world.js`), not by the smooth formula behind it (`terrainH`), which can be
metres away between the corners of the big triangles. Flying hard into a slope or the nest bank is a crash like any other.

**Fine flying** (`src/skill.js`). While the bird is fast, it notes how close each solid thing came and on which side. Two
things on opposite sides (the water counts as one) make a gap; the room between them, the speed and how sharply it turned
give 1 to 5. A touch within 0.4 s spoils it. The server pays out of a store that refills slowly (`dare` in `rules.js`), and
the popup shows what was really paid. A hard crash takes 1 to 3 points (`crash`), only the flyer's own and never below
zero; the Realm's level never falls.

**How the bird is built to fly** (`src/plumage.js`, `Bird.animate`). An open wing hangs on three bones (upper arm, forearm,
hand) and every feather is rooted on its front edge with its own bearing, so folding the bones slides the feathers shut
like a fan and stretching them parts the tips into fingers. A wing pose is `reach, lift, hand, twist, sweep, fan, flex, slot,
thumb`, and left and right get their own. Down stroke: stretched, tips bent up. Up stroke: wrist folded, feathers turned to
let the air through. Turning: it leans first (`steer`, bank from speed and turn rate, inner wing down), the inner wing is
drawn in, the outer one reaches, the tail spreads and twists against the turn, the head stays level and looks ahead. Slow:
wings and tail wide open, thumb up. Fast: swept back, tail shut. The body hangs a little nose up (`carriage`); that is only
looks, `headDir` leaves it out. The flying body shape (`fly`) is separate from the sitting one, measured from photographs.

**Held wings, low water, and the stoop.** Lift stands square to the path (`src/bird.js`), so a bird that holds its wings
trades height for speed: from 20 m it glides about 100 m. Opened at the end of a stoop, the same wings bend the fall into
a long fast sweep (`pull`), and speed won from height fades slowly. Within a wingspan of the water the air is squeezed
under the wings (`skim`): full lift at 0.6 of the speed, under half the drag, and a soft cushion. The river answers with a
pressed hollow, a wake and drops from the wing tips (`Water.under`). In the stoop `bird.stoop` runs from 0 to 1: every
feather pressed flat, a bullet, with the air streaming past (`src/wind.js`) and the wind louder and higher.

## The water

`src/water.js` is one flat grid that follows the camera. The world is drawn first without water;
the surface then bends that picture, darkens it with depth, and lays a mirrored render over it.
Up to twelve splashes send rings outward. `heightAt(x, z)` gives the small ambient waves, so lotus
pads and frogs bob with them.

**Below the surface** the health of the river is something you see. Clean water (`uFoul` 0) is clear, with shafts of sun,
nets of light on the bed, rounded stones, sand, soft plants, bank roots and sunken trees (`src/riverbed.js`). Dirt takes
the light first, then lays silt on the stones and turns the plants brown and thin. Under hyacinth (`uBloom`) it is a brown
dusk: a roof of matted dead leaves with beards of root hanging from it, and flakes of rot adrift.

## The season

Gift, nest, eggs, chicks, flood (`STAGES` in `src/story.js`). Each stage asks for something different: skill, then
gathering, then patience and taking turns, then plenty of fish, then calm flying in a storm. The host's browser keeps
the heat of the eggs (`HEAT`) and the hunger of the young (`HUNGER`); below 40% heat the eggs stop growing, and after 25
seconds stone cold one is lost. Every fish makes the young grow, more if they were well fed, and nothing fed is ever lost. Real kingfishers line
nothing: they lay on bare earth and fish bones, and the game says so. Both parents really do take turns on the eggs.

**The keeper.** The first to bring three fine fish keeps the family (`s.keeper`) and earns 2 more per fish, twig and
warm visit. If the keeper is gone for a minute, the bird that has brought most takes over.

**The Realm's level** (`levelOf` in `src/rules.js`) follows from every point ever earned, `team.life` on the server. It
never goes down, even when points are lost. The weekly board is for now; the level is what a family leaves behind.
In the code a Realm is still called `team`.

 Losing every egg does not end the game; you court again. The reason to come back is
the nest, not a punishment for leaving it. There are no streaks to lose.

## Why teams work

Three jobs exist at once: fishing, driving fish, guarding. One bird cannot do all three well. A driven fish counts
double, so waiting for each other pays. Calls are short and a little silly (whistle, laugh, belly-flop marks).

## The river's loop

Litter means fewer and sicker fish, so fewer points. Returning it earns coins, coins clean the stretch, clean
stretches hold more fish. The game never lectures; the player sees the grey water and the empty dive.

## Camera

Three views (`src/view.js`): 1 only the river ahead, 2 through the bird's eyes with a copy of its bill before the lens, 3 the
whole bird from behind. The first two follow the path, not the wing beats, and tilt a third of the bird's lean.

Leads the bird by a fraction of its velocity. Shows more sky when flying,
follows down when diving, and is clamped so the horizon never leaves a
sensible band. Far hills and the far shore use horizontal-only parallax so
the horizon line stays glued to the water.

## Day cycle

`palette(t)` interpolates keyframes for sky top, sky bottom, water tint,
deep tint and an ambient light level. Light below 1 multiplies the whole
frame with a bluish tint at the end of rendering; stars and fireflies
fade in below ~0.7.

## The phone as a controller

The computer shows a QR code with a fresh ten-letter code (`src/qr.js`). The phone opens `pad.html`; the `Pad` object on the
server introduces the two and then they talk directly (WebRTC). The direct line never repeats a lost message: each one holds the
lean, what is held and how often every button was pressed, so the next one makes up for it. Without a direct line the server
passes the messages on. If the phone is silent for half a second, everything is let go. The phone can only press what is in
`PRESSES` (`src/padlink.js`), and tilting never moves a sitting bird or breaks off a landing. The server stores nothing.
Full screen (`src/full.js`): iPhones may allow it only from a home screen icon, so the computer's browser keeps the code of the last
phone until **Disconnect**, and a code can also be typed on the phone. Buttons a thumb rests on are `held` in `src/lock.js`: the
browser never sees that finger, so it cannot select, copy or zoom.
Web Bluetooth was looked at and left out: iPhones do not have it, and a web page cannot be a Bluetooth controller.

## Four seasons
The first version told the same monsoon again and again. Now the year goes round: monsoon, after the rain, mist, dry, and the
monsoon again (`TALES` in `src/tales.js`, `s.tale` in the season). Each has its own weather, light, water level and five
steps, and each step is one of a few kinds of task (find, sit, gates, drop, haul, feed, fly), so a new story is mostly words.
Where things are is worked out from the season's number with `dice`, never sent, so friends always see the same places and
next year's are different. A bird that does a task sends `spot`; the host decides whether it counts. Most of it is what
kingfishers really do: they teach their young by dropping fish on the water, and they send them away to a stretch of their own.

## The first flight
Somebody who has never flown gets six steps (`src/first.js`): take off, turn, climb, catch the marked fish, stun it, take it
to your mate. Each waits until it is done. Until then all other lessons, markers and the eagle hold back, the first fish
cannot slip away or be a sick one, and a dive held near the marked fish leans towards it. None of that help stays afterwards.

## Places for a Realm's levels
Levels 2 to 10 each open one place (`SPOTS` in `src/places.js`, built in `src/spots.js`). They are made when the level is
reached, one thing at a time, so a phone that is still at level 1 pays nothing for them. They are solid, can be sat on, and
the narrow ones pay for skilful flying like any other gap. All of them are invented; the river they stand on is real.

Level 11 opens the upper river (z 700 to 2100, `UPPER` in `src/places.js`, built by `src/upper.js`), and levels 12 to 14 have
their places on it. It is one river with the old one, not a second map: the same course table, water and animals, so friends
can be on either part and still see each other. `reach.top` in `src/river.js` is where the river ends for now; it moves once,
when the last piece is built. The building is a generator run one step at a time during play, slowest step about 40 ms on a
laptop. With it open, memory grows by about 70 MB, so a Realm below level 5 never builds it.

Level 15 opens the Nilambur stretch the same way (z 2100 to 3400, `NILAMBUR`), about 48 MB more. `STRETCHES` lists them in
order, and `Stretch` in `src/upper.js` builds each one only after the one below it. The hanging bridge, Conolly's teak plot
(planted from 1846), the two landings and the bridge at Myladi stand where OpenStreetMap has them. The houses and the raft are
invented, and the stairway falls stand for the falls on the hill streams nearby, moved to the river. To add another stretch:
more numbers at the end of the course table in `src/river.js`, one more entry in `STRETCHES`, and a gate in `SPOTS`.
