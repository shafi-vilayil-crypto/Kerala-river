// Every sound is worked out here, with no audio files, so there is nothing to license or load.
import { murmur, WATER } from './watersound.js';
import { AirSound } from './airsound.js';
import { clamp } from './util.js';
export class AudioFx {
  constructor(levels) { this.ctx = null; this.muted = false; this.levels = levels; }

  // the sliders in Settings: 0 is silent, 50 as intended, 100 nearly three times that
  volume(levels) { this.levels = levels; if (!this.ctx) return; const t = this.ctx.currentTime, k = (v) => (v / 50) ** 1.5; this.stream.gain.setTargetAtTime(k(levels.river), t, 0.05); this.rest.gain.setTargetAtTime(k(levels.rest), t, 0.05); this.wild.gain.setTargetAtTime(k(levels.wild ?? 50), t, 0.05); }

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.45;
      this.muffle = this.ctx.createBiquadFilter(); this.muffle.type = 'lowpass'; this.muffle.frequency.value = 18000;
      this.master.connect(this.muffle); this.muffle.connect(this.ctx.destination);
      this.stream = this.ctx.createGain(); this.rest = this.ctx.createGain(); this.wild = this.ctx.createGain(); this.wild.connect(this.master); this.stream.connect(this.master); this.rest.connect(this.master); this.volume(this.levels); // the river, and everything else
      const len = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      // a steady bed: river low down, wind that rises with speed
      const bed = (freq, q) => { const n = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); n.buffer = this.noiseBuf; n.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; n.connect(f); f.connect(g); g.connect(this.rest); n.start(); return { f, g }; };
      this.air = bed(1100, 0.3); this.air.g.disconnect(); this.air.g.connect(this.stream); this.wind = bed(500, 0.5); this.shower = bed(3400, 0.3); this.water = {}; this.living = new AirSound(this, this.wild); this.fillRiver().then(() => this.living.fill());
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
  ambient(speed, height, under, inside, dt, place = { rock: 0, bank: 20, flood: 0 }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, on = this.muted ? 0 : 1, set = (p, v) => p.setTargetAtTime(v, t, 0.12);
    set(this.muffle.frequency, under ? 480 : inside ? 1400 : 18000);
    const near = 1 / (1 + Math.max(height, 0) * 0.09), shore = clamp(1 - place.bank / 14, 0, 1), wild = Math.max(place.rock, place.flood), W = this.water, vol = (k, v) => { if (W[k]) W[k].g.gain.setTargetAtTime(on * v, t, 0.5); };
    vol('brook', under ? 0.35 : near * (0.33 + 0.22 * shore + 0.28 * wild)); vol('deep', under ? 0.9 : near * (0.07 + 0.04 * shore + 0.36 * wild)); vol('drops', under ? 0 : near * (0.05 + 0.13 * shore + 0.1 * wild));
    set(this.air.g.gain, on * (under ? 0.02 : near * (0.004 + 0.03 * wild))); const gust = 0.7 + 0.3 * Math.sin(t * 1.3) * Math.sin(t * 0.47 + 1);
    set(this.wind.g.gain, on * (under ? 0 : Math.min(speed / 34, 1) ** 2 * 0.17 * gust)); set(this.wind.f.frequency, 320 + speed * 22);
    if (this.living) this.living.update(dt, { t: place.t ?? 0.1, works: place.works || 0, rain: place.rain || 0, hush: under ? 0.12 : inside ? 0.45 : 1 });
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

  // Going under, as in a film: a light splash swells, the water closes over it and shuts out everything bright, and
  // what is left is the slow, deep pressure of the river and a few bubbles going up. i: how hard, 0 … 1.
  splash(i = 0.5) {
    if (!this.ctx || this.muted) return; const c = this.ctx, t = c.currentTime + 0.005, shut = t + 0.10 + 0.09 * i, deep = i ** 1.4, long = 0.7 + 1.1 * i, out = this.hall(), gain = (to) => { const g = c.createGain(); g.gain.value = 0; g.connect(to); return g; };
    for (const side of [-1, 1]) { // the splash: two streams of noise, a little left and a little right
      const n = c.createBufferSource(), f = c.createBiquadFilter(), h = c.createBiquadFilter(), p = c.createStereoPanner(), g = gain(p); n.buffer = this.noiseBuf; f.type = 'lowpass'; f.Q.value = 0.4; h.type = 'highpass'; h.frequency.value = 170; p.pan.value = side * 0.55; p.connect(out); n.connect(f); f.connect(h); h.connect(g);
      f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(7200, shut - 0.03); f.frequency.exponentialRampToValueAtTime(260, shut + 0.09); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.10 + 0.24 * i, shut - 0.02); g.gain.exponentialRampToValueAtTime(0.012, shut + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, shut + 0.6); n.start(t, Math.random() * 0.9); n.stop(shut + 0.65);
    }
    for (const [from, to, v, type] of [[78, 47, 0.37, 'sine'], [66, 43.6, 0.23, 'sine'], [148, 94, 0.11, 'triangle']]) { // the pressure: two low notes that beat slowly against each other, and one that small speakers can play
      const o = c.createOscillator(), g = gain(out); o.type = type; o.connect(g); o.frequency.setValueAtTime(from, shut - 0.04); o.frequency.exponentialRampToValueAtTime(to, shut + 0.28); g.gain.setValueAtTime(0.0001, shut - 0.04); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v * deep), shut + 0.07); g.gain.setTargetAtTime(v * deep * 0.55, shut + 0.16, 0.22); g.gain.setTargetAtTime(0, shut + 0.3 + long * 0.35, long * 0.2); o.start(shut - 0.04); o.stop(shut + 0.4 + long * 1.5);
    }
    { const n = c.createBufferSource(), f = c.createBiquadFilter(), g = gain(out); n.buffer = this.noiseBuf; n.connect(f); f.connect(g); f.type = 'lowpass'; f.frequency.setValueAtTime(210, shut); f.frequency.exponentialRampToValueAtTime(75, shut + long); g.gain.setValueAtTime(0.0001, shut - 0.02); g.gain.exponentialRampToValueAtTime(0.0002 + 0.5 * deep, shut + 0.08); g.gain.setTargetAtTime(0, shut + 0.2, long * 0.3); n.start(shut - 0.02, Math.random() * 0.2); n.stop(shut + Math.min(1.7, long * 1.5)); } // water moving past
    for (let k = Math.round(4 + 11 * i), at = shut + 0.12; k > 0; k--) { // bubbles, each a drop of sound that rises in pitch
      at += 0.02 + Math.random() * 0.11; const o = c.createOscillator(), p = c.createStereoPanner(), g = gain(p), f = 260 + Math.random() ** 2 * 620, d = 0.05 + Math.random() * 0.06; p.pan.value = Math.random() * 1.4 - 0.7; p.connect(out); o.connect(g); o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f * 1.7, at + d); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime((0.012 + 0.03 * Math.random()) * (0.4 + i), at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + d); o.start(at); o.stop(at + d + 0.01);
    }
  }
  // Somebody else's dive, heard from above the water: only a small splash, softer the farther away. k: 0 … 1.
  splashNear(k) { if (k > 0.03) { this.noise(0.22, 1500, 0.8, 0.10 * k, 600); this.noise(0.10, 3200, 1.2, 0.03 * k, 1800); } }
  // a dark, wide room for the dive to sound in; made once
  hall() {
    if (this.room) return this.room; const c = this.ctx, n = Math.round(c.sampleRate * 1.5), b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let s = 0; for (let j = 0; j < n; j++) { const u = j / n; s += (Math.random() * 2 - 1 - s) * (0.16 * (1 - u) ** 2 + 0.012); d[j] = s * (1 - u) ** 2.2; } }
    const into = c.createGain(), v = c.createConvolver(), wet = c.createGain(); v.buffer = b; wet.gain.value = 0.32; into.connect(this.rest); into.connect(v); v.connect(wet); wet.connect(this.rest); return this.room = into;
  }
  // Coming up again: the sound opens, and drops fall off the feathers.
  exitWater() {
    if (!this.ctx || this.muted) return; const c = this.ctx, t = c.currentTime + 0.005, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.noiseBuf; f.type = 'lowpass'; n.connect(f); f.connect(g); g.connect(this.hall()); f.frequency.setValueAtTime(320, t); f.frequency.exponentialRampToValueAtTime(5200, t + 0.13); f.frequency.exponentialRampToValueAtTime(1500, t + 0.4); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.085, t + 0.09); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42); n.start(t, Math.random()); n.stop(t + 0.45);
    for (let k = 0, at = t + 0.16; k < 6; k++) { at += 0.03 + Math.random() * 0.09; const o = c.createOscillator(), q = c.createGain(), w = 1100 + Math.random() * 1500; o.connect(q); q.connect(this.rest); o.frequency.setValueAtTime(w, at); o.frequency.exponentialRampToValueAtTime(w * 1.35, at + 0.03); q.gain.setValueAtTime(0.0001, at); q.gain.exponentialRampToValueAtTime(0.012, at + 0.005); q.gain.exponentialRampToValueAtTime(0.0001, at + 0.04); o.start(at); o.stop(at + 0.05); }
  }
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
  caw(v = 1) { const n = 2 + Math.floor(Math.random() * 2), f = 560 + Math.random() * 130; for (let i = 0; i < n; i++) setTimeout(() => { this.tone(f, 0.21, 'sawtooth', 0.030 * v, f * 0.78); this.tone(f * 2.02, 0.19, 'square', 0.008 * v, f * 1.6); this.noise(0.2, 1500, 2.2, 0.05 * v, 1050); }, i * 330); }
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
