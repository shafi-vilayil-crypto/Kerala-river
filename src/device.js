// Where the game runs: on a web page, or inside the phone app (see docs/APP.md). The app build sets
// window.PONMAN_APP before anything else loads; on the web it is not there, and everything here answers
// as it always did. What the device can carry is found out in ready.js, the same way for both.
const app = globalThis.PONMAN_APP || null;
export const APP = !!app;
// The address friends are sent, and where the team server answers. The app's own files live on the phone,
// so it has to be told which site it belongs to. Without one it plays alone: the app would answer its own questions
// with its first page, so they go to an address that never exists.
export const SITE = app ? app.site || `${location.origin}/` : globalThis.location ? `${location.origin}${location.pathname}` : '';
export const SERVER = app && !app.site ? 'https://ponman.invalid' : SITE && new URL(SITE).origin;
