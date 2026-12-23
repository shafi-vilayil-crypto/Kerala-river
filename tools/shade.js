// For the browser console, after lab.js: the same view without and with the soft shade, side by side, and what it costs.
export async function pair(draw, w = 640) {
  const G = window.G, out = []; for (const plain of [true, false]) { G.pipeline.plain = plain; G.pipeline.fresh = true; draw(); const c = document.createElement('canvas'), src = G.renderer.domElement; c.width = w; c.height = Math.round(w * src.height / src.width); G.draw(1 / 60); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); out.push(c); }
  let box = document.getElementById('pair'); if (!box) { box = document.createElement('div'); box.id = 'pair'; box.style.cssText = 'position:fixed;inset:0;z-index:99;display:flex;flex-wrap:wrap;align-content:flex-start;background:#000'; document.body.append(box); } box.append(...out);
}
