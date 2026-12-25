// What only the phone app needs: the back button, quiet when it is put away, sharing, and joining by a link.
// The game itself is the web game, untouched. Capacitor puts its plugins on window.
import { door } from './src/door.js';
import { asked, keep } from './src/net.js';
import { CODE } from './src/rules.js';

const { App, Share } = window.Capacitor?.Plugins || {};

// Back closes a page, then rests, then leaves the app; it never drops you out of the air at once.
App?.addListener('backButton', () => {
  const g = door.game; if (g && (g.state === 'play' || (g.state !== 'title' && g.state !== 'paused'))) g.input.pressed.pause = true; else App.minimizeApp();
});

// A web view can go on sounding with the screen off.
document.addEventListener('visibilitychange', () => { const fx = door.game?.fx; if (document.hidden) fx?.ctx?.suspend(); else fx?.resume(); });

// Android's web view has no share sheet of its own.
if (Share && !navigator.share) navigator.share = (d) => Share.share({ title: d.title, text: d.text, url: d.url });

// Invite links open in the browser, so here they can be pasted.
const label = document.createElement('label'), box = document.createElement('input'); box.id = 'inviteLink'; box.placeholder = 'Paste it here'; box.autocapitalize = 'off'; box.spellcheck = false; label.append('Friend’s invite link', box);
document.querySelector('#start .go').before(label);
const join = () => {
  const code = (/[?&]t=([a-z0-9]+)/i.exec(box.value)?.[1] || box.value.trim()).toUpperCase(), pass = /[?&]p=([a-z0-9]+)/i.exec(box.value)?.[1] || ''; if (!CODE.test(code) || code === asked) return;
  keep.write('name', document.getElementById('myName').value.trim() || keep.read('name', '')); location.search = `?t=${code}${CODE.test(pass) ? `&p=${pass}` : ''}`;
};
box.addEventListener('input', join);
