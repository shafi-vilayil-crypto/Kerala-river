// The level: terrain, the mud bank with the nest, and all the procedural
// Kerala scenery (palms, paddy, mangrove, lotus, hills, a tiled-roof house,
// a Chinese fishing net on the far shore). Everything is drawn with canvas
// primitives — no image assets.
import { CONFIG } from './config.js';
import { TAU, clamp, lerp, smoothstep, mulberry32, mix, rgb } from './util.js';

// Day/night palette keyframes. t runs 0..1 over one full day.
const KEYS = [
  { t: 0.00, top: [45, 40, 95], bot: [255, 150, 95], water: [60, 110, 120], deep: [14, 42, 58], light: 0.62 },
  { t: 0.12, top: [92, 162, 232], bot: [205, 228, 240], water: [46, 132, 152], deep: [12, 60, 80], light: 1 },
  { t: 0.48, top: [70, 140, 225], bot: [195, 222, 240], water: [44, 125, 145], deep: [12, 58, 78], light: 1 },
  { t: 0.62, top: [112, 70, 130], bot: [255, 140, 82], water: [82, 78, 110], deep: [22, 30, 60], light: 0.8 },
  { t: 0.72, top: [8, 14, 42], bot: [22, 40, 82], water: [12, 30, 56], deep: [4, 14, 30], light: 0.42 },
  { t: 0.92, top: [8, 14, 42], bot: [28, 46, 88], water: [12, 30, 56], deep: [4, 14, 30], light: 0.42 },
  { t: 1.00, top: [45, 40, 95], bot: [255, 150, 95], water: [60, 110, 120], deep: [14, 42, 58], light: 0.62 },
];

export function palette(t) {
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].t <= t) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const u = smoothstep(a.t, b.t, t);
  return {
    top: mix(a.top, b.top, u), bot: mix(a.bot, b.bot, u),
    water: mix(a.water, b.water, u), deep: mix(a.deep, b.deep, u),
    light: lerp(a.light, b.light, u),
  };
}

export function dayLabel(t) {
  if (t < 0.08) return 'Dawn';
  if (t < 0.3) return 'Morning';
  if (t < 0.45) return 'Noon';
  if (t < 0.58) return 'Afternoon';
  if (t < 0.68) return 'Dusk';
  if (t < 0.95) return 'Night';
  return 'Dawn';
}

export class World {
  constructor() {
    const c = CONFIG.world;
    this.width = c.width;
    this.wallX = c.wallX;
    this.bankTop = c.bankTop;
    this.waterX1 = c.waterX1;
    this.nest = { x: c.wallX - 14, y: -140, r: 18, depth: 80 }; // tunnel goes `depth` px into the wall
    this.eggs = CONFIG.goal.eggs;
    this.fed = 0;

    // Branch perches (bank tops are perchable by default).
    this.perches = [
      { x0: 2572, x1: 2740, y: -300, kind: 'branch' },
      { x0: 4330, x1: 4460, y: -176, kind: 'branch' },
    ];

    const r = mulberry32(7);
    this.palms = [];
    for (let i = 0; i < 6; i++) {
      this.palms.push({ x: 50 + i * 92 + r() * 30, y: this.bankTop, h: 210 + r() * 120, lean: (r() - 0.5) * 0.5, seed: r() });
    }
    for (let i = 0; i < 6; i++) {
      const x = this.waterX1 + 90 + i * 85 + r() * 40;
      this.palms.push({ x, y: this.bedY(x), h: 190 + r() * 130, lean: (r() - 0.5) * 0.5, seed: r() });
    }
    this.bananas = [];
    for (let i = 0; i < 5; i++) this.bananas.push({ x: 120 + i * 95 + r() * 40, y: this.bankTop, s: 0.8 + r() * 0.5, seed: r() });

    // Mid layer lives in "mid space": screen x = W/2 + x - cam.x*0.5
    this.midPalms = [];
    for (let i = 0; i < 70; i++) {
      this.midPalms.push({ x: -900 + r() * (this.width * 0.5 + 1800), h: 110 + r() * 130, lean: (r() - 0.5) * 0.6, seed: r() });
    }
    this.midPalms.sort((a, b) => a.x - b.x);
    this.houses = [{ x: 620 }, { x: 1900 }, { x: 3150 }];
    this.nets = [{ x: 1300 }, { x: 2650 }];

    this.lotus = [];
    for (const cx of [1750, 3650, 5600]) {
      for (let i = 0; i < 9; i++) {
        this.lotus.push({ x: cx + (r() - 0.5) * 540, r: 16 + r() * 16, flower: r() < 0.3, phase: r() * TAU, rot: r() * TAU });
      }
    }
    this.weeds = [];
    for (let x = this.wallX + 180; x < this.waterX1 - 140; x += 34 + r() * 30) {
      this.weeds.push({ x, h: 40 + r() * 100, phase: r() * TAU, hue: r() });
    }
    this.reeds = [];
    for (let i = 0; i < 36; i++) {
      const left = i < 18;
      this.reeds.push({ x: left ? this.wallX + 10 + r() * 110 : this.waterX1 - 150 + r() * 200, h: 60 + r() * 80, phase: r() * TAU, left });
    }
    this.clouds = [];
    for (let i = 0; i < 14; i++) this.clouds.push({ x: r() * 2400, y: 40 + r() * 180, s: 0.6 + r() * 1.2, v: 4 + r() * 8 });
    this.stars = [];
    for (let i = 0; i < 120; i++) this.stars.push({ x: r(), y: r() * 0.7, s: 0.5 + r() * 1.5, tw: r() * TAU });
    this.fireflies = [];
    for (let i = 0; i < 26; i++) {
      this.fireflies.push({ x: i < 13 ? 60 + r() * 500 : this.waterX1 + 40 + r() * 400, y: -40 - r() * 160, ph: r() * TAU, sp: 0.5 + r() });
    }
    this.time = 0;
  }

  // Riverbed / ground height at x (y down). Land where the value is < 0.
  bedY(x) {
    const c = CONFIG.world;
    if (x < this.wallX) return this.bankTop;
    if (x < this.wallX + 420) return lerp(70, c.maxDepth, smoothstep(0, 1, (x - this.wallX) / 420));
    const flatEnd = this.width - 1300;
    if (x < flatEnd) return c.maxDepth - 20 + Math.sin(x * 0.004) * 25 + Math.sin(x * 0.013) * 10;
    if (x < this.waterX1) return lerp(c.maxDepth - 20, 0, smoothstep(0, 1, (x - flatEnd) / (this.waterX1 - flatEnd)));
    return lerp(0, c.rightBankTop, smoothstep(0, 1, (x - this.waterX1) / 320));
  }

  loseEgg(game) {
    if (this.eggs <= 0) return;
    this.eggs--;
    game.fx.eggLost();
    game.shake = 10;
    game.toast(this.eggs > 0 ? 'An egg was taken!' : 'The last egg is gone…', '#ff7a6a');
    if (this.eggs <= 0) game.lose();
  }

  update(dt) { this.time += dt; }

  // ------------------------------------------------------------------ sky
  drawSky(ctx, W, H, horizon, pal, dayT) {
    const g = ctx.createLinearGradient(0, 0, 0, Math.max(horizon, 1));
    g.addColorStop(0, rgb(pal.top));
    g.addColorStop(1, rgb(pal.bot));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // stars
    if (pal.light < 0.75) {
      const a = (0.75 - pal.light) / 0.33;
      for (const s of this.stars) {
        const tw = 0.6 + 0.4 * Math.sin(this.time * 2 + s.tw);
        ctx.fillStyle = `rgba(255,255,255,${a * tw})`;
        ctx.fillRect(s.x * W, s.y * horizon, s.s, s.s);
      }
    }
    // sun / moon
    const sunUp = dayT < 0.66;
    const ph = sunUp ? dayT / 0.66 : (dayT - 0.66) / 0.34;
    const sx = W * (0.12 + 0.76 * ph);
    const sy = horizon - Math.sin(ph * Math.PI) * horizon * 0.85 - 10;
    if (sunUp) {
      const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 160);
      sg.addColorStop(0, 'rgba(255,250,210,0.9)');
      sg.addColorStop(0.2, 'rgba(255,220,150,0.5)');
      sg.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = sg; ctx.fillRect(sx - 160, sy - 160, 320, 320);
      ctx.fillStyle = '#fff6d0';
      ctx.beginPath(); ctx.arc(sx, sy, 26, 0, TAU); ctx.fill();
    } else {
      ctx.fillStyle = '#e8ecf5';
      ctx.beginPath(); ctx.arc(sx, sy, 20, 0, TAU); ctx.fill();
      ctx.fillStyle = rgb(pal.top);
      ctx.beginPath(); ctx.arc(sx - 9, sy - 5, 17, 0, TAU); ctx.fill();
    }
  }

  drawClouds(ctx, W, horizon, camX, pal) {
    const t = this.time;
    ctx.fillStyle = `rgba(255,255,255,${0.75 * clamp(pal.light, 0.25, 1)})`;
    for (const c of this.clouds) {
      let x = (c.x + t * c.v - camX * 0.06) % (W + 400);
      if (x < 0) x += W + 400;
      x -= 200;
      const y = Math.min(c.y, horizon - 120);
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(x + i * 26 * c.s, y + Math.sin(i * 1.7) * 6 * c.s, 30 * c.s, 14 * c.s, 0, 0, TAU);
        ctx.fill();
      }
    }
  }

  // ------------------------------------------------------------------ hills (far layer)
  drawHills(ctx, xa, xb, pal, layer) {
    const col = layer === 0 ? mix(pal.bot, [40, 75, 70], 0.45) : mix(pal.bot, [30, 65, 50], 0.68);
    ctx.fillStyle = rgb(col);
    ctx.beginPath();
    ctx.moveTo(xa, 400);
    for (let x = xa; x <= xb; x += 16) {
      const y = layer === 0
        ? -230 - 110 * Math.sin(x * 0.0025) - 60 * Math.sin(x * 0.0071 + 2) - 20 * Math.sin(x * 0.019)
        : -140 - 70 * Math.sin(x * 0.0033 + 1) - 35 * Math.sin(x * 0.009 + 4) - 12 * Math.sin(x * 0.027);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(xb, 400);
    ctx.closePath();
    ctx.fill();
  }

  // ------------------------------------------------------------------ mid layer (far shore)
  drawMid(ctx, xa, xb, pal) {
    // far shore strip
    const shore = mix([38, 86, 46], pal.bot, 0.25);
    ctx.fillStyle = rgb(shore);
    ctx.fillRect(xa, -24, xb - xa, 30);
    ctx.fillStyle = rgb(mix(shore, [20, 40, 30], 0.4));
    ctx.fillRect(xa, -6, xb - xa, 12);
    for (const p of this.midPalms) {
      if (p.x < xa - 150 || p.x > xb + 150) continue;
      this.drawPalm(ctx, p.x, -22, p.h, p.lean, p.seed, true, pal);
    }
    for (const h of this.houses) if (h.x > xa - 200 && h.x < xb + 200) this.drawHouse(ctx, h.x, -22, pal);
    for (const n of this.nets) if (n.x > xa - 300 && n.x < xb + 300) this.drawCheenaVala(ctx, n.x, -12, pal);
  }

  drawHouse(ctx, x, y, pal) {
    const d = 1 - pal.light * 0.5;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = rgb(mix([235, 225, 200], [60, 60, 80], d));
    ctx.fillRect(-45, -38, 90, 38);
    ctx.fillStyle = rgb(mix([150, 62, 40], [50, 30, 40], d));
    ctx.beginPath(); ctx.moveTo(-58, -36); ctx.lineTo(-18, -72); ctx.lineTo(18, -72); ctx.lineTo(58, -36); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgb(mix([120, 48, 32], [40, 25, 35], d));
    ctx.beginPath(); ctx.moveTo(-18, -72); ctx.lineTo(0, -88); ctx.lineTo(18, -72); ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.light < 0.6 ? 'rgba(255,200,110,0.9)' : 'rgba(70,60,50,0.8)';
    ctx.fillRect(-30, -28, 12, 14); ctx.fillRect(18, -28, 12, 14);
    ctx.restore();
  }

  // Chinese fishing net (cheena vala) silhouette, Kochi-style.
  drawCheenaVala(ctx, x, y, pal) {
    const d = 1 - pal.light * 0.5;
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = rgb(mix([70, 50, 35], [20, 18, 30], d));
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, 0); ctx.lineTo(60, -120);
    ctx.moveTo(10, 0); ctx.lineTo(60, -120);
    ctx.moveTo(60, -120); ctx.lineTo(-150, -60);
    ctx.moveTo(60, -120); ctx.lineTo(150, -70);
    ctx.lineWidth = 2;
    ctx.moveTo(-150, -60); ctx.lineTo(-170, 0);
    ctx.moveTo(150, -70); ctx.lineTo(170, 0);
    ctx.moveTo(-150, -60); ctx.lineTo(150, -70);
    ctx.stroke();
    ctx.strokeStyle = rgb(mix([70, 50, 35], [20, 18, 30], d), 0.6);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-170, 0); ctx.quadraticCurveTo(0, 30, 170, 0);
    ctx.moveTo(-150, -60); ctx.quadraticCurveTo(0, -20, 150, -70);
    ctx.stroke();
    ctx.restore();
  }

  // ------------------------------------------------------------------ palms & plants
  drawPalm(ctx, x, y, h, lean, seed, far, pal) {
    const t = this.time;
    const d = 1 - pal.light * 0.6;
    ctx.save(); ctx.translate(x, y);
    const tipX = lean * h * 0.7, tipY = -h;
    const trunk = far ? mix([60, 70, 60], [25, 30, 45], d) : mix([110, 82, 52], [40, 32, 40], d);
    ctx.strokeStyle = rgb(trunk);
    ctx.lineWidth = (far ? 6 : 11) * (h / 260);
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(lean * h * 0.15, -h * 0.55, tipX, tipY); ctx.stroke();
    if (!far) {
      ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 2;
      for (let i = 1; i < 10; i++) {
        const u = i / 10;
        const px = lerp(lerp(0, lean * h * 0.15, u), lerp(lean * h * 0.15, tipX, u), u);
        const py = lerp(lerp(0, -h * 0.55, u), lerp(-h * 0.55, tipY, u), u);
        ctx.beginPath(); ctx.moveTo(px - 5, py); ctx.lineTo(px + 5, py); ctx.stroke();
      }
    }
    const fronds = far ? 6 : 8;
    for (let i = 0; i < fronds; i++) {
      const a = -Math.PI * 1.05 + (i / (fronds - 1)) * Math.PI * 1.1 + Math.sin(t * 1.4 + seed * 10 + i) * 0.045;
      const len = h * (far ? 0.4 : 0.46) * (0.85 + ((i * 7919 + seed * 100) % 10) / 40);
      const fx = tipX + Math.cos(a) * len, fy = tipY + Math.sin(a) * len + len * 0.45;
      const cx = tipX + Math.cos(a) * len * 0.55, cy = tipY + Math.sin(a) * len * 0.55 - len * 0.08;
      const green = far ? mix([36, 70, 46], [15, 25, 40], d) : mix(i % 2 ? [48, 125, 52] : [66, 150, 62], [18, 35, 40], d);
      ctx.strokeStyle = rgb(green);
      ctx.lineWidth = (far ? 5 : 7) * (h / 260);
      ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.quadraticCurveTo(cx, cy, fx, fy); ctx.stroke();
      if (!far) {
        ctx.lineWidth = 2;
        for (let k = 2; k <= 7; k++) {
          const u = k / 8;
          const px = lerp(lerp(tipX, cx, u), lerp(cx, fx, u), u);
          const py = lerp(lerp(tipY, cy, u), lerp(cy, fy, u), u);
          const nx = -(fy - tipY), ny = fx - tipX; const nl = Math.hypot(nx, ny) || 1;
          const ll = 14 * (1 - u * 0.5) * (h / 260);
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + nx / nl * ll, py + ny / nl * ll + ll * 0.6); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - nx / nl * ll, py - ny / nl * ll + ll * 0.6); ctx.stroke();
        }
      }
    }
    if (!far) {
      ctx.fillStyle = rgb(mix([130, 110, 50], [40, 35, 30], d));
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(tipX + i * 7 - 6, tipY + 8 + (i % 2) * 5, 5, 0, TAU); ctx.fill(); }
    }
    ctx.restore();
  }

  drawBanana(ctx, b, pal) {
    const d = 1 - pal.light * 0.6;
    const t = this.time;
    ctx.save(); ctx.translate(b.x, b.y); ctx.scale(b.s, b.s);
    ctx.strokeStyle = rgb(mix([120, 150, 70], [30, 40, 40], d));
    ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -70); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * 0.95 + i * 0.36 + Math.sin(t + b.seed * 9 + i) * 0.04;
      ctx.fillStyle = rgb(mix(i % 2 ? [60, 140, 60] : [80, 165, 70], [20, 35, 40], d));
      ctx.beginPath();
      ctx.moveTo(0, -70);
      ctx.quadraticCurveTo(Math.cos(a) * 60, -70 + Math.sin(a) * 60 - 25, Math.cos(a) * 95, -70 + Math.sin(a) * 95 + 30);
      ctx.quadraticCurveTo(Math.cos(a) * 55, -70 + Math.sin(a) * 55 + 12, 0, -62);
      ctx.fill();
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------ terrain (near layer)
  drawTerrain(ctx, xa, xb, pal) {
    const d = 1 - pal.light * 0.6;
    // ground body
    const g = ctx.createLinearGradient(0, -240, 0, 700);
    g.addColorStop(0, rgb(mix([120, 84, 52], [35, 28, 34], d)));
    g.addColorStop(0.5, rgb(mix([92, 66, 42], [25, 20, 28], d)));
    g.addColorStop(1, rgb(mix([45, 36, 30], [12, 10, 16], d)));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(xa, 1400);
    for (let x = xa; x <= xb; x += 8) {
      if (x < this.wallX && x + 8 >= this.wallX) {
        ctx.lineTo(this.wallX, this.bankTop);
        ctx.lineTo(this.wallX, this.bedY(this.wallX + 0.01));
        x = this.wallX - 8 + 0.01;
        continue;
      }
      ctx.lineTo(x, this.bedY(x));
    }
    ctx.lineTo(xb, this.bedY(xb));
    ctx.lineTo(xb, 1400);
    ctx.closePath();
    ctx.fill();

    // mud wall face texture
    if (xa < this.wallX + 20) {
      ctx.save();
      ctx.strokeStyle = 'rgba(0,0,0,0.14)';
      ctx.lineWidth = 3;
      for (let y = this.bankTop + 14; y < 60; y += 17) {
        ctx.beginPath(); ctx.moveTo(this.wallX - 70 + ((y * 13) % 30), y); ctx.lineTo(this.wallX - 2, y + 3); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (let i = 0; i < 9; i++) {
        const y = this.bankTop + 30 + i * 28, x = this.wallX - 6 - ((i * 37) % 40);
        ctx.beginPath(); ctx.ellipse(x, y, 4, 2.5, 0, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    // grass cap on land
    ctx.strokeStyle = rgb(mix([74, 150, 60], [20, 40, 35], d));
    ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath();
    let open = false;
    for (let x = xa; x <= xb; x += 8) {
      const y = this.bedY(x);
      const land = y < -2 && (x < this.wallX - 4 || x > this.waterX1 + 2);
      if (land) { if (!open) { ctx.moveTo(x, y - 2); open = true; } else ctx.lineTo(x, y - 2); }
      else open = false;
    }
    ctx.stroke();

    // paddy field rows on the right bank
    if (xb > this.waterX1 + 60) {
      ctx.lineWidth = 3;
      for (let row = 0; row < 5; row++) {
        ctx.strokeStyle = rgb(mix(row % 2 ? [110, 190, 70] : [80, 165, 60], [20, 40, 35], d));
        ctx.beginPath();
        const x0 = Math.max(xa, this.waterX1 + 80), x1 = xb;
        for (let x = x0; x <= x1; x += 10) {
          const y = this.bedY(x) - 4 - row * 9 + Math.sin(x * 0.2 + row) * 2;
          if (x === x0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
  }

  drawNest(ctx, pal) {
    const n = this.nest;
    const d = 1 - pal.light * 0.6;
    // tunnel cutaway
    ctx.fillStyle = rgb(mix([58, 40, 28], [18, 12, 16], d));
    ctx.beginPath();
    ctx.moveTo(this.wallX + 2, n.y - 16);
    ctx.lineTo(n.x - n.depth + 20, n.y - 16);
    ctx.arc(n.x - n.depth + 20, n.y, 24, -Math.PI / 2, Math.PI / 2, true);
    ctx.lineTo(this.wallX + 2, n.y + 16);
    ctx.closePath();
    ctx.fill();
    // hole entrance
    ctx.fillStyle = 'rgba(15,8,6,0.9)';
    ctx.beginPath(); ctx.ellipse(this.wallX, n.y, 10, 20, 0, 0, TAU); ctx.fill();
    // chamber contents
    const cx = n.x - n.depth + 18, cy = n.y + 10;
    const goalFeeds = CONFIG.goal.feeds;
    for (let i = 0; i < CONFIG.goal.eggs; i++) {
      const ex = cx - 10 + i * 11, ey = cy - 2 + (i % 2) * 3;
      if (i < this.eggs) {
        if (this.fed >= 3) { // chicks
          const bob = Math.sin(this.time * 6 + i * 2) * (this.fed > 0 ? 1.5 : 0);
          ctx.fillStyle = '#8c8a83';
          ctx.beginPath(); ctx.ellipse(ex, ey + bob, 6, 5, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = '#e9a23a';
          ctx.beginPath(); ctx.moveTo(ex + 4, ey - 3 + bob); ctx.lineTo(ex + 10, ey - 2 + bob); ctx.lineTo(ex + 4, ey + bob); ctx.fill();
          if (this.fed >= goalFeeds * 0.6) { ctx.fillStyle = '#2d7fd0'; ctx.beginPath(); ctx.ellipse(ex - 1, ey - 2 + bob, 5, 3, 0, 0, TAU); ctx.fill(); }
        } else {
          ctx.fillStyle = '#f3efe6';
          ctx.beginPath(); ctx.ellipse(ex, ey, 5, 6.5, 0.3, 0, TAU); ctx.fill();
        }
      }
    }
  }

  drawTrees(ctx, xa, xb, pal) {
    const d = 1 - pal.light * 0.6;
    // dead snag with perch branch (perch 0)
    if (xa < 2800 && xb > 2400) {
      const p = this.perches[0];
      ctx.strokeStyle = rgb(mix([120, 112, 100], [35, 32, 40], d));
      ctx.lineCap = 'round';
      ctx.lineWidth = 18;
      ctx.beginPath(); ctx.moveTo(2540, this.bedY(2540) + 10); ctx.quadraticCurveTo(2530, -120, 2556, -360); ctx.stroke();
      ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(2552, -286); ctx.quadraticCurveTo(2640, -300, p.x1, p.y + 4); ctx.stroke();
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(2550, -200); ctx.lineTo(2470, -250); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2556, -350); ctx.lineTo(2600, -420); ctx.stroke();
    }
    // mangrove with prop roots (perch 1)
    if (xa < 4700 && xb > 4000) {
      const p = this.perches[1];
      ctx.strokeStyle = rgb(mix([96, 70, 48], [30, 24, 32], d));
      ctx.lineCap = 'round';
      ctx.lineWidth = 14;
      ctx.beginPath(); ctx.moveTo(4290, -40); ctx.quadraticCurveTo(4300, -140, 4330, -230); ctx.stroke();
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(4322, -180); ctx.quadraticCurveTo(4400, -186, p.x1, p.y + 3); ctx.stroke();
      ctx.lineWidth = 5;
      for (let i = 0; i < 7; i++) {
        const x0 = 4290 + (i - 3) * 6, x1 = 4220 + i * 30;
        ctx.beginPath(); ctx.moveTo(x0, -45); ctx.quadraticCurveTo(x1, -10, x1 + (i - 3) * 8, 60 + i * 10); ctx.stroke();
      }
      ctx.fillStyle = rgb(mix([40, 110, 60], [15, 30, 35], d));
      for (let i = 0; i < 6; i++) {
        ctx.beginPath(); ctx.ellipse(4330 + i * 22 - 50, -250 - (i % 3) * 25, 48, 28, 0, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = rgb(mix([60, 140, 70], [20, 38, 40], d));
      for (let i = 0; i < 5; i++) {
        ctx.beginPath(); ctx.ellipse(4320 + i * 20 - 35, -275 - (i % 2) * 18, 36, 20, 0, 0, TAU); ctx.fill();
      }
    }
    for (const p of this.palms) if (p.x > xa - 200 && p.x < xb + 200) this.drawPalm(ctx, p.x, p.y, p.h, p.lean, p.seed, false, pal);
    for (const b of this.bananas) if (b.x > xa - 120 && b.x < xb + 120) this.drawBanana(ctx, b, pal);
  }

  // ------------------------------------------------------------------ underwater
  drawUnderwater(ctx, xa, xb, pal) {
    const t = this.time;
    // light rays
    ctx.fillStyle = `rgba(255,255,220,${0.07 * pal.light})`;
    for (let i = 0; i < 9; i++) {
      const x = Math.floor(xa / 400) * 400 + i * 400 + Math.sin(t * 0.3 + i) * 50;
      if (x < xa - 200 || x > xb + 200) continue;
      ctx.beginPath();
      ctx.moveTo(x - 14, 0); ctx.lineTo(x + 24, 0); ctx.lineTo(x + 140, 520); ctx.lineTo(x - 10, 520);
      ctx.closePath(); ctx.fill();
    }
    // weeds
    for (const w of this.weeds) {
      if (w.x < xa - 40 || w.x > xb + 40) continue;
      const by = this.bedY(w.x) + 4;
      const sway = Math.sin(t * 1.2 + w.phase) * 14;
      ctx.strokeStyle = w.hue < 0.5 ? 'rgba(40,120,70,0.8)' : 'rgba(70,140,60,0.8)';
      ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(w.x, by); ctx.quadraticCurveTo(w.x + sway * 0.5, by - w.h * 0.5, w.x + sway, by - w.h); ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(w.x + 6, by); ctx.quadraticCurveTo(w.x + 6 - sway * 0.4, by - w.h * 0.35, w.x - sway * 0.6, by - w.h * 0.7); ctx.stroke();
    }
    // lotus stems
    for (const l of this.lotus) {
      if (l.x < xa - 40 || l.x > xb + 40) continue;
      ctx.strokeStyle = 'rgba(60,110,60,0.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(l.x, 2); ctx.quadraticCurveTo(l.x + Math.sin(t + l.phase) * 20, 200, l.x + 10, this.bedY(l.x)); ctx.stroke();
    }
    // sunken pot / pebbles for flavour
    ctx.fillStyle = 'rgba(80,70,60,0.9)';
    for (let x = Math.floor(xa / 90) * 90; x < xb; x += 90) {
      if (x < this.wallX + 100 || x > this.waterX1 - 100) continue;
      const by = this.bedY(x);
      ctx.beginPath(); ctx.ellipse(x + (x % 37), by + 2, 7 + (x % 5), 4, 0, 0, TAU); ctx.fill();
    }
  }

  // ------------------------------------------------------------------ surface decor
  drawLotus(ctx, xa, xb, water, pal) {
    const d = 1 - pal.light * 0.6;
    for (const l of this.lotus) {
      if (l.x < xa - 40 || l.x > xb + 40) continue;
      const y = water.heightAt(l.x) - 1;
      ctx.save(); ctx.translate(l.x, y); ctx.scale(1, 0.42); ctx.rotate(l.rot);
      ctx.fillStyle = rgb(mix([52, 128, 58], [18, 36, 36], d));
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, l.r, 0.35, TAU - 0.35); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, l.r - 3, 0.5, TAU - 0.5); ctx.stroke();
      ctx.restore();
      if (l.flower) {
        const fy = y - 14;
        ctx.strokeStyle = rgb(mix([60, 120, 60], [20, 36, 36], d)); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(l.x + 6, y); ctx.lineTo(l.x + 6, fy + 4); ctx.stroke();
        ctx.fillStyle = rgb(mix([245, 150, 190], [80, 50, 80], d));
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * TAU + this.time * 0.1;
          ctx.beginPath(); ctx.ellipse(l.x + 6 + Math.cos(a) * 5, fy + Math.sin(a) * 3, 6, 3, a, 0, TAU); ctx.fill();
        }
        ctx.fillStyle = '#f5d442';
        ctx.beginPath(); ctx.arc(l.x + 6, fy, 2.5, 0, TAU); ctx.fill();
      }
    }
  }

  drawReeds(ctx, xa, xb, pal) {
    const d = 1 - pal.light * 0.6;
    ctx.lineCap = 'round';
    for (const r of this.reeds) {
      if (r.x < xa - 20 || r.x > xb + 20) continue;
      const by = r.left ? 6 : Math.min(6, this.bedY(r.x) + 4);
      const sway = Math.sin(this.time * 1.6 + r.phase) * 7;
      ctx.strokeStyle = rgb(mix([70, 130, 50], [18, 32, 30], d));
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(r.x, by); ctx.quadraticCurveTo(r.x + sway * 0.4, by - r.h * 0.6, r.x + sway, by - r.h); ctx.stroke();
      ctx.fillStyle = rgb(mix([120, 80, 50], [35, 25, 30], d));
      ctx.beginPath(); ctx.ellipse(r.x + sway, by - r.h - 6, 3, 9, sway * 0.03, 0, TAU); ctx.fill();
    }
  }

  drawFireflies(ctx, xa, xb, pal) {
    if (pal.light > 0.7) return;
    const a = (0.7 - pal.light) / 0.3;
    for (const f of this.fireflies) {
      if (f.x < xa - 20 || f.x > xb + 20) continue;
      const x = f.x + Math.sin(this.time * f.sp + f.ph) * 30;
      const y = f.y + Math.cos(this.time * f.sp * 0.7 + f.ph) * 18;
      const glow = Math.max(0, Math.sin(this.time * 3 + f.ph * 5));
      ctx.fillStyle = `rgba(220,255,120,${a * glow * 0.9})`;
      ctx.beginPath(); ctx.arc(x, y, 2 + glow * 1.5, 0, TAU); ctx.fill();
      ctx.fillStyle = `rgba(220,255,120,${a * glow * 0.15})`;
      ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.fill();
    }
  }
}
