# Publishing

The game runs on Cloudflare Workers: `dist/` holds the files, `server/worker.js` the teams and the board.

```bash
npx wrangler login     # once, opens the browser
npm run ship           # checks, builds dist/ and publishes it
```

The account to publish to is named in `.env`, which is never put in the repository:
`CLOUDFLARE_ACCOUNT_ID=...`. Your own copy of the game needs your own account.

`tools/build.sh` copies only `index.html`, `style.css`, `manifest.webmanifest`, `src/` and `assets/`. Nothing else in this folder is published.

- **Go back to the version before:** `npx wrangler rollback`
- **See errors live:** `npx wrangler tail`
- **Take it down:** `npx wrangler delete` (this also deletes all teams and scores)

## Safety

- **What the browser may load** is listed in `tools/build.sh` (Content-Security-Policy). Anything new from another address must be added there, or browsers refuse it. three.js is checked against its fingerprint in `index.html`; change both together.
- **Limits per internet address** are in `wrangler.jsonc` (`ratelimits`): questions, lines opened and new Realms per minute. They are approximate and counted per Cloudflare location.
- **A bad name on the board:** put the Realm's id in `server/hidden.js` and publish. The word list is in `src/rules.js`.
- **Points can be faked.** The game runs in the players' browsers, so the server only limits how fast points come. Never give prizes for them.
- **Watching:** the Cloudflare dashboard, Workers & Pages, `ponman`, Metrics. Numbers near the limits below mean the paid plan or a quieter day.

- **A weak line:** if a file of the game does not arrive, the front door loads the page again by itself, up to four times, and remembers the name and the press on the button (`lost` in `src/door.js`).

## Stars and notes from players

Players can give stars and write a note (menu, **Rate**; the game also asks once by itself after ten minutes of flying).

```bash
npm run notes          # the average, what people loved, and every note
```

They are kept in a small database, `ponman-notes`, which the first publish creates. No address of the game gives
them out: only somebody logged in to the Cloudflare account can read them. Notes are text from strangers, so do not
open links in them without care. Everybody is offered the same coffee button, however many stars they give.

**The coffee button** shows once `COFFEE` in `src/config.js` holds the address of your page, and then publish.

## Limits of the free plan

100,000 server requests and 13,000 GB-seconds of server time a day
([Cloudflare's list](https://developers.cloudflare.com/durable-objects/platform/pricing/)). By our estimate that
is 20 to 29 hours of *shared* flying a day, added up over all teams. Flying alone uses almost none. Past the
limit, teams cannot connect until 00:00 UTC and everyone plays alone. The paid plan removes that ceiling.
