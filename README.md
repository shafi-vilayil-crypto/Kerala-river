# Ponman · പൊന്മാൻ

**Live one monsoon as a kingfisher on Kerala's Chaliyar River, alone or with up to three friends.**

Wait on a branch. Watch the water. Dive. Win a mate with three fish, guard the eggs from snakes, feed
the chicks and keep the crabs off them, and lead them out of the nest before the river rises. Bring back what people throw in the river
and it slowly fills with fish again.

No build step. Vanilla JavaScript and three.js (from a CDN).

```bash
npm start          # just the game, alone, on http://localhost:8765
npm run team       # the game and the team server, on http://localhost:8787
npm test           # checks the team server (needs npm run team in another window)
```

## How to play

| Action | Keys |
| --- | --- |
| Turn | ← → or A D |
| Flap | ↑, W or Space |
| Tuck and dive | hold ↓, S or Shift |
| Land on the marked spot: any branch, twig tip, palm, boat, net or railing | E, or glide onto it slowly |
| While sitting: look around · walk · fly off where you look | click, then turn the mouse (Esc frees it, the wheel zooms), or drag a finger (two to zoom) · ← → ↑ or A D W · Space |
| Afloat on the water: get out before the cold takes your strength | tap Space quickly |
| Let go of what you carry | X |
| Call to friends, in Malayalam | 1 fish here · 2 drive them to me · 3 guard the nest · 4 laugh · 5 come · 6 wait · 7 be careful · 8 brilliant |
| Talk to your team | hold T (the first press explains it and turns it on). Tap the team's names to mute or turn off |
| River · Teams · Journal · Invite | C · B · J · I |
| View · picture quality · mute · rest · help | V · Q · M · P · H |
| Settings: how loud the river, the birds and your friends are | O |
| Phone or tablet | buttons appear on the first touch |

- **Wait before you dive.** Fish shy away from movement above them. Sit still and they come up.
- **Go in clean.** Wings tucked and steep keeps your speed. A flat entry is a belly flop.
- **Big fish fight.** Land on a perch and beat the fish until it is still, or it slips away.
- **Plan it together.** A fish a friend drives toward you counts double.
- **Watch the neighbours.** Herons, egrets and storks steal. Rat snakes cross the grass for the eggs and need two pecks. Crabs swim over for the young; fly into them.
- **Choose where to fight.** Far from the nest a raider bites back hard, but the brood is safe. At the wall it hardly hurts you, but it may rush for the nest.

| Fish | Points |
| --- | --- |
| Paral | 1 |
| Manjakoori | 2 |
| Karimeen | 3 |
| Varaal | 5 |
| Kuyil | 10 |

One kind earns 2 extra each day. A fish that has swallowed plastic is worth 1.

## The river's health

The river has 14 stretches, each with its own litter. Dirty water holds fewer fish, some of them sick, and
a plastic bag can tangle a diving bird. Pick up a piece and drop it at a green bin by a house, road or landing:
2 points, 2 coins, and that stretch heals a little. Coins also come from fish, and pay for a village
clean-up day, a net across a drain, or new reeds. New litter drifts in every day, so a river stays healthy
only while someone looks after it. Each team has its own river.

Three stretches are choked by **water hyacinth** (kulavazha), which feeds on what drains into the river. Dives
there are dark and short of breath, and many of the fish are starved of air. Bring one home and your mate
throws it back and counts it against you; let it go in open water (X, or *Let go* on a phone) and it recovers.
35 coins send boats to pull half of the weeds out. A net across the drain keeps them from growing back fast.

## The fish farm and the fish run

A pond by the river has a board: **ഇവിടെ മീൻ പിടിക്കാൻ പാടില്ല**, no fishing here. A kingfisher cannot read, but the
owner has a slingshot and shoots when he sees you. Every five minutes or so he feeds his fish and goes in to eat,
and for about a minute the fish crowd at the top: *chakara*. Only a bird that sits by the house door hears him
getting up, so let a friend keep watch. A catch with a lookout counts double.

With the first rains, fish climb the paddy stream to lay their eggs (**ഊത്തകയറ്റം**, *ooththakayattam*), and a bamboo
trap closes their way. Eight bites open it, from one bird or several. That pays 8 points and coins, and for two
days more fish live in your river.

The amounts of litter and weeds, the farm and the stream are invented for the game. They are not a survey of the real Chaliyar.

## The map

The river follows a real 13 km reach of the Chaliyar near Areekode. Its course and width come from
[OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap contributors, ODbL. It is about
7 times shorter than in life and its bends are softened so you can fly them. Bridges, landings, the temple,
the mosque and the football ground stand near where the map has them, but their looks are made up. The
gorges, the heights and the nest bank are invented.

## Project layout

```
index.html        page and on-screen text
src/main.js       game loop and cameras   <- start here
src/config.js     numbers that decide how it feels
src/rules.js      points, prices and river health, shared by game and server
src/net.js        team connection, and playing without one
src/door.js       the first screen: your name, your teams, who is playing now
src/story.js      the season: mate, eggs, chicks, flood
src/friends.js    other players, the mate, the young
src/litter.js     litter, bins, carrying and tangling
src/hyacinth.js   the water weeds, and what they do to a dive
src/farm.js       the fish farm, its owner, and the fish run   (src/dug.js digs them, src/pond.js builds them)
src/person.js     the people: body, arms, slingshot
src/rice.js       what grows in the paddy   (src/paddy.js lays out its plots and bunds)
src/places.js     the villages, bridges and landings   <- add yours here
src/phone.js      small screens and full screen
src/river.js      the Chaliyar's course and widths
src/world.js      ground, sky, day and night, nest bank
src/flora.js  src/scenery.js  src/shore.js     plants, stones and boats, landmarks and the team board
src/bird.js  src/plumage.js                     flying and feathers
src/creatures.js  src/waders.js  src/crabs.js  src/snakes.js   other animals
src/perches.js    every place to sit, and walking along it
src/water.js  src/materials.js  src/render.js   how it is drawn
src/hud.js  src/journal.js  src/input.js  src/audio.js  src/particles.js
server/worker.js  the team server and leaderboard
classic/          the first, 2-D version
```

More: [design](docs/DESIGN.md) · [playing together](docs/MULTIPLAYER.md) · [publishing](docs/SHIPPING.md) ·
[ideas](docs/ROADMAP.md) · [contributing](CONTRIBUTING.md) · [credits](assets/CREDITS.md)

## License

Code: MIT, see [LICENSE](LICENSE). Assets and map data: see [credits](assets/CREDITS.md).
