// Keyboard + touch input. Game code only asks `input.is('flap')` / `input.once('pause')`.
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'flap', KeyW: 'flap', Space: 'flap',
  ArrowDown: 'dive', KeyS: 'dive', ShiftLeft: 'dive', ShiftRight: 'dive',
  KeyP: 'pause', Escape: 'pause',
  KeyM: 'mute', KeyR: 'restart', Enter: 'start', KeyH: 'help',
};

export class Input {
  constructor(canvas) {
    this.down = {};      // keyboard held
    this.pressed = {};   // keyboard pressed this frame
    this.held = {};      // touch buttons held
    this.pointers = new Map();
    this.buttons = [];   // [{action, x, y, r}] filled by the HUD each frame
    this.touchSeen = false;
    this.pointerTap = false;

    window.addEventListener('keydown', (e) => {
      const a = KEYMAP[e.code];
      if (!a) return;
      if (!this.down[a]) this.pressed[a] = true;
      this.down[a] = true;
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      const a = KEYMAP[e.code];
      if (a) this.down[a] = false;
    });
    window.addEventListener('blur', () => { this.down = {}; this.held = {}; this.pointers.clear(); });

    const pos = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') this.touchSeen = true;
      const p = pos(e);
      const b = this.hit(p.x, p.y);
      this.pointers.set(e.pointerId, b ? b.action : null);
      if (!b) this.pointerTap = true;
      this.recompute();
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      const p = pos(e);
      const b = this.hit(p.x, p.y);
      this.pointers.set(e.pointerId, b ? b.action : null);
      this.recompute();
    });
    const up = (e) => { this.pointers.delete(e.pointerId); this.recompute(); };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
  }

  hit(x, y) {
    for (const b of this.buttons) {
      if ((x - b.x) ** 2 + (y - b.y) ** 2 <= (b.r * 1.3) ** 2) return b;
    }
    return null;
  }

  recompute() {
    this.held = {};
    for (const a of this.pointers.values()) if (a) this.held[a] = true;
  }

  is(action) { return !!(this.down[action] || this.held[action]); }
  once(action) { return !!this.pressed[action]; }

  endFrame() { this.pressed = {}; this.pointerTap = false; }
}
