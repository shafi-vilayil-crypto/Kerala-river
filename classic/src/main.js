// Boot, game loop, camera and render order. Start reading here.
import { CONFIG } from './config.js';
import { clamp, approach, dist, rand } from './util.js';
import { Input } from './input.js';
import { AudioFx } from './audio.js';
import { Water } from './water.js';
import { Particles } from './particles.js';
import { World, palette } from './world.js';
import { Kingfisher } from './kingfisher.js';
import { Creatures } from './creatures.js';
import { HUD } from './hud.js';

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new Input(canvas);
    this.fx = new AudioFx();
    this.hud = new HUD();
    this.wall = 0; // wall-clock seconds (unaffected by slow-mo/pause)
    this.reset();
    this.state = 'title';
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.last = performance.now();
    requestAnimationFrame((ts) => this.loop(ts));
  }

  reset() {
    this.world = new World();
    this.water = new Water(this.world.wallX, this.world.waterX1);
    this.particles = new Particles();
    this.bird = new Kingfisher(this.world.wallX - 170, this.world.bankTop - 16);
    this.bird.perchOn(this.world.bankTop - this.bird.r, 'ground');
    this.creatures = new Creatures(this.world, this.water);
    this.cam = { x: this.bird.x + 200, y: this.bird.y - 40 };
    this.time = 0; this.dayT = 0.1; this.score = 0;
    this.timeScale = 1; this.slow = 0; this.shake = 0;
    this.hud.toasts = [];
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = window.innerWidth; this.H = window.innerHeight;
    this.canvas.width = Math.floor(this.W * dpr);
    this.canvas.height = Math.floor(this.H * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  toast(text, color) { this.hud.toast(text, color); }
  slowmo(scale, seconds) { this.timeScale = Math.min(this.timeScale, scale); this.slow = seconds; }
  lose() { if (this.state === 'play') { this.state = 'over'; } }

  loop(ts) {
    const raw = Math.min((ts - this.last) / 1000, 1 / 30);
    this.last = ts;
    this.wall += raw;
    this.update(raw);
    this.render();
    this.input.endFrame();
    requestAnimationFrame((t) => this.loop(t));
  }

  update(raw) {
    const input = this.input;
    if (input.once('mute')) { this.fx.muted = !this.fx.muted; this.toast(this.fx.muted ? 'Muted' : 'Sound on'); }
    if (input.once('help')) this.hud.showHelp = !this.hud.showHelp;

    const begin = input.once('start') || input.once('flap') || input.pointerTap;
    if (this.state === 'title') {
      if (begin) { this.fx.init(); this.fx.resume(); this.state = 'play'; this.toast('Feed the chicks. Guard the eggs.'); }
    } else if (this.state === 'play') {
      if (input.once('pause')) this.state = 'paused';
      if (input.once('restart')) { this.reset(); this.state = 'play'; }
    } else if (this.state === 'paused') {
      if (input.once('pause') || begin) this.state = 'play';
    } else if (this.state === 'over' || this.state === 'won') {
      if (input.once('restart') || begin) { this.reset(); this.state = 'play'; }
    }
    if (this.state === 'paused') return;

    if (this.slow > 0) this.slow -= raw;
    else this.timeScale = approach(this.timeScale, 1, 7, raw);
    const dt = raw * this.timeScale;

    this.time += dt;
    this.dayT = (this.dayT + dt / CONFIG.day.lengthSeconds) % 1;
    this.world.update(dt);
    this.water.update(dt);
    this.bird.update(dt, input, this.world, this.water, this);
    this.creatures.update(dt, this.bird, this);
    this.creatures.tryCatch(this.bird, this);
    this.particles.update(dt, this.water);
    this.checkNest();
    this.hud.update(raw);
    this.shake = approach(this.shake, 0, 6, raw);

    // camera: lead the bird, show more sky when flying, follow down when diving
    const b = this.bird;
    const tx = b.x + clamp(b.vx * 0.35, -220, 220);
    const ty = b.y + (b.inWater ? 40 : -70) + clamp(b.vy * 0.15, -120, 160);
    const rate = b.inWater ? 5 : 4;
    this.cam.x = approach(this.cam.x, tx, rate, raw);
    this.cam.y = approach(this.cam.y, ty, rate, raw);
    this.cam.x = clamp(this.cam.x, this.W / 2, this.world.width - this.W / 2);
    this.cam.y = clamp(this.cam.y, -760 + this.H * 0.25, CONFIG.world.maxDepth - this.H * 0.35);

    if (this.state === 'play' && this.world.fed >= CONFIG.goal.feeds) {
      this.state = 'won'; this.fx.win(); this.score += this.world.eggs * 10;
    }
  }

  checkNest() {
    const b = this.bird, n = this.world.nest;
    if (b.carrying && dist(b.x, b.y, n.x - n.depth + 30, n.y) < 52) {
      const f = b.carrying;
      b.carrying = null;
      this.world.fed++;
      this.score += f.value;
      this.fx.feed();
      this.toast(`Chick fed with ${f.name.toLowerCase()}  +${f.value}`, '#ffe08a');
      for (let i = 0; i < 3; i++) this.particles.note(n.x - n.depth + 20 + rand(-10, 10), n.y - 10);
      if (this.world.fed === 3) this.toast('The eggs have hatched!', '#9be7ff');
    }
  }

  // ---------------------------------------------------------------- render
  render() {
    const ctx = this.ctx, W = this.W, H = this.H;
    const cam = this.cam, pal = palette(this.dayT);
    const shx = (Math.random() - 0.5) * this.shake, shy = (Math.random() - 0.5) * this.shake;
    const horizon = H / 2 - cam.y + shy;

    ctx.save();
    // 1. sky (screen space)
    this.world.drawSky(ctx, W, H, horizon, pal, this.dayT);
    this.world.drawClouds(ctx, W, horizon, cam.x, pal);

    // 2. far hills — horizontal parallax only, so the horizon stays put
    for (const [layer, px] of [[0, 0.1], [1, 0.22]]) {
      ctx.save();
      ctx.translate(W / 2 - cam.x * px + shx, H / 2 - cam.y + shy);
      const xa = cam.x * px - W / 2, xb = cam.x * px + W / 2;
      this.world.drawHills(ctx, xa, xb, pal, layer);
      ctx.restore();
    }
    // 3. far shore (mid layer)
    ctx.save();
    ctx.translate(W / 2 - cam.x * 0.5 + shx, H / 2 - cam.y + shy);
    this.world.drawMid(ctx, cam.x * 0.5 - W / 2, cam.x * 0.5 + W / 2, pal);
    ctx.restore();

    // 4. world space
    ctx.save();
    ctx.translate(W / 2 - cam.x + shx, H / 2 - cam.y + shy);
    const xa = cam.x - W / 2 - 60, xb = cam.x + W / 2 + 60;
    const bird = this.bird, water = this.water;
    const bedY = (x) => this.world.bedY(x);

    this.world.drawTerrain(ctx, xa, xb, pal);
    this.world.drawNest(ctx, pal);
    this.world.drawTrees(ctx, xa, xb, pal);

    // underwater pass (clipped to the water body so nothing leaks above the surface)
    const path = water.surfacePath(xa, xb, bedY);
    const birdUnder = bird.inWater;
    if (path) {
      ctx.save();
      ctx.clip(path);
      this.world.drawUnderwater(ctx, xa, xb, pal);
      this.creatures.drawUnder(ctx, water, xa, xb);
      if (birdUnder) bird.draw(ctx, pal);
      this.particles.drawUnder(ctx);
      ctx.restore();
      water.draw(ctx, path, xa, xb, pal);
    }

    this.world.drawLotus(ctx, xa, xb, water, pal);
    this.creatures.drawAbove(ctx, water, xa, xb, pal);
    if (!birdUnder) bird.draw(ctx, pal);
    this.particles.drawAbove(ctx);
    this.world.drawReeds(ctx, xa, xb, pal);
    this.world.drawFireflies(ctx, xa, xb, pal);
    ctx.restore();

    // 5. depth haze when the camera is underwater
    const surfScreen = H / 2 - cam.y;
    if (surfScreen < H) {
      const g = ctx.createLinearGradient(0, Math.max(surfScreen, 0), 0, H);
      g.addColorStop(0, 'rgba(10,40,60,0)');
      g.addColorStop(1, `rgba(5,25,45,${0.35 * clamp((cam.y + 100) / 500, 0, 1)})`);
      ctx.fillStyle = g; ctx.fillRect(0, Math.max(surfScreen, 0), W, H);
    }
    // 6. ambient light (dusk / night)
    if (pal.light < 0.99) {
      const l = pal.light;
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = `rgb(${255 * l * 0.92 + 20 * (1 - l) | 0},${255 * l * 0.95 + 30 * (1 - l) | 0},${255 * l + 95 * (1 - l) | 0})`;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();

    // 7. HUD
    this.hud.draw(ctx, W, H, this);
  }
}

const canvas = document.getElementById('game');
window.game = new Game(canvas);
