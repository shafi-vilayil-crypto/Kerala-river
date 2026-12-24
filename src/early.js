// The first script to arrive, before the front door's own (src/door.js). On a slow line people press the button while
// the door is still on its way; without this the browser would load the page again and forget the press.
window.early = { pressed: false, door: false };
document.addEventListener('submit', (e) => {
  if (window.early.door) return; e.preventDefault(); window.early.pressed = true;
  const b = document.getElementById('startButton'); b.disabled = true; b.textContent = 'You are in. Getting ready…';
});
// The door's script did not arrive at all: load the page again, a few times, keeping what was typed and pressed.
window.addEventListener('error', (e) => {
  if (e.target?.id !== 'door' || window.early.door) return; const $ = (id) => document.getElementById(id); let n = 0;
  try { n = Number(sessionStorage.getItem('ponman.tries')) || 0; } catch { n = 9; }
  if (n >= 4) { const b = $('startButton'); b.disabled = false; b.textContent = 'No connection. Try again'; b.type = 'button'; b.addEventListener('click', () => { try { sessionStorage.removeItem('ponman.tries'); } catch { /* no storage */ } location.reload(); }); return; }
  setTimeout(() => { try { const typed = [$('myName').value, $('teamName').value]; sessionStorage.setItem('ponman.tries', n + 1); sessionStorage.setItem('ponman.door', JSON.stringify({ at: Date.now(), choice: null, pressed: window.early.pressed, typed })); } catch { /* no storage, no memory */ } location.reload(); }, 1400 * 2 ** n);
}, true);
