// Where the game runs: on a web page, or inside the phone app (see docs/APP.md). The app build sets
// window.PONMAN_APP before anything else loads; on the web it is not there, and everything here answers
// as it always did.
const app = globalThis.PONMAN_APP || null;
export const APP = !!app;
// The address friends are sent, and where the team server answers. The app's own files live on the phone,
// so it has to be told which site it belongs to. Without one it plays alone.
export const SITE = app ? app.site || `${location.origin}/` : globalThis.location ? `${location.origin}${location.pathname}` : '';
export const SERVER = SITE && new URL(SITE).origin;

// Which picture a phone should start with, from the name of its graphics chip. These are estimates from the
// chips' classes. watchSpeed in main.js still steps down from here if the phone cannot keep up, and never up,
// so an unknown chip starts in the middle.
const ORDER = ['high', 'fine', 'medium', 'light', 'low', 'least'];
export function levelFor(gpu = '', memory = 8) {
  const n = (re) => { const m = re.exec(gpu); return m ? +m[1] : 0; }; let at = 'medium';
  const adreno = n(/Adreno[^\d]*(\d{3})/i), mali = n(/Mali-G(\d+)/i), xclipse = n(/Xclipse (\d+)/i);
  if (adreno) at = adreno >= 740 ? 'high' : adreno >= 730 ? 'fine' : adreno >= 700 ? 'light' : adreno >= 650 ? 'medium' : adreno >= 630 ? 'light' : adreno >= 610 || adreno === 540 ? 'low' : 'least';
  else if (/Immortalis|Mali-G1\b/i.test(gpu)) at = 'high';
  else if (mali) at = mali >= 900 || (mali >= 710 && mali < 900) ? 'fine' : mali >= 610 ? 'light' : mali === 76 || mali === 77 || mali === 78 ? 'medium' : mali === 68 || mali === 71 || mali === 72 ? 'light' : mali === 57 ? 'low' : 'least';
  else if (/Mali-T|Mali-4|PowerVR (Rogue|SGX)/i.test(gpu)) at = 'least';
  else if (xclipse) at = xclipse >= 900 ? 'fine' : 'light';
  else if (/Apple/i.test(gpu)) at = 'high';
  const atMost = memory <= 2 ? 'least' : memory <= 3 ? 'low' : 'high';
  return ORDER[Math.max(ORDER.indexOf(at), ORDER.indexOf(atMost))];
}

let level = null;
export function startLevel(renderer) {
  if (!APP) return 'high'; if (level) return level;
  const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
  return level = levelFor(String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), navigator.deviceMemory);
}
// phones that also get smaller textures and a smaller shadow picture, since they run out of memory first
export const weak = (renderer) => ['low', 'least'].includes(startLevel(renderer));
