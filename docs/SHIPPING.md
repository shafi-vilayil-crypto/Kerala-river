# Publishing

The game runs on Cloudflare Workers: `dist/` holds the files, `server/worker.js` the teams and the board.

```bash
npx wrangler login     # once, opens the browser
npm run ship           # checks, builds dist/ and publishes it
```

The account to publish to is named in `.env`, which is never put in the repository:
`CLOUDFLARE_ACCOUNT_ID=...`. Your own copy of the game needs your own account.

`tools/build.sh` copies only the pages (`index`, `pad`, `admin`) with their styles, `manifest.webmanifest`, `src/` and `assets/`. Nothing else in this folder is published.

A first visit loads the light files in `assets/light/`; the full pictures follow while people fly (`src/assets.js`). After changing any picture or model run `python3 tools/build_light.py` (numpy and Pillow), or players start with the old one.

- **Go back to the version before:** `npx wrangler rollback`
- **See errors live:** `npx wrangler tail`
- **Take it down:** `npx wrangler delete` (this also deletes all teams and scores)

## Safety

- **What the browser may load** is listed in `tools/build.sh` (Content-Security-Policy). Anything new from another address must be added there, or browsers refuse it. three.js is checked against its fingerprint in `index.html`; change both together.
- **Limits per internet address** are in `wrangler.jsonc` (`ratelimits`): questions, lines opened and new Realms per minute. They are approximate and counted per Cloudflare location.
- **A bad name on the board:** hide the Realm on the owner's page (below), or put its id in `server/hidden.js` and publish. The word list is in `src/rules.js`.
- **Points can be faked.** The game runs in the players' browsers, so the server only limits how fast points come. Never give prizes for them.
- **Watching:** the Cloudflare dashboard, Workers & Pages, `ponman`, Metrics. Numbers near the limits below mean the paid plan or a quieter day.

- **A weak line:** if a file of the game does not arrive, the front door loads the page again by itself, up to four times, and remembers the name and the press on the button (`lost` in `src/door.js`).

## Stars and notes from players

Players can give stars and write a note (menu, **Rate**; the game also asks once by itself after ten minutes of flying).

```bash
npm run notes          # the average, what people loved, and every note
```

They are kept in a small database, `ponman-notes`, which the first publish creates. Only the
owner's page (below) and somebody logged in to the Cloudflare account can read them. Notes are text from strangers, so do not
open links in them without care. Everybody is offered the same coffee button, however many stars they give.

**The coffee button** shows once `COFFEE` in `src/config.js` holds the address of your page, and then publish.

## The owner's page

`/admin` shows how many people come and fly each day, the stars and notes, and the Realms. It can mark or delete a
note, hide a Realm from the board, and put a short message on the front page. It stays shut until you set a password:

```bash
npm run password       # at least 16 characters; run it again to change it
```

The password lives only in Cloudflare's secret store. Never put it in a file, and do not share it: whoever has it can
delete notes. The page forgets it when its tab is closed.

**What is counted** (`server/count.js`): sums per day of visitors, newcomers, phones, flights, minutes and loading
time. No names, no numbers for browsers, no internet addresses. The browser remembers by itself whether it was already
counted today. Like points, the counts can be faked, so read them as a good guess. Server load and errors are in the
Cloudflare dashboard, Workers & Pages, `ponman`.

## Limits of the free plan

100,000 server requests and 13,000 GB-seconds of server time a day
([Cloudflare's list](https://developers.cloudflare.com/durable-objects/platform/pricing/)). By our estimate that
is 20 to 29 hours of *shared* flying a day, added up over all teams. Flying alone uses almost none. Past the
limit, teams cannot connect until 00:00 UTC and everyone plays alone. The paid plan removes that ceiling.

The files of the game are free and without limit, however many people come. There is a third limit, 100,000 database rows
written a day, and it is the first one a crowd meets: we estimate 30 rows for a five-minute visit, so about 3,000 visits.
That is why the board hears of a Realm only every two minutes (`post` in `server/worker.js`). For a big day take the
paid plan before the crowd comes, and set a spending limit in the dashboard.

## Keeping it light

- The river is built in short steps (`grow()` in `src/main.js` and `src/world.js`, run by `pace()` in `src/ready.js`). A new part of the world needs its own `yield`, or slow phones freeze while loading.
- What is under water or too small belongs on layer 2: the mirror skips it. Scanned models need a `simpler()` copy for far away.
- Long sums (sounds) run in the worker `src/soundwork.js`.
- The first picture quality is chosen by device in `src/ready.js`; `watchSpeed()` in `src/main.js` lowers it only when that really helps.
