// Television sets and tablets often carry a browser that is years old. Say so at once, instead of loading for ever.
// Written in the oldest JavaScript there is, because it has to run exactly there.
(function () {
  var S = window.HTMLScriptElement, gl = null, c = document.createElement('canvas');
  try { gl = c.getContext('webgl2'); } catch (e) { gl = null; }
  var maps = S && S.supports ? S.supports('importmap') : true; // the few that have maps but cannot say so pass the next line
  window.tooOld = !maps || !window.DecompressionStream || !Object.hasOwn ? 'browser' : !gl ? 'graphics' : '';
  if (gl) { var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
  if (!window.tooOld) return;
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('startButton'), p = document.createElement('p'), l = document.getElementById('loading');
    b.disabled = true; b.textContent = 'This device cannot show the river'; if (l) l.hidden = true; document.getElementById('padButton').hidden = true;
    p.id = 'tooOld'; p.setAttribute('role', 'alert'); p.textContent = window.tooOld === 'browser' ? 'The browser here is too old for the game. Update it, or open this page on a newer phone, tablet or laptop.' : 'The 3D graphics the game needs (WebGL 2) are switched off or missing here. Try another browser, or a newer phone, tablet or laptop.';
    b.parentNode.parentNode.insertBefore(p, b.parentNode);
  });
})();
