# Playing together

A Realm (`team` in the code) is a family of kingfishers sharing one nest, one river and one level; up to four fly at once. The invite link holds a 7-letter code.
Only somebody with the link can join, so it works like a house key. The code is taken out of the page's address as soon as you fly, so a copied address gives nothing away. Whoever made the Realm can make a new link (the old one stops; a pass is added to the code) or remove somebody, on the Invite page.

**The front door** (`src/door.js`) works before the forest has loaded. It lists the Realm you are invited to and the
Realms this browser has flown for, with who is playing now and how many are offline, and asks again every six seconds.
Press the button early and you are let in as soon as the river is ready. With nobody there you start on your own; the
catch still counts for the Realm. Anyone who holds the link can see these names (`/api/team/CODE`).

- **One player's browser runs the animals and the season** (the host). The others follow. If the host leaves or
  switches tab, the next bird takes over within a moment.
- **The server alone gives points and coins** (`server/worker.js`, rules in `src/rules.js`), and limits how
  often each can be earned. It cannot see every dive, so a determined cheat could still claim ordinary catches at that limit.
- **Alone, almost nothing is sent.** Positions travel only when two or more birds are awake.
- **No server, no problem.** The game then plays alone and keeps your season in the browser.
- **No text chat.** Eight fixed calls (`src/calls.js`), in Malayalam with English. Names are filtered and shown on a public board.

## Your own words

`src/words.js`. Enter, or "Write your own" in the list of calls, or the Calls sheet on the phone controller. At most 60 characters.
They go to the birds flying in the same Realm and are stored nowhere, on the server or in a friend's browser. The server allows
five in ten seconds and takes out line breaks and invisible characters (`tidy` in `src/rules.js`). A friend's messages can be hidden
until the page is loaded again. The text is only ever shown as text, so a link in it cannot be clicked.

## Voice

Off until a player turns it on. `src/voice.js`. Each player picks a way to talk, kept on their device:

- **Hold to talk** (the default): silent unless T, or the Talk button, is held.
- **Open call**: the microphone stays open like a telephone. T or the button mutes and unmutes it. It is also silent while
  the page is hidden or on the title screen. Friends see who is speaking and who is muted.

- Voices go straight between browsers (WebRTC, encrypted). The team server passes the introductions.
- Without a direct line after four seconds (many mobile networks do not allow one), the sound goes through the team server until there is one: `src/voiceline.js`, 60 ms pieces of 16 kHz ADPCM, sent only while somebody speaks. The server hands them only to the friends they are for and keeps nothing. It is encrypted on the way to and from the server, but unlike the direct line it is not closed to the server itself.
- Two players are connected only when **both** have voice on, because a direct line shows each device the other's internet address.
- To find its own public address, a browser with voice on asks Cloudflare's free STUN server.
- Some strict networks, mostly mobile ones, block direct lines. The game says so and the calls still work. A paid relay (TURN) would fix that.
- Anyone in the team can be muted. Nothing is recorded.

## What is stored

On the server: names, team name, points, season, river health and a random key per player. No email, no
password. A nest nobody visits for 120 days is deleted. In the browser: the same key, names and progress.
Clearing the browser's data loses the link to your bird.

The board starts again every Monday, Indian time.
