// 1-D spring water surface (the classic "wave columns" sim) plus its rendering.
import { CONFIG } from './config.js';
import { clamp, rgb } from './util.js';

export class Water {
  constructor(x0, x1) {
    this.x0 = x0; this.x1 = x1;
    this.sp = CONFIG.water.spacing;
    this.n = Math.ceil((x1 - x0) / this.sp) + 1;
    this.h = new Float32Array(this.n); // height offset of each column (y down => positive is a dip)
    this.v = new Float32Array(this.n);
    this.ld = new Float32Array(this.n);
    this.rd = new Float32Array(this.n);
    this.time = 0;
  }

  index(x) { return clamp(Math.round((x - this.x0) / this.sp), 0, this.n - 1); }

  // Ambient wind ripple; added on top of the spring sim so things bob gently.
  ambient(x) {
    const t = this.time;
    return Math.sin(x * 0.021 + t * 1.7) * 1.4 + Math.sin(x * 0.067 - t * 2.6) * 0.5;
  }

  heightAt(x) {
    if (x <= this.x0 || x >= this.x1) return 0;
    const f = (x - this.x0) / this.sp;
    const i = Math.floor(f);
    const t = f - i;
    const a = this.h[i], b = this.h[Math.min(i + 1, this.n - 1)];
    return a + (b - a) * t + this.ambient(x);
  }

  // Push the surface down (positive force) around x. Width in columns.
  splash(x, force, width = 3) {
    if (x <= this.x0 || x >= this.x1) return;
    const c = this.index(x);
    for (let j = -width; j <= width; j++) {
      const i = c + j;
      if (i <= 0 || i >= this.n - 1) continue;
      const w = 1 - Math.abs(j) / (width + 1);
      this.v[i] += force * w;
    }
  }

  update(dt) {
    this.time += dt;
    const { tension, damping, spread, passes } = CONFIG.water;
    const s = Math.min(dt * 60, 2);
    const h = this.h, v = this.v, n = this.n, ld = this.ld, rd = this.rd;
    for (let i = 0; i < n; i++) {
      v[i] += (-tension * h[i] - damping * v[i]) * s;
      h[i] += v[i] * s;
    }
    for (let p = 0; p < passes; p++) {
      for (let i = 0; i < n; i++) {
        if (i > 0) { ld[i] = spread * (h[i] - h[i - 1]); v[i - 1] += ld[i] * s; }
        if (i < n - 1) { rd[i] = spread * (h[i] - h[i + 1]); v[i + 1] += rd[i] * s; }
      }
      for (let i = 0; i < n; i++) {
        if (i > 0) h[i - 1] += ld[i] * s;
        if (i < n - 1) h[i + 1] += rd[i] * s;
      }
    }
    h[0] = v[0] = 0; h[n - 1] = v[n - 1] = 0;
  }

  // Polygon of the water body between xa..xb, bottom following the riverbed.
  surfacePath(xa, xb, bedY) {
    xa = Math.max(xa, this.x0); xb = Math.min(xb, this.x1);
    if (xb <= xa) return null;
    const p = new Path2D();
    p.moveTo(xa, this.heightAt(xa));
    for (let x = xa; x <= xb; x += this.sp) p.lineTo(x, this.heightAt(x));
    p.lineTo(xb, this.heightAt(xb));
    for (let x = xb; x >= xa; x -= 24) p.lineTo(x, bedY(x) + 6);
    p.lineTo(xa, bedY(xa) + 6);
    p.closePath();
    return p;
  }

  draw(ctx, path, xa, xb, pal) {
    if (!path) return;
    const g = ctx.createLinearGradient(0, -10, 0, CONFIG.world.maxDepth);
    g.addColorStop(0, rgb(pal.bot, 0.35));
    g.addColorStop(0.08, rgb(pal.water, 0.5));
    g.addColorStop(0.45, rgb(pal.deep, 0.75));
    g.addColorStop(1, rgb(pal.deep, 0.95));
    ctx.fillStyle = g;
    ctx.fill(path);

    // surface line + sparkle
    xa = Math.max(xa, this.x0); xb = Math.min(xb, this.x1);
    ctx.beginPath();
    for (let x = xa; x <= xb; x += this.sp) ctx.lineTo(x, this.heightAt(x));
    ctx.strokeStyle = `rgba(255,255,255,${0.55 * pal.light})`;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,240,${0.9 * pal.light})`;
    ctx.lineWidth = 2;
    const t = this.time;
    for (let x = xa - (xa % 28); x <= xb; x += 28) {
      const s = Math.sin(x * 0.05 + t * 2.1) * Math.sin(x * 0.013 - t * 0.7);
      if (s > 0.72) {
        const y = this.heightAt(x);
        ctx.beginPath(); ctx.moveTo(x - 5, y); ctx.lineTo(x + 5, y); ctx.stroke();
      }
    }
  }
}
