// Keeps a phone's own gestures out of the way: no zooming, no selecting, no copying, no menu on a long press.
// iPhones do not listen to the page's own "no zoom" setting, so every way is stopped here by hand.
// taps: what still needs an ordinary tap. scrolls: what may still be moved up and down with one finger.
// held: buttons a thumb may rest on. The browser never sees that finger; lifting it on the button presses it.
export function lock(taps, scrolls, held = '') {
  const typing = 'input, textarea, select', on = (e, q) => !!(e.target && e.target.closest && e.target.closest(q)), stop = (e) => { if (e.cancelable) e.preventDefault(); }, hard = { passive: false, capture: true };
  for (const n of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) document.addEventListener(n, stop, hard);
  document.addEventListener('touchstart', (e) => { if (held && on(e, held)) return stop(e); if (e.touches.length > 1 && !on(e, taps)) return stop(e); if (!on(e, `${taps}, ${scrolls}, ${typing}`)) stop(e); }, hard); // the page still hears the finger, only the browser does not act on it
  document.addEventListener('touchmove', (e) => { if ((held && on(e, held)) || e.touches.length > 1 || !on(e, `${scrolls}, ${typing}`)) stop(e); }, hard);
  let last = 0; document.addEventListener('touchend', (e) => { if (held && on(e, held)) { stop(e); const b = e.target.closest(held), t = e.changedTouches[0], under = t && document.elementFromPoint(t.clientX, t.clientY); if (under && b.contains(under)) b.click(); return; } const quick = e.timeStamp - last < 350; last = e.timeStamp; if (quick && !on(e, `${taps}, ${typing}`)) stop(e); }, hard); // a double tap zooms
  for (const n of ['selectstart', 'copy', 'cut', 'dragstart', 'contextmenu']) document.addEventListener(n, (e) => { if (!on(e, typing)) stop(e); }, hard);
  const clear = () => { const s = window.getSelection && getSelection(); if (s && !s.isCollapsed && !on({ target: document.activeElement }, typing)) s.removeAllRanges(); }; document.addEventListener('selectionchange', clear);
}
