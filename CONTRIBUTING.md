# Contributing to Ponman

Thanks for stopping by. This is a small game and it should stay
easy to read and easy to run. A few things that keep it that way:

## Put your village on the map

You do not need to be a programmer for this one. Every place on the river is one line in
[`src/places.js`](src/places.js), and the top of that file explains each word:

```js
{ z: -286, name: 'Areekode', local: 'അരീക്കോട്', build: 'ghat', side: -1 },
```

You can edit the file on GitHub in the browser. A check then runs by itself and says in plain words if
something does not fit. Places must be real, on this stretch of the river, and not somebody's private home.
Take them from [OpenStreetMap](https://www.openstreetmap.org) or your own knowledge, never from Google Maps:
its terms do not allow copying. Treat temples, mosques and churches with respect.

No time to edit? Open an issue with *Suggest a place* and somebody else can add it.

## Ground rules

- **Zero build step, one dependency.** Plain ES modules and three.js.
  If you want to add another library, open an issue first and make the case.
- **Assets must be CC0 or your own**, small, and listed in `assets/CREDITS.md`.
- **Tunables go in `src/config.js`**, not as magic numbers in logic.
- **One creature, one class.** New animals live in `src/creatures.js`
  (or a new file under `src/` if they get big) and plug into `Creatures`.
- **The world is y-up, in metres**: the water surface is `y = 0` and the river
  runs along z.
- Match the existing style: 2-space indent, semicolons, single quotes.

## Running locally

```bash
npm start   # or: python3 -m http.server 8765
```

Then open http://localhost:8765. `npm run check` finds the usual mistakes. `npm run team` starts the game
with its team server, and `npm test` checks that server while it runs. For the rest, play it. Open the page with `?debug=1`, then in the console poke `game.bird`, `game.world`,
`game.creatures`, or set `game.dayT = 0.8` to jump to night.

## What is hard to get accepted

- Anything copied from another game, film or brand, or an asset without a clear free licence.
- Adverts, trackers, paid advantages, or anything that asks players for personal details.
- Points given by the browser. Only the server gives points, or the team board means nothing.
- Big rewrites that nobody asked for. Open an issue first.

By sending a change you agree that it is published under the [MIT licence](LICENSE) of this project.

## Submitting a change

1. Fork, branch, make the change.
2. Play for a couple of minutes: fly, dive clean, dive flat, catch, feed,
   knock a crab off the bank, return some litter, perch.
3. Open a pull request. A short GIF or screenshot helps a lot for visual changes.
4. Describe what it *feels* like, not just what it does.

## Ideas

See [docs/ROADMAP.md](docs/ROADMAP.md). Things marked *good first issue*
are small and self-contained.

## Code of conduct

Be kind, be curious, assume good faith. Harassment of any kind is not welcome.
