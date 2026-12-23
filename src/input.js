const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', Space: 'flap', KeyE: 'sit', KeyF: 'eat', // in the air up and flap are the same; on a perch up walks and flap flies
  ArrowDown: 'dive', KeyS: 'dive', ShiftLeft: 'dive', ShiftRight: 'dive',
  KeyP: 'pause', Escape: 'pause', KeyM: 'mute', KeyB: 'board', KeyJ: 'journal', KeyI: 'invite', KeyC: 'river', KeyX: 'letgo', Digit1: 'say1', Digit2: 'say2', Digit3: 'say3', Digit4: 'say4', Digit5: 'say5', Digit6: 'say6', Digit7: 'say7', Digit8: 'say8', KeyT: 'talk', KeyO: 'settings', Enter: 'start', KeyH: 'help', KeyV: 'view', KeyQ: 'quality',
};

export class Input {
  constructor() {
    this.down = {}; this.pressed = {}; this.held = {}; this.tap = false; this.touchSeen = false; this.look = { x: 0, y: 0 };
    window.addEventListener('keydown', (e) => {
      const a = KEYMAP[e.code]; if (!a || e.metaKey || e.ctrlKey || e.target.closest?.('input, textarea')) return; // typing a name is not flying
      if (!this.down[a]) this.pressed[a] = true;
      this.down[a] = true;
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => { const a = KEYMAP[e.code]; if (a) this.down[a] = false; });
    window.addEventListener('blur', () => { this.down = {}; this.held = {}; });
    const touch = document.getElementById('touch');
    for (const b of touch.querySelectorAll('button')) {
      const a = b.dataset.action;
      const on = (e) => { e.preventDefault(); if (!this.held[a]) this.pressed[a] = true; this.held[a] = true; b.classList.add('held'); };
      const off = (e) => { e.preventDefault(); this.held[a] = false; b.classList.remove('held'); };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
    }
    const first = (e) => { if (e.pointerType !== 'mouse') { this.touchSeen = true; touch.style.display = 'flex'; } };
    window.addEventListener('pointerdown', first, { passive: true });
    // Looking around: the mouse just moves, a finger drags. Only over the picture itself, not the buttons.
    // A click on the picture holds the mouse, as in other 3-D games, so the view can turn round and round; Esc lets it go.
    const at = new Map(), canvas = document.getElementById('game'), cap = (v) => Math.max(-160, Math.min(160, v)); this.zoom = 0; this.mouse = false; let apart = 0;
    window.addEventListener('pointermove', (e) => {
      if (this.locked) { this.look.x += cap(e.movementX); this.look.y += cap(e.movementY); return; } const was = at.get(e.pointerId); at.set(e.pointerId, [e.clientX, e.clientY]); if (!was || e.target !== canvas) return;
      if (e.pointerType === 'mouse') this.mouse = true; else if (at.size > 1) { const [p, q] = [...at.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (apart) this.zoom += (apart - d) / 160; apart = d; return; } // two fingers: nearer or further
      this.look.x += e.clientX - was[0]; this.look.y += e.clientY - was[1];
    }, { passive: true });
    window.addEventListener('pointerdown', (e) => { apart = 0; at.set(e.pointerId, [e.clientX, e.clientY]); }, { passive: true }); for (const k of ['pointerup', 'pointercancel']) window.addEventListener(k, (e) => { apart = 0; if (e.pointerType !== 'mouse') at.delete(e.pointerId); }, { passive: true }); document.addEventListener('pointerleave', () => at.clear());
    canvas.addEventListener('click', (e) => { if (e.pointerType && e.pointerType !== 'mouse' || !this.mayHold || this.locked || !canvas.requestPointerLock) return; try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* the view still turns with the plain mouse */ } });
    canvas.addEventListener('wheel', (e) => { if (!this.mayHold) return; e.preventDefault(); this.zoom += Math.max(-60, Math.min(60, e.deltaY)) / 220; }, { passive: false });
    document.getElementById('overlay').addEventListener('click', (e) => { if (!e.target.closest('form, a, button, input, label')) this.tap = true; });
  }
  get locked() { return document.pointerLockElement === document.getElementById('game'); }
  letGo() { if (this.locked) document.exitPointerLock(); }
  is(a) { return !!(this.down[a] || this.held[a]); }
  any() { return ['left', 'right', 'up', 'flap', 'dive'].some((a) => this.is(a)); }
  once(a) { return !!this.pressed[a]; }
  endFrame() { this.pressed = {}; this.tap = false; }
}
