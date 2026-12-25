// Full screen, which phones do in two ways: by asking the browser, or (iPhones) from an icon on the home screen.
import { APP } from './device.js';

const root = document.documentElement;
export const canFill = () => !!(root.requestFullscreen || root.webkitRequestFullscreen);
export const filled = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
export const installed = () => APP || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || (matchMedia('(display-mode: fullscreen)').matches && !filled());
export const onFill = (f) => { for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, f); };
export async function fill(on) {
  try {
    if (!on) return void await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    if (!canFill() || filled()) return; await (root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen()); await screen.orientation?.lock?.('landscape');
  } catch { /* some browsers will not turn the screen; fine */ }
}
