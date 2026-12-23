// Every sound is worked out here, with no audio files, so there is nothing to license or load.
import { murmur, WATER } from './watersound.js';
import { clamp } from './util.js';
export class AudioFx {
  constructor(levels) { this.ctx = null; this.muted = false; this.levels = levels; }

  // the sliders in Settings: 0 is silent, 50 as intended, 100 nearly three times that
  volume(levels) { this.levels = levels; if (!this.ctx) return; const t = this.ctx.currentTime, k = (v) => (v / 50) ** 1.5; this.stream.gain.setTargetAtTime(k(levels.river), t, 0.05); this.rest.gain.setTargetAtTime(k(levels.rest), t, 0.05); }

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.45;
      this.muffle = this.ctx.createBiquadFilter(); this.muffle.type = 'lowpass'; this.muffle.frequency.value = 18000;
      this.master.connect(this.muffle); this.muffle.connect(this.ctx.destination);
      this.stream = this.ctx.createGain(); this.rest = this.ctx.createGain(); this.stream.connect(this.master); this.rest.connect(this.master); this.volume(this.levels); // the river, and everything else
      const len = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      // a steady bed: river low down, wind that rises with speed
      const bed = (freq, q) => { const n = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); n.buffer = this.noiseBuf; n.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; n.connect(f); f.connect(g); g.connect(this.rest); n.start(); return { f, g }; };
      this.air = bed(1100, 0.3); this.air.g.disconnect(); this.air.g.connect(this.stream); this.wind = bed(500, 0.5); this.shower = bed(3400, 0.3); this.water = {}; this.fillRiver();
    } catch (e) { this.ctx = null; }
  }

  // The river's three voices are worked out in small steps while the first seconds go by.
  async fillRiver() {
    const c = this.ctx, wait = () => new Promise((r) => setTimeout(r, 0)), play = (buffer, speed, to) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = buffer; s.loop = true; s.playbackRate.value = speed; g.gain.value = 0; s.connect(g); g.connect(to); s.start(0, Math.random() * buffer.duration); return { g, s }; };
    for (const k of ['brook', 'deep', 'drops']) {
      let out, t = performance.now(); for (const v of murmur(WATER[k])) { if (v) out = v; if (performance.now() - t > 4) { await wait(); t = performance.now(); } }
      const b = c.createBuffer(2, out[0].length, WATER[k].rate); out.forEach((d, i) => b.copyToChannel(d, i)); this.water[k] = play(b, 1, this.stream); if (k === 'drops') this.water.rain = play(b, 1.7, this.rest); // rain on water: the same drops, smaller and faster
    }
  }
  // the river steps back while a friend is talking
  duck(on) { if (this.ctx && !this.muted && on !== this.ducked) { this.ducked = on; this.master.gain.setTargetAtTime(on ? 0.16 : 0.45, this.ctx.currentTime, on ? 0.08 : 0.5); } }

  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  // called every frame
  // place: { rock 0 … 1 how much the river is squeezed between rocks, bank metres to the nearest shore, flood 0 … 1 }
  ambient(speed, height, under, night, inside, dt, place = { rock: 0, bank: 20, flood: 0 }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, on = this.muted ? 0 : 1, set = (p, v) => p.setTargetAtTime(v, t, 0.12);
    set(this.muffle.frequency, under ? 480 : inside ? 1400 : 18000);
    const near = 1 / (1 + Math.max(height, 0) * 0.09), shore = clamp(1 - place.bank / 14, 0, 1), wild = Math.max(place.rock, place.flood), W = this.water, vol = (k, v) => { if (W[k]) W[k].g.gain.setTargetAtTime(on * v, t, 0.5); };
    vol('brook', under ? 0.35 : near * (0.33 + 0.22 * shore + 0.28 * wild)); vol('deep', under ? 0.9 : near * (0.07 + 0.04 * shore + 0.36 * wild)); vol('drops', under ? 0 : near * (0.05 + 0.13 * shore + 0.1 * wild));
    set(this.air.g.gain, on * (under ? 0.02 : near * (0.004 + 0.03 * wild))); const gust = 0.7 + 0.3 * Math.sin(t * 1.3) * Math.sin(t * 0.47 + 1);
    set(this.wind.g.gain, on * (under ? 0 : Math.min(speed / 34, 1) ** 2 * 0.17 * gust)); set(this.wind.f.frequency, 320 + speed * 22);
    if (under || Math.random() > dt * (night ? 2.2 : 0.45)) return;
    if (night) { const f = 3800 + Math.random() * 500; for (let i = 0; i < 4; i++) setTimeout(() => this.tone(f, 0.05, 'sine', 0.012), i * 75); }
    else { const f = 1700 + Math.random() * 1900, n = 1 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) setTimeout(() => this.tone(f, 0.11, 'sine', 0.014, f * (0.75 + Math.random() * 0.6)), i * 170); }
  }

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
    src.connect(bp); bp.connect(g); g.connect(this.rest);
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
    o.connect(g); g.connect(this.rest);
    o.start(t); o.stop(t + dur + 0.05);
  }

  splash(i = 0.5) {
    this.noise(0.25 + 0.4 * i, 1200 - 500 * i, 0.7, 0.35 * i + 0.08, 400);
    this.tone(140, 0.25, 'sine', 0.18 * i, 50);
  }
  exitWater() { this.noise(0.18, 2500, 1.2, 0.08, 900); }
  step() { this.noise(0.025, 1500 + Math.random() * 900, 3, 0.022); }
  hiss() { this.noise(0.9, 5200, 0.8, 0.10, 3800); }
  flap() { this.noise(0.07, 420, 1.5, 0.035); }
  chirp(delay = 0) {
    if (!this.ctx || this.muted) return;
    setTimeout(() => { this.tone(3200, 0.07, 'sine', 0.09, 4200); }, delay);
  }
  catchFx() { this.tone(900, 0.07, 'square', 0.05, 1500); this.noise(0.1, 3000, 2, 0.05); }
  kiss(n = 1) { this.noise(0.05, 2600, 4, 0.06); this.tone(1500 + n * 180, 0.06, 'sine', 0.07, 2600 + n * 200); [0, 120, 240].forEach((t, i) => setTimeout(() => this.tone([784, 988, 1175][i] * (1 + (n - 1) * 0.06), 0.5, 'sine', 0.035), 60 + t)); }
  feed() { this.chirp(0); this.chirp(90); this.chirp(180); this.tone(520, 0.25, 'triangle', 0.08, 780); }
  // a kingfisher's whistle: a thin, falling 'chee'
  whistle(k = 1) { [0, 130, 250].forEach((t, i) => setTimeout(() => this.tone((5200 - i * 260) * k, 0.12, 'sine', 0.06, (4300 - i * 200) * k), t)); }
  chirps() { for (let i = 0; i < 7; i++) this.chirp(i * 85 + Math.random() * 40); }
  laugh() { for (let i = 0; i < 9; i++) setTimeout(() => this.tone(2900 - i * 130, 0.05, 'triangle', 0.09, 3500 - i * 150), i * 68); }
  call(k) { if (k === 'great') { this.whistle(1.2); setTimeout(() => this.laugh(), 380); } else if (k === 'care') this.alarm(); else if (k === 'wait') this.whistle(0.8); else if (k === 'come') { this.chirp(0); this.chirp(90); this.whistle(1.08); } else if (k === 'laugh') this.laugh(); else if (k === 'nest') { this.whistle(0.9); setTimeout(() => this.whistle(0.9), 420); } else if (k === 'drive') this.whistle(1.15); else { this.chirp(0); this.chirp(110); this.whistle(1); } }
  heron() { this.tone(230, 0.32, 'sawtooth', 0.07, 130); this.noise(0.3, 700, 1.2, 0.09, 380); }
  clack() { for (let i = 0; i < 4; i++) setTimeout(() => this.noise(0.03, 2600, 6, 0.2), i * 55); }
  whack() { this.tone(210, 0.06, 'triangle', 0.22, 90); this.noise(0.05, 900, 1.5, 0.2); }
  slap() { this.noise(0.16, 1500, 0.6, 0.3, 500); this.tone(170, 0.12, 'sine', 0.22, 70); }
  shout(v = 1) { for (const [f, to, at] of [[250, 330, 0], [300, 210, 210]]) setTimeout(() => { this.tone(f, 0.24, 'sawtooth', 0.09 * v, to); this.tone(f * 2.6, 0.2, 'triangle', 0.05 * v, to * 2.4); }, at); }
  cough(v = 1) { for (const [at, f] of [[0, 420], [190, 360]]) setTimeout(() => { this.noise(0.13, f * 2, 1.1, 0.26 * v, f); this.tone(f * 0.42, 0.1, 'sawtooth', 0.05 * v, f * 0.3); }, at); }
  twang(v = 1) { this.tone(190, 0.12, 'triangle', 0.16 * v, 90); this.noise(0.22, 2600, 3, 0.09 * v, 900); }
  eagle(v = 1) { [[1500, 2350, 0, 0.30], [1650, 2500, 380, 0.26], [2300, 1500, 700, 0.55]].forEach(([f, to, at, d]) => setTimeout(() => { this.tone(f, d, 'sine', 0.15 * v, to); this.tone(f * 2.01, d * 0.8, 'triangle', 0.025 * v, to * 2.01); }, at)); } // a thin, far-carrying whistle
  rush() { this.noise(1.1, 500, 1.2, 0.20, 2600); }
  gulp() { this.tone(210, 0.13, 'sine', 0.16, 95); this.noise(0.07, 500, 2, 0.05, 260); }
  crack() { this.tone(70, 0.28, 'sine', 0.4, 32); this.noise(0.10, 900, 0.8, 0.22, 200); this.noise(0.3, 160, 1, 0.14); }
  plop() { this.tone(520, 0.12, 'sine', 0.12, 180); this.noise(0.12, 1400, 1, 0.08); }
  alarm() { [0, 180, 360].forEach((t) => setTimeout(() => this.tone(4100, 0.09, 'square', 0.022, 3500), t)); }
  thunder() { this.noise(2.6, 130, 0.5, 0.55, 48); setTimeout(() => this.noise(2.2, 90, 0.5, 0.4, 40), 350); }
  rain(k, inside) { if (!this.ctx) return; this.shower.g.gain.setTargetAtTime(this.muted ? 0 : k * (inside ? 0.03 : 0.06), this.ctx.currentTime, 0.4); if (this.water.rain) this.water.rain.g.gain.setTargetAtTime(this.muted ? 0 : k * (inside ? 0.2 : 0.5), this.ctx.currentTime, 0.4); this.shower.f.frequency.setTargetAtTime(inside ? 500 : 3400, this.ctx.currentTime, 0.3); }
  thud() { this.tone(90, 0.15, 'sine', 0.3, 40); this.noise(0.08, 200, 1, 0.1); }
  croak() { this.tone(160, 0.12, 'sawtooth', 0.05, 110); }
  eggLost() { this.tone(300, 0.5, 'triangle', 0.15, 90); }
  gasp() { this.noise(0.4, 900, 0.8, 0.12, 300); }
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.35, 'triangle', 0.12), i * 130)); }
}
