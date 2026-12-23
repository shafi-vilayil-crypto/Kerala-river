// The player: a Common Kingfisher (Malayalam: പൊന്മാൻ, Ponman).
// Flight, the tucked rocket-dive, water entry/exit, breath, perching, carrying fish.
import { CONFIG } from './config.js';
import { TAU, clamp, lerp, approach, sign, rand, dist } from './util.js';

const B = CONFIG.bird;

export class Kingfisher {
  constructor(x, y) {
    this.x = x; this.y = y; this.vx = 0; this.vy = 0;
    this.prevY = y;
    this.dir = 1;            // facing: +1 right, -1 left
    this.angle = 0;          // pitch in the facing frame (positive = nose down)
    this.wingT = 0;          // wing phase
    this.fold = 0;           // 0 open … 1 tucked (smoothed for drawing)
    this.flapCd = 0;
    this.lastFlap = 9;
    this.tucked = false;
    this.inWater = false;
    this.breath = B.breathSeconds;
    this.blackout = 0;
    this.wetness = 0;
    this.carrying = null;    // fish object held in the beak
    this.perched = null;     // {y, kind} when sitting
    this.time = 0;
    this.shakeOff = 0;       // feather-shake animation after surfacing
    this.lastDiveSpeed = 0;
  }

  get speed() { return Math.hypot(this.vx, this.vy); }
  get r() { return B.radius * B.scale; }

  perchOn(y, kind) {
    this.perched = { y, kind };
    this.y = y; this.vx = 0; this.vy = 0; this.tucked = false;
  }

  update(dt, input, world, water, game) {
    const fx = game.fx, particles = game.particles;
    this.time += dt; this.flapCd -= dt; this.lastFlap += dt;
    this.prevY = this.y;
    if (this.blackout > 0) this.blackout -= dt;

    const controls = this.blackout <= 0 && game.state === 'play';
    const L = controls && input.is('left'), R = controls && input.is('right');
    const F = controls && input.is('flap'), D = controls && input.is('dive');

    // ---------------------------------------------------------------- perched
    if (this.perched) {
      this.vx = 0; this.vy = 0;
      this.angle = approach(this.angle, 0, 10, dt);
      this.fold = approach(this.fold, 0.9, 8, dt);
      this.breath = B.breathSeconds;
      this.wetness = approach(this.wetness, 0, 0.9, dt);
      if (this.shakeOff > 0) {
        this.shakeOff -= dt;
        if (this.wetness > 0.1 && Math.random() < dt * 40) {
          particles.drop(this.x + rand(-12, 12), this.y + rand(-8, 4), rand(-120, 120), rand(-80, 20), 1.8);
        }
      }
      if (L || R || F || D) {
        this.perched = null;
        this.vy = D ? 140 : -240;
        if (L) { this.dir = -1; this.vx = -180; }
        if (R) { this.dir = 1; this.vx = 180; }
        if (!L && !R) this.vx = this.dir * 110;
        this.lastFlap = 0; fx.flap();
      } else {
        return;
      }
    }

    const prevIn = this.inWater;
    this.tucked = D;

    // ---------------------------------------------------------------- physics
    if (!prevIn) {
      // ---- in the air ----
      if (this.tucked) {
        if (L) this.vx -= B.thrust * 0.3 * dt;
        if (R) this.vx += B.thrust * 0.3 * dt;
        if (Math.abs(this.vx) > 40) this.dir = sign(this.vx);
      } else {
        if (L) { this.vx -= B.thrust * dt; this.dir = -1; }
        if (R) { this.vx += B.thrust * dt; this.dir = 1; }
        if (F && this.flapCd <= 0) {
          this.vy = Math.min(this.vy, 120) - B.flapImpulse;
          this.vx += this.dir * B.flapForward;
          this.flapCd = B.flapCooldown; this.lastFlap = 0;
          fx.flap();
        }
      }
      this.vy += B.gravity * (this.tucked ? B.tuckGravityMul : 1) * dt;
      const drag = this.tucked ? B.tuckAirDrag : B.airDrag;
      this.vx *= 1 / (1 + drag * dt);
      if (!this.tucked) {
        this.vy *= 1 / (1 + drag * 0.45 * dt);
        this.vx = clamp(this.vx, -B.maxAirSpeedX, B.maxAirSpeedX);
      }
      const sp = this.speed;
      if (sp > B.maxDiveSpeed) { this.vx *= B.maxDiveSpeed / sp; this.vy *= B.maxDiveSpeed / sp; }
      this.breath = Math.min(B.breathSeconds, this.breath + B.breathRegen * dt);
      this.wetness = approach(this.wetness, 0, 0.55, dt);
      // shedding droplets after surfacing — the feathers resist the water
      if (this.wetness > 0.25 && Math.random() < dt * 30 * this.wetness) {
        particles.drop(this.x + rand(-10, 10), this.y + rand(-6, 6), this.vx * 0.3 + rand(-60, 60), this.vy * 0.3 + rand(-40, 40), rand(1.2, 2.4));
      }
    } else {
      // ---- underwater ----
      const th = this.tucked ? B.swimThrust * 0.45 : B.swimThrust;
      if (L) { this.vx -= th * dt; this.dir = -1; }
      if (R) { this.vx += th * dt; this.dir = 1; }
      if (F) this.vy -= th * dt;
      if (D) this.vy += th * 0.55 * dt;
      this.vy -= B.buoyancy * (this.blackout > 0 ? 1.5 : 1) * dt;
      this.vy += B.gravity * B.waterGravityMul * dt;
      const drag = this.tucked ? B.tuckWaterDrag : B.waterDrag;
      const k = 1 / (1 + drag * dt);
      this.vx *= k; this.vy *= k;
      if (this.blackout <= 0) {
        this.breath -= dt;
        if (this.breath <= 0) {
          this.breath = 0;
          this.blackout = B.blackoutSeconds;
          this.carrying = null;
          this.tucked = false;
          fx.gasp();
          game.toast('Out of breath!', '#ffb199');
        }
      }
      this.wetness = 1;
      if (Math.random() < dt * (10 + this.speed * 0.02)) particles.bubble(this.x + rand(-6, 6), this.y + rand(-4, 4), rand(1, 3));
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // ---------------------------------------------------------------- water transitions
    const overWater = this.x > water.x0 && this.x < water.x1;
    const surf = water.heightAt(this.x);
    const nowIn = overWater && this.y > surf;
    if (nowIn && !prevIn) this.enterWater(surf, water, game);
    if (!nowIn && prevIn) this.exitWater(surf, water, game);
    this.inWater = nowIn;

    // ---------------------------------------------------------------- collisions
    const r = this.r;
    // nest entrance pulls the bird in when it is close and heading for it
    const n = world.nest;
    const entranceD = dist(this.x, this.y, world.wallX + 10, n.y);
    if (!this.inWater && this.x > world.wallX - 10 && entranceD < 70 && this.vx < 80) {
      const pull = (1 - entranceD / 70) * 2600;
      this.vx -= pull * dt;
      this.vy += (n.y - this.y) * 90 * dt - this.vy * 12 * dt;
    }
    // mud wall (left bank). The nest tunnel is the only way through.
    let inTunnel = false;
    if (this.x < world.wallX + r && this.y > world.bankTop + 2) {
      inTunnel = Math.abs(this.y - n.y) < 26 && this.x > world.wallX - n.depth + 8;
      if (inTunnel) {
        this.y = approach(this.y, n.y, 12, dt);
        const back = world.wallX - n.depth + 8 + r;
        if (this.x < back) { this.x = back; this.vx = Math.max(this.vx, 0); }
        this.vy *= 0.8;
        if (this.x < world.wallX - 30 && this.vx <= 0) { this.perchOn(n.y, 'nest'); this.dir = 1; }
      } else {
        this.x = world.wallX + r;
        if (this.vx < 0) {
          if (this.vx < -350) { fx.thud(); game.shake = 5; particles.mud(this.x, this.y, 8); }
          this.vx = -this.vx * 0.25;
        }
      }
    }
    // ground / riverbed
    const g = world.bedY(this.x) - r;
    if (this.y > g && !inTunnel) {
      this.y = g;
      if (this.inWater) {
        if (this.vy > 200) particles.mud(this.x, this.y + r, 10);
        this.vy = Math.min(this.vy, 0) * -0.2;
        this.vx *= 0.9;
      } else {
        const sp = this.speed;
        if (this.vy >= 0 && sp < B.perchSpeed && !this.tucked) {
          this.perchOn(g, 'ground');
          if (this.wetness > 0.3) this.shakeOff = 0.7;
        } else {
          this.vy = -Math.abs(this.vy) * 0.3;
          this.vx *= 0.6;
          if (sp > 400) { fx.thud(); game.shake = 6; }
        }
      }
    }
    // branches: land softly to perch, too fast and you bounce off
    if (!this.perched && !this.tucked && this.vy >= 0) {
      for (const p of this.perches(world)) {
        if (this.x > p.x0 && this.x < p.x1 && this.prevY <= p.y - r + 2 && this.y >= p.y - r - 2 && this.y < p.y + 12) {
          if (this.speed < B.perchSpeed) {
            this.perchOn(p.y - r + 3, 'branch');
            if (this.wetness > 0.3) this.shakeOff = 0.7;
          } else {
            this.y = p.y - r; this.vy = -this.vy * 0.35; this.vx *= 0.7;
          }
          break;
        }
      }
    }
    // world bounds
    this.x = clamp(this.x, r, world.width - r);
    if (this.y < -1500) { this.y = -1500; this.vy = Math.max(this.vy, 0); }

    // ---------------------------------------------------------------- animation
    const targetAngle = this.inWater
      ? Math.atan2(this.vy, Math.abs(this.vx) + 60) * 0.85
      : this.tucked
        ? Math.atan2(this.vy, Math.abs(this.vx) + 1)
        : clamp(this.vy * 0.0009, -0.35, 0.45);
    this.angle = approach(this.angle, targetAngle, this.tucked ? 14 : 6, dt);
    this.fold = approach(this.fold, this.tucked ? 1 : 0, 16, dt);
    if (this.inWater) this.wingT += dt * ((L || R || F) ? 10 : 3);
    else if (!this.tucked) this.wingT += dt * (this.lastFlap < 0.25 ? 24 : (this.vy < 0 ? 12 : 5));
  }

  perches(world) { return world.perches; }

  enterWater(surf, water, game) {
    const sp = this.speed;
    const vertical = Math.abs(this.vy) / (sp + 1);
    const clean = this.tucked && vertical > 0.6;
    const damp = clean ? B.tuckEntryDamp : B.entryDamp;
    this.vx *= damp; this.vy *= damp;
    this.lastDiveSpeed = sp;
    water.splash(this.x, sp * (clean ? 0.012 : 0.03), clean ? 2 : 5);
    game.particles.spray(this.x, surf, clean ? sp * 0.5 : sp * 0.9, clean ? 12 : 34, clean ? 0.35 : 0.8);
    game.fx.splash(clamp(sp / 900, 0.2, 1));
    const fresh = this.time - (this.lastTransition || -9) > 0.6; // not a surface bounce
    this.lastTransition = this.time;
    if (sp > 450 && fresh) {
      game.slowmo(clean ? 0.28 : 0.45, 0.32);
      game.shake = clean ? 2.5 : 7;
    }
    if (!fresh) return;
    if (!clean && sp > 420) game.toast('Belly flop! Tuck your wings (↓) to dive clean', '#ffd27a');
    else if (clean && sp > 900) game.toast('Clean dive!', '#9be7ff');
  }

  exitWater(surf, water, game) {
    const sp = this.speed;
    this.lastTransition = this.time;
    water.splash(this.x, -sp * 0.01, 3);
    game.particles.spray(this.x, surf, sp * 0.6 + 80, 14, 0.5);
    for (let i = 0; i < 10; i++) {
      game.particles.drop(this.x + rand(-10, 10), this.y + rand(-8, 8), this.vx * 0.5 + rand(-80, 80), this.vy * 0.4 + rand(-60, 20), rand(1.5, 2.6));
    }
    game.fx.exitWater();
    this.wetness = 1;
  }

  // ------------------------------------------------------------------ drawing
  draw(ctx, pal) {
    const s = B.scale;
    const d = 1 - pal.light * 0.5;
    const dark = (c) => `rgb(${c[0] * (1 - d * 0.6) | 0},${c[1] * (1 - d * 0.6) | 0},${c[2] * (1 - d * 0.5) | 0})`;
    const BLUE = dark([28, 120, 215]), CYAN = dark([80, 215, 240]), DEEP = dark([18, 60, 150]);
    const ORANGE = dark([236, 128, 44]), WHITE = dark([250, 246, 236]);

    ctx.save();
    ctx.translate(this.x, this.y);
    let shake = 0;
    if (this.shakeOff > 0) shake = Math.sin(this.time * 60) * 0.12;
    ctx.scale(this.dir * s, s);
    ctx.rotate(this.angle + shake);

    const fold = this.fold;
    const wingAngle = lerp(Math.sin(this.wingT) * 0.95 - 0.25, 0.35, fold);

    // far wing (behind the body)
    this.drawWing(ctx, wingAngle * 0.8, fold, DEEP, BLUE, true);
    // tail
    ctx.fillStyle = DEEP;
    ctx.beginPath(); ctx.moveTo(-13, -3); ctx.lineTo(-28, -6); ctx.lineTo(-29, 4); ctx.lineTo(-13, 4); ctx.closePath(); ctx.fill();
    // body — orange belly, blue back
    ctx.fillStyle = ORANGE;
    ctx.beginPath(); ctx.ellipse(0, 0, 18, 10.5, 0, 0, TAU); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.rect(-22, -16, 44, 14.5); ctx.clip();
    ctx.fillStyle = BLUE;
    ctx.beginPath(); ctx.ellipse(0, 0, 18, 10.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = CYAN;
    ctx.beginPath(); ctx.ellipse(-4, -5, 9, 2.2, -0.1, 0, TAU); ctx.fill();
    ctx.restore();
    // near wing
    this.drawWing(ctx, wingAngle, fold, BLUE, CYAN, false);
    // head
    ctx.fillStyle = BLUE;
    ctx.beginPath(); ctx.ellipse(13, -6, 10, 9, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = ORANGE; // cheek
    ctx.beginPath(); ctx.ellipse(15, -3, 6, 3.6, 0.15, 0, TAU); ctx.fill();
    ctx.fillStyle = WHITE; // throat + neck spot
    ctx.beginPath(); ctx.ellipse(9, 2.5, 5, 3, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(6, -8.5, 2.6, 2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = CYAN; // crown speckle
    ctx.beginPath(); ctx.ellipse(12, -12, 5, 1.6, 0, 0, TAU); ctx.fill();
    // beak
    ctx.fillStyle = '#1a1612';
    ctx.beginPath(); ctx.moveTo(20, -8); ctx.lineTo(46, -3.5); ctx.lineTo(20, -2.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b84a1c';
    ctx.beginPath(); ctx.moveTo(20, -2.5); ctx.lineTo(46, -3.5); ctx.lineTo(20, 0.8); ctx.closePath(); ctx.fill();
    // eye
    ctx.fillStyle = '#0a0a0a';
    ctx.beginPath(); ctx.arc(17, -8.5, 2.3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(17.8, -9.3, 0.8, 0, TAU); ctx.fill();

    // carried fish
    if (this.carrying) {
      ctx.save(); ctx.translate(42, -3); ctx.rotate(Math.PI / 2 + Math.sin(this.time * 14) * 0.15);
      this.carrying.drawBody(ctx, 0.85);
      ctx.restore();
    }

    // wet sheen + clinging droplets
    if (this.wetness > 0.05) {
      ctx.strokeStyle = `rgba(200,240,255,${0.5 * this.wetness})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(0, 0, 18.5, 11, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = `rgba(220,245,255,${0.8 * this.wetness})`;
      for (let i = 0; i < 5; i++) {
        const a = i * 1.3 + this.time * 0.5;
        ctx.beginPath(); ctx.arc(Math.cos(a) * 14, Math.sin(a) * 7 + 2, 1.3, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  }

  drawWing(ctx, angle, fold, color, accent, far) {
    ctx.save();
    ctx.translate(-2, far ? -5 : -6);
    ctx.rotate(angle);
    const len = lerp(1, 0.62, fold);
    ctx.fillStyle = color;
    ctx.beginPath();
    if (fold > 0.5) {
      ctx.moveTo(4, -3); ctx.quadraticCurveTo(-12, -12, -28 * len - 4, 1); ctx.quadraticCurveTo(-10, 6, 4, 3);
    } else {
      ctx.moveTo(3, 0); ctx.quadraticCurveTo(-8, -16 * len, -34 * len, -26 * len); ctx.quadraticCurveTo(-20 * len, -6, -2, 7);
    }
    ctx.closePath(); ctx.fill();
    if (!far) {
      ctx.fillStyle = accent;
      for (let i = 0; i < 4; i++) {
        const u = 0.25 + i * 0.18;
        ctx.beginPath(); ctx.ellipse(-30 * len * u, -20 * len * u * (fold > 0.5 ? 0.1 : 1), 1.6, 1.1, 0, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  }
}
