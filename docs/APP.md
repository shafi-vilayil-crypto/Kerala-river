# The phone app

The app is the web game, wrapped with [Capacitor](https://capacitorjs.com). There is one copy of the game: `index.html`,
`style.css`, `src/` and `assets/`. The app build copies them into `app/www`, adds three.js from npm in place of the CDN
address, and adds `app/app.js`. `npm start`, `npm run build` and `npm run ship` know nothing about `app/`.

```bash
cd app
npm install
npm test           # the app's own checks
npm run apk        # app/android/app/build/outputs/apk/debug/app-debug.apk
npm run phone      # builds, installs and starts it on a phone connected by USB
```

You need Node 22 or newer, and for Android, Android Studio, which brings Java and the Android SDK.

## Playing with the web players

Put the address of the live game in `.env`, next to the Cloudflare account: `PONMAN_SITE=https://...`. Without it the app
plays alone. The live server must also be a version that lets the app in (`APPS` in `server/worker.js`), so publish that first.

An older app talks to newer web players. When you change what is sent between players (`src/net.js`, `src/rules.js`,
`server/worker.js`), keep the old messages working until people have updated the app.

## What differs from the web

| | |
| --- | --- |
| `src/device.js` | the only place that knows which one is running |
| Picture | starts at a level chosen from the name of the phone's graphics chip, then steps down if it is slow. `least`, half-size textures and a smaller shadow picture are for weak phones in the app only. The table of chips is an estimate, not measured on phones |
| Back button | closes a page, rests, then leaves the app |
| Invite links | open in the browser; in the app, paste them on the first screen |

If the web game moves to another three.js version, the app build stops and says what to run.

## Before the Play Store

- `com.ponman.game` (in `capacitor.config.json` and `android/`) can never change after the first upload.
- A release needs its own signing key. Keep it out of the repository and keep a copy safe.
- The store asks for a privacy page: the app sends a nickname, a Realm name and a random key to the team server, and voice goes directly between players.

## iPhone

You need a Mac with Xcode and its iOS platform. `app/ios` is the Xcode project; Capacitor's parts come through Swift Package
Manager, so CocoaPods is not needed.

```bash
cd app
npm install
npm run ios        # compiles for iPhone without signing: a check that needs no Apple ID
npm run xcode      # builds the web files and opens the project in Xcode
npm run iphone     # builds, installs and starts it on an iPhone, once signing is set
```

Signing: in Xcode choose the App target, Signing & Capabilities, and your own Team. Xcode writes the team into
`project.pbxproj`; leave that line out of commits. With a free Apple ID the app stops opening after 7 days; run it again.

After changing the game, use one of these commands again: Xcode's Run button alone does not collect the new web files.
