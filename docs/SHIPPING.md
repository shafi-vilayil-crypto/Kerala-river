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

## Limits of the free plan

100,000 server requests and 13,000 GB-seconds of server time a day
([Cloudflare's list](https://developers.cloudflare.com/durable-objects/platform/pricing/)). By our estimate that
is 20 to 29 hours of *shared* flying a day, added up over all teams. Flying alone uses almost none. Past the
limit, teams cannot connect until 00:00 UTC and everyone plays alone. The paid plan removes that ceiling.
