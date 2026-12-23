import { rand } from './util.js';

export class Particles {
  constructor() { this.list = []; }

  spray(x, y, speed, n, spreadX = 0.6) {
    for (let i = 0; i < n; i++) {
      this.list.push({
        type: 'drop', x: x + rand(-4, 4), y,
        vx: rand(-1, 1) * speed * spreadX,
        vy: -rand(0.15, 1) * speed * 0.8,
        life: rand(0.35, 0.9), size: rand(1.5, 3.6),
      });
    }
  }
  drop(x, y, vx, vy, size = 2) {
    this.list.push({ type: 'drop', x, y, vx, vy, life: rand(0.4, 1), size });
  }
  bubble(x, y, size = 2) {
    this.list.push({ type: 'bubble', x, y, vx: rand(-8, 8), vy: -rand(25, 70), life: rand(1, 3), size, t: rand(10) });
  }
  mud(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.list.push({ type: 'mud', x, y, vx: rand(-60, 60), vy: rand(-40, 10), life: rand(0.6, 1.4), size: rand(1.5, 3) });
    }
  }
  note(x, y) { this.list.push({ type: 'note', x, y, vx: rand(-15, 15), vy: -40, life: 1.2, size: 10 }); }

  update(dt, water) {
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      p.life -= dt;
      if (p.type === 'drop') {
        p.vy += 1000 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.vy > 0 && p.y > water.heightAt(p.x) && p.x > water.x0 && p.x < water.x1) {
          water.splash(p.x, 0.5, 1);
          p.life = 0;
        }
      } else if (p.type === 'bubble') {
        p.t += dt;
        p.y += p.vy * dt;
        p.x += (p.vx + Math.sin(p.t * 9) * 18) * dt;
        if (p.y < water.heightAt(p.x)) { water.splash(p.x, 0.25, 1); p.life = 0; }
      } else if (p.type === 'mud') {
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 0.96; p.vy *= 0.96;
      } else if (p.type === 'note') {
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
      if (p.life <= 0) L.splice(i, 1);
    }
  }

  drawAbove(ctx) {
    for (const p of this.list) {
      if (p.type === 'drop') {
        ctx.fillStyle = `rgba(215,240,255,${Math.min(1, p.life * 1.6)})`;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * 0.8, p.size * 1.2, 0, 0, 7); ctx.fill();
      } else if (p.type === 'note') {
        ctx.fillStyle = `rgba(255,230,120,${Math.min(1, p.life)})`;
        ctx.font = 'bold 14px system-ui';
        ctx.fillText('♪', p.x, p.y);
      }
    }
  }

  drawUnder(ctx) {
    for (const p of this.list) {
      if (p.type === 'bubble') {
        ctx.strokeStyle = `rgba(255,255,255,${Math.min(0.7, p.life * 0.5)})`;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.stroke();
      } else if (p.type === 'mud') {
        ctx.fillStyle = `rgba(110,80,50,${Math.min(0.7, p.life * 0.6)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
      }
    }
  }
}
