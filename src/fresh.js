// Says when a newer version of the game is out while this page is still running an old one.
// tools/build.sh writes the same mark into index.html and version.json; without a mark (the local preview) nothing is asked.
export function fresh() {
  const mine = document.querySelector('meta[name="version"]')?.content; if (!mine) return () => {}; let shut = '', last = 0, box = null;
  const show = (v) => {
    if (box) box.remove(); box = document.createElement('div'); box.id = 'fresh'; box.dataset.v = v; box.setAttribute('role', 'status'); const t = document.createElement('span'), go = document.createElement('button'), x = document.createElement('button'); t.textContent = 'A new version of Ponman is ready'; go.type = x.type = 'button'; go.textContent = 'Update'; go.className = 'go'; x.textContent = '×'; x.setAttribute('aria-label', 'Close'); box.append(t, go, x);
    go.addEventListener('click', (e) => { e.stopPropagation(); go.textContent = 'Updating…'; go.disabled = true; location.reload(); }); x.addEventListener('click', (e) => { e.stopPropagation(); shut = v; box.remove(); box = null; }); document.body.append(box);
  };
  const ask = async (soon) => { const now = Date.now(); if (document.hidden || now - last < (soon ? 5000 : 60000)) return; last = now; try { const r = await fetch('/version.json', { cache: 'no-store' }), v = r.ok && (await r.json()).v; if (typeof v === 'string' && /^[a-f0-9]{12}$/.test(v) && v !== mine && v !== shut && box?.dataset.v !== v) show(v); } catch { /* no line: ask again later */ } };
  setInterval(() => ask(), 240000); document.addEventListener('visibilitychange', () => ask()); setTimeout(() => ask(), 8000); return () => ask(true); // the line to the server also drops when a new version goes out
}
