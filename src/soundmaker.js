// Asks the worker (soundwork.js) for a sound. Where a browser has no such workers, the same steps run here instead, in
// slices of a few milliseconds between the frames.
let worker = null, broken = false, n = 0; const open = new Map();
const here = async (gen, o) => { let out, t = performance.now(); for (const v of gen(o)) { if (v) out = v; if (performance.now() - t > 3) { await new Promise((r) => setTimeout(r, 0)); t = performance.now(); } } return out; };
const fail = () => { broken = true; worker?.terminate(); worker = null; for (const j of open.values()) here(j.gen, j.o).then(j.done, j.no); open.clear(); };
export function make(gen, o) {
  if (!worker && !broken) try { worker = new Worker(new URL('./soundwork.js', import.meta.url), { type: 'module' }); worker.onerror = (e) => { e.preventDefault?.(); fail(); }; worker.onmessage = ({ data }) => { const j = open.get(data.id); open.delete(data.id); j?.done(data.out); }; } catch { broken = true; }
  if (broken) return here(gen, o);
  return new Promise((done, no) => { open.set(++n, { gen, o, done, no }); worker.postMessage({ id: n, kind: gen.name, o }); });
}
