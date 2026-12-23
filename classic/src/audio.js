// Tiny synthesised sound set — no audio files, so nothing to license or load.
export class AudioFx {
  constructor() { this.ctx = null; this.muted = false; }

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.45;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; }
  }

  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  noise(dur, freq, q, gain, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = q;
    if (slideTo) bp.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(bp); bp.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur + 0.05);
  }

  tone(freq, dur, type, gain, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  splash(i = 0.5) {
    this.noise(0.25 + 0.4 * i, 1200 - 500 * i, 0.7, 0.35 * i + 0.08, 400);
    this.tone(140, 0.25, 'sine', 0.18 * i, 50);
  }
  exitWater() { this.noise(0.18, 2500, 1.2, 0.08, 900); }
  flap() { this.noise(0.07, 420, 1.5, 0.035); }
  chirp(delay = 0) {
    if (!this.ctx || this.muted) return;
    setTimeout(() => { this.tone(3200, 0.07, 'sine', 0.09, 4200); }, delay);
  }
  catchFx() { this.tone(900, 0.07, 'square', 0.05, 1500); this.noise(0.1, 3000, 2, 0.05); }
  feed() { this.chirp(0); this.chirp(90); this.chirp(180); this.tone(520, 0.25, 'triangle', 0.08, 780); }
  hiss() { this.noise(0.7, 4200, 0.6, 0.13); }
  thud() { this.tone(90, 0.15, 'sine', 0.3, 40); this.noise(0.08, 200, 1, 0.1); }
  croak() { this.tone(160, 0.12, 'sawtooth', 0.05, 110); }
  eggLost() { this.tone(300, 0.5, 'triangle', 0.15, 90); }
  gasp() { this.noise(0.4, 900, 0.8, 0.12, 300); }
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.35, 'triangle', 0.12), i * 130)); }
}
