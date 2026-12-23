// Everything alive in the backwater that is not the player:
// fish (paral & karimeen), the checkered keelback snake, the egret (kokku),
// frogs (thavala) on lotus pads, and dragonflies (thumbi).
import { CONFIG } from './config.js';
import { TAU, clamp, lerp, approach, rand, pick, dist, sign } from './util.js';

const FISH = {
  paral:    { r: 8,  value: 1, speed: 120, name: 'Paral' },     // small silver barb, schooling
  karimeen: { r: 13, value: 3, speed: 70,  name: 'Karimeen' },  // pearl spot — Kerala's prize fish
  manjakoori: { r: 11, value: 2, speed: 85, name: 'Manjakoori' }, // yellow catfish, hugs the bed
};

export class Fish {
  constructor(kind, x, y, school) {
    const spec = FISH[kind];
    this.kind = kind; this.r = spec.r; this.value = spec.value; this.name = spec.name;
    this.x = x; this.y = y; this.vx = rand(-1, 1) * spec.speed; this.vy = 0;
    this.maxSpeed = spec.speed; this.school = school;
    this.phase = rand(TAU); this.panic = 0; this.alive = true; this.t = rand(10);
  }

  update(dt, bird, world, water, game) {
    this.t += dt;
    const surf = water.heightAt(this.x);
    const bed = world.bedY(this.x);
    if (this.y < surf) { // airborne (jumping)
      this.vy += 1100 * dt;
      this.x += this.vx * dt; this.y += this.vy * dt;
      if (this.y >= surf) { water.splash(this.x, this.vy * 0.012, 2); game.particles.spray(this.x, surf, 160, 7); }
      return;
    }
    let ax = 0, ay = 0;
    const d = dist(this.x, this.y, bird.x, bird.y);
    if ((bird.inWater || bird.y > -40) && d < 170) {
      this.panic = 1;
      ax += (this.x - bird.x) / d * 2600;
      ay += (this.y - bird.y) / d * 1800;
    } else this.panic = approach(this.panic, 0, 1.5, dt);
    this.phase += dt * 0.6;
    ax += Math.cos(this.phase * 1.3 + this.t) * 70;
    ay += Math.sin(this.phase) * 35;
    if (this.school) { ax += (this.school.x - this.x) * 0.9; ay += (this.school.y - this.y) * 0.9; }
    const prefY = this.kind === 'karimeen' ? bed - 50 : this.kind === 'manjakoori' ? bed - 18 : lerp(surf + 50, bed - 80, 0.4);
    ay += (prefY - this.y) * 0.7;
    if (this.y < surf + 14) ay += 400;
    if (this.y > bed - 12) ay -= 500;
    if (this.x < water.x0 + 160) ax += 260;
    if (this.x > water.x1 - 160) ax -= 260;
    this.vx += ax * dt; this.vy += ay * dt;
    const max = this.maxSpeed * (1 + this.panic * 2.4);
    const sp = Math.hypot(this.vx, this.vy);
    if (sp > max) { this.vx *= max / sp; this.vy *= max / sp; }
    const k = 1 / (1 + 1.4 * dt);
    this.vx *= k; this.vy *= k;
    this.x += this.vx * dt; this.y += this.vy * dt;
    this.y = clamp(this.y, surf + 2, bed - 4);
    if (this.kind === 'paral' && this.y < surf + 70 && this.panic < 0.2 && Math.random() < dt * 0.015) {
      this.vy = -280; this.vx = rand(-60, 60); this.y = surf - 1;
      water.splash(this.x, 2.5, 2);
    }
  }

  drawBody(ctx, scale = 1) {
    ctx.save(); ctx.scale(scale, scale);
    const wag = Math.sin(this.t * 12) * 0.25;
    if (this.kind === 'karimeen') {
      ctx.fillStyle = '#6f8a3a';
      ctx.beginPath(); ctx.ellipse(0, 0, 14, 9, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#c9b86a';
      ctx.beginPath(); ctx.ellipse(2, 2, 10, 5, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(-8 + (i % 4) * 5, -4 + Math.floor(i / 4) * 6, 1, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#2b2f1a';
      ctx.beginPath(); ctx.ellipse(-7, -1, 2.5, 3, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#5c6e2e'; // tail
      ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-21, -7 + wag * 6); ctx.lineTo(-21, 7 + wag * 6); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-6, -8); ctx.lineTo(6, -13); ctx.lineTo(8, -8); ctx.closePath(); ctx.fill(); // dorsal
    } else if (this.kind === 'manjakoori') {
      ctx.fillStyle = '#c9a23a';
      ctx.beginPath(); ctx.ellipse(0, 0, 13, 5.5, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#7a5a14';
      ctx.beginPath(); ctx.ellipse(-1, -2, 11, 2.5, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#5a4210'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(11, 1); ctx.lineTo(19, 5); ctx.moveTo(11, 1); ctx.lineTo(19, -3); ctx.stroke(); // barbels
      ctx.fillStyle = '#b08a2a';
      ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(-19, -5 + wag * 5); ctx.lineTo(-19, 5 + wag * 5); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = '#d8e4ee';
      ctx.beginPath(); ctx.ellipse(0, 0, 9, 3.6, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(80,140,200,0.7)';
      ctx.beginPath(); ctx.ellipse(0, -1.2, 8, 1.4, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#b8c8d8';
      ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-13, -4 + wag * 4); ctx.lineTo(-13, 4 + wag * 4); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.arc(this.kind === 'paral' ? 5 : 8, -1.5, this.kind === 'paral' ? 1 : 1.6, 0, TAU); ctx.fill();
    ctx.restore();
  }

  draw(ctx) {
    ctx.save(); ctx.translate(this.x, this.y);
    const a = Math.atan2(this.vy, this.vx);
    ctx.rotate(a);
    if (Math.cos(a) < 0) ctx.scale(1, -1);
    this.drawBody(ctx);
    ctx.restore();
  }
}

// ---------------------------------------------------------------- checkered keelback (neerkoli)
export class Snake {
  constructor(x, world) {
    this.x = x; this.y = 0; this.state = 'swim';
    this.hp = CONFIG.snake.hp; this.t = 0; this.raid = 0; this.hitCd = 0; this.done = false;
    this.vx = 0; this.vy = 0; this.alive = true;
    this.segs = [];
    for (let i = 0; i < 18; i++) this.segs.push({ x: x + i * 7, y: 0 });
  }

  update(dt, world, water, bird, game) {
    const S = CONFIG.snake;
    this.t += dt; this.hitCd -= dt;
    const nest = world.nest;
    switch (this.state) {
      case 'swim':
        this.x -= S.speed * dt;
        this.y = water.heightAt(this.x) + 3 + Math.sin(this.t * 3) * 1.5;
        if (this.x < world.wallX + 10) { this.state = 'climb'; this.x = world.wallX + 6; game.toast('A keelback is climbing to the nest!', '#ffb199'); game.fx.hiss(); }
        break;
      case 'climb':
        this.y -= S.climbSpeed * dt;
        this.x = world.wallX + 6 + Math.sin(this.t * 4) * 2;
        if (this.y <= nest.y + 4) { this.state = 'raid'; this.raid = S.raidSeconds; }
        break;
      case 'raid':
        this.raid -= dt;
        this.x = approach(this.x, world.wallX - 14, 2, dt);
        if (this.raid <= 0) { world.loseEgg(game); this.done = true; this.knock(60, -60); }
        break;
      case 'knocked':
        this.vy += 900 * dt;
        this.x += this.vx * dt; this.y += this.vy * dt;
        this.x = Math.max(this.x, world.wallX + 6);
        if (this.y >= water.heightAt(this.x)) {
          water.splash(this.x, 5, 3); game.particles.spray(this.x, this.y, 200, 10);
          this.state = (this.hp <= 0 || this.done) ? 'flee' : 'swim';
          this.vx = 0;
        }
        break;
      case 'flee':
        this.x += S.speed * 2.2 * dt;
        this.y = water.heightAt(this.x) + 3 + Math.sin(this.t * 5) * 1.5;
        if (this.x > water.x1 - 20 || this.x > bird.x + 1600) this.alive = false;
        break;
    }
    // body follows the head
    const head = this.segs[0]; head.x = this.x; head.y = this.y;
    for (let i = 1; i < this.segs.length; i++) {
      const p = this.segs[i - 1], s = this.segs[i];
      let dx = s.x - p.x, dy = s.y - p.y; const d = Math.hypot(dx, dy) || 1;
      s.x = p.x + dx / d * 7; s.y = p.y + dy / d * 7;
      if (this.state === 'swim' || this.state === 'flee') s.y = water.heightAt(s.x) + 3 + Math.sin(this.t * 5 - i * 0.7) * 2.5;
    }
    // pecked by the kingfisher
    if (this.hitCd <= 0 && this.state !== 'flee' && this.state !== 'knocked') {
      for (let i = 0; i < this.segs.length; i += 2) {
        const s = this.segs[i];
        if (dist(bird.x, bird.y, s.x, s.y) < bird.r + 7 && bird.speed > 260) {
          this.hp--; this.hitCd = 0.9;
          this.knock(sign(bird.vx) * 220 + 120, -260);
          game.fx.hiss(); game.fx.thud(); game.shake = 5;
          game.particles.spray(s.x, s.y, 240, 10);
          bird.vx *= 0.5; bird.vy = -Math.abs(bird.vy) * 0.4 - 120;
          game.toast(this.hp <= 0 ? 'Keelback driven off!' : `Hit! ${this.hp} more`, this.hp <= 0 ? '#9be7ff' : '#ffd27a');
          if (this.hp <= 0) game.score += 5;
          break;
        }
      }
    }
  }

  knock(vx, vy) { this.state = 'knocked'; this.vx = vx; this.vy = vy; }

  draw(ctx) {
    const segs = this.segs;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = segs.length - 1; i > 0; i--) {
      const a = segs[i - 1], b = segs[i];
      ctx.strokeStyle = i % 2 ? '#5d6b28' : '#3b4518';
      ctx.lineWidth = lerp(7.5, 2.5, i / segs.length);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (let i = 1; i < segs.length; i += 2) {
      ctx.fillStyle = '#1e2410';
      ctx.beginPath(); ctx.arc(segs[i].x, segs[i].y, lerp(2.2, 0.8, i / segs.length), 0, TAU); ctx.fill();
    }
    const h = segs[0], n = segs[1];
    const a = Math.atan2(h.y - n.y, h.x - n.x);
    ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(a);
    ctx.fillStyle = '#5d6b28';
    ctx.beginPath(); ctx.ellipse(3, 0, 7, 4.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.arc(4, -2.5, 1.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(4, 2.5, 1.2, 0, TAU); ctx.fill();
    if (Math.sin(this.t * 9) > 0.6) {
      ctx.strokeStyle = '#d33'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(16, 0); ctx.lineTo(19, -2); ctx.moveTo(16, 0); ctx.lineTo(19, 2); ctx.stroke();
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------- egret (kokku)
export class Egret {
  constructor(x, world) {
    this.homeX = x; this.x = x; this.state = 'stand'; this.t = 0; this.timer = 0;
    this.flapT = 0; this.vx = 0; this.vy = 0; this.dir = -1; this.world = world;
    this.y = world.bedY(x) - 60;
  }
  update(dt, bird, water, game) {
    this.t += dt;
    const w = this.world;
    if (this.state === 'stand') {
      this.y = w.bedY(this.x) - 60;
      const d = dist(bird.x, bird.y, this.x, this.y);
      if ((d < 190 && bird.speed > 150) || (d < 90)) {
        this.state = 'fly'; this.timer = 0; this.vx = -150; this.vy = -120; this.dir = -1;
        water.splash(this.x, 3, 4); game.particles.spray(this.x, water.heightAt(this.x), 180, 10);
        game.toast('The kokku takes flight', '#e8f4ff');
      }
    } else if (this.state === 'fly') {
      this.timer += dt; this.flapT += dt * 5.5;
      this.x += this.vx * dt; this.y += this.vy * dt;
      this.vy = approach(this.vy, -25, 1, dt);
      this.vx = approach(this.vx, -230, 0.6, dt);
      if (this.timer > 9) { this.state = 'away'; this.timer = 25 + rand(15); }
    } else if (this.state === 'away') {
      this.timer -= dt;
      if (this.timer <= 0) { this.state = 'return'; this.x = this.homeX + 900; this.y = -420; this.dir = -1; }
    } else if (this.state === 'return') {
      this.flapT += dt * 4.5;
      const ty = w.bedY(this.homeX) - 60;
      this.x = approach(this.x, this.homeX, 0.5, dt);
      this.y = approach(this.y, ty, 0.5, dt);
      if (Math.abs(this.x - this.homeX) < 6 && Math.abs(this.y - ty) < 6) { this.state = 'stand'; water.splash(this.x, 2, 3); }
    }
  }
  draw(ctx, pal) {
    const d = 1 - pal.light * 0.5;
    const white = `rgb(${250 - d * 120 | 0},${250 - d * 110 | 0},${245 - d * 90 | 0})`;
    ctx.save(); ctx.translate(this.x, this.y); ctx.scale(this.dir, 1);
    const flying = this.state === 'fly' || this.state === 'return';
    ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    if (flying) {
      ctx.beginPath(); ctx.moveTo(-10, 6); ctx.lineTo(-40, 14); ctx.moveTo(-8, 8); ctx.lineTo(-38, 18); ctx.stroke();
    } else {
      const step = Math.sin(this.t * 0.8) > 0.9 ? 6 : 0;
      ctx.beginPath(); ctx.moveTo(-4, 8); ctx.lineTo(-6, 60); ctx.moveTo(4, 8); ctx.lineTo(6 + step, 60); ctx.stroke();
    }
    if (flying) {
      const wa = Math.sin(this.flapT) * 0.9;
      ctx.fillStyle = white;
      for (const side of [-1, 1]) {
        ctx.save(); ctx.translate(0, -4); ctx.rotate(wa * side * 0.8 - 0.1 * side);
        ctx.beginPath(); ctx.moveTo(6, 0); ctx.quadraticCurveTo(-30, -45 * side - 10, -70, -40 * side); ctx.quadraticCurveTo(-40, -8 * side, -14, 10); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
    ctx.fillStyle = white;
    ctx.beginPath(); ctx.ellipse(0, 0, 24, 12, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-20, -2); ctx.lineTo(-38, 4); ctx.lineTo(-20, 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = white; ctx.lineWidth = 7;
    const hx = flying ? 26 : 22, hy = flying ? -14 : -48;
    ctx.beginPath(); ctx.moveTo(14, -6); ctx.bezierCurveTo(30, -10, 8, hy + 10, hx, hy); ctx.stroke();
    ctx.fillStyle = white;
    ctx.beginPath(); ctx.ellipse(hx, hy, 8, 5.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e9b93a';
    ctx.beginPath(); ctx.moveTo(hx + 6, hy - 2); ctx.lineTo(hx + 30, hy + 1); ctx.lineTo(hx + 6, hy + 2.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.arc(hx + 3, hy - 1.5, 1.4, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

// ---------------------------------------------------------------- frog (thavala)
export class Frog {
  constructor(pad) {
    this.pad = pad; this.x = pad.x; this.y = 0; this.state = 'sit'; this.t = rand(TAU);
    this.vx = 0; this.vy = 0; this.timer = 0; this.dir = pick([-1, 1]);
  }
  update(dt, bird, water, game) {
    this.t += dt;
    if (this.state === 'sit') {
      this.x = this.pad.x + this.dir * 3;
      this.y = water.heightAt(this.pad.x) - 4;
      const d = dist(bird.x, bird.y, this.x, this.y);
      if (d < 150 && !bird.perched && bird.speed > 60) {
        this.state = 'jump';
        this.dir = sign(this.x - bird.x);
        this.vx = this.dir * 170; this.vy = -300;
        game.fx.croak();
      }
    } else if (this.state === 'jump') {
      this.vy += 1000 * dt;
      this.x += this.vx * dt; this.y += this.vy * dt;
      const s = water.heightAt(this.x);
      if (this.vy > 0 && this.y > s) {
        water.splash(this.x, 3, 2); game.particles.spray(this.x, s, 140, 8);
        this.state = 'swim'; this.timer = 3 + rand(4); this.y = s + 8;
      }
    } else if (this.state === 'swim') {
      this.timer -= dt;
      this.y = water.heightAt(this.x) + 9;
      if (this.timer <= 0) this.state = 'return';
    } else if (this.state === 'return') {
      this.y = water.heightAt(this.x) + 4;
      this.x = approach(this.x, this.pad.x + this.dir * 3, 1.2, dt);
      if (Math.abs(this.x - this.pad.x) < 5) { this.state = 'sit'; water.splash(this.x, 1, 2); }
    }
  }
  draw(ctx) {
    ctx.save(); ctx.translate(this.x, this.y); ctx.scale(this.dir, 1);
    const sub = this.state === 'swim' || this.state === 'return';
    if (!sub) {
      ctx.fillStyle = '#5a9a3a';
      ctx.beginPath(); ctx.ellipse(0, 0, 10, 6, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#3e7a2a';
      ctx.beginPath(); ctx.ellipse(-2, -2, 7, 2.5, 0, 0, TAU); ctx.fill();
      if (this.state === 'jump') {
        ctx.strokeStyle = '#4a8a30'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-8, 2); ctx.lineTo(-18, 10); ctx.lineTo(-26, 4); ctx.stroke();
      } else {
        const puff = 1 + Math.max(0, Math.sin(this.t * 2.5)) * 0.6;
        ctx.fillStyle = '#c8d87a';
        ctx.beginPath(); ctx.ellipse(5, 3, 4 * puff, 3 * puff, 0, 0, TAU); ctx.fill();
      }
    }
    ctx.fillStyle = '#5a9a3a';
    ctx.beginPath(); ctx.arc(5, -6, 3, 0, TAU); ctx.arc(-1, -6, 3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.arc(5.5, -6, 1.3, 0, TAU); ctx.arc(-0.5, -6, 1.3, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

// ---------------------------------------------------------------- dragonfly (thumbi)
export class Dragonfly {
  constructor(water) {
    this.water = water;
    this.x = rand(water.x0 + 100, water.x1 - 100); this.y = rand(-150, -30);
    this.tx = this.x; this.ty = this.y; this.vx = 0; this.vy = 0; this.t = rand(10);
    this.color = pick(['#d4342a', '#2a7fd4', '#2ab06a', '#e0a020']);
  }
  update(dt) {
    this.t += dt;
    if (dist(this.x, this.y, this.tx, this.ty) < 10 || Math.random() < dt * 0.4) {
      this.tx = clamp(this.x + rand(-300, 300), this.water.x0 + 80, this.water.x1 - 80);
      this.ty = clamp(this.y + rand(-80, 80), -200, -12);
    }
    this.vx = approach(this.vx, (this.tx - this.x) * 2.5, 4, dt);
    this.vy = approach(this.vy, (this.ty - this.y) * 2.5, 4, dt);
    this.x += this.vx * dt; this.y += this.vy * dt + Math.sin(this.t * 20) * 0.4;
  }
  draw(ctx) {
    ctx.save(); ctx.translate(this.x, this.y);
    if (this.vx < 0) ctx.scale(-1, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    const f = Math.sin(this.t * 60) * 0.5;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(-1, s * 2.5 * (1 + f), 5.5, 1.3, s * 0.35, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(2, s * 2.5 * (1 + f), 5, 1.2, s * -0.35, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = this.color; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(4, 0); ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(5, 0, 1.4, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

// ---------------------------------------------------------------- manager
export class Creatures {
  constructor(world, water) {
    this.world = world; this.water = water;
    this.fish = []; this.snakes = []; this.frogs = []; this.dragonflies = []; this.schools = [];
    this.spawnFish();
    world.lotus.forEach((pad, i) => { if (i % 3 === 0) this.frogs.push(new Frog(pad)); });
    for (let i = 0; i < 12; i++) this.dragonflies.push(new Dragonfly(water));
    this.egret = new Egret(world.waterX1 - 330, world);
    this.snakeTimer = CONFIG.snake.firstSpawn;
    this.snakeInterval = CONFIG.snake.interval;
  }

  spawnFish() {
    const w = this.world, water = this.water;
    for (let s = 0; s < 7; s++) {
      const x = rand(water.x0 + 350, water.x1 - 350);
      const school = { x, y: rand(60, 250), vx: rand(-40, 40), vy: rand(-10, 10), t: rand(10) };
      this.schools.push(school);
      for (let i = 0; i < 6; i++) this.fish.push(new Fish('paral', x + rand(-40, 40), school.y + rand(-25, 25), school));
    }
    for (let i = 0; i < 6; i++) {
      const x = rand(water.x0 + 400, water.x1 - 400);
      this.fish.push(new Fish('karimeen', x, w.bedY(x) - 60, null));
    }
    for (let i = 0; i < 4; i++) {
      const x = rand(water.x0 + 500, water.x1 - 500);
      this.fish.push(new Fish('manjakoori', x, w.bedY(x) - 20, null));
    }
  }

  update(dt, bird, game) {
    const water = this.water, world = this.world;
    for (const s of this.schools) {
      s.t += dt;
      s.vx = approach(s.vx, Math.sin(s.t * 0.3) * 50, 0.5, dt);
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.x < water.x0 + 350) s.vx = Math.abs(s.vx) + 20;
      if (s.x > water.x1 - 350) s.vx = -Math.abs(s.vx) - 20;
      s.y = clamp(s.y, 50, world.bedY(s.x) - 90);
      if (Math.random() < dt * 0.1) s.vy = rand(-20, 20);
    }
    for (const f of this.fish) f.update(dt, bird, world, water, game);
    // respawn caught fish elsewhere after a while
    this.respawn = (this.respawn || 0) + dt;
    if (this.respawn > 12 && this.fish.length < 50) {
      this.respawn = 0;
      const kind = pick(['paral', 'paral', 'karimeen', 'manjakoori']);
      const x = clamp(bird.x + rand(600, 1400) * pick([-1, 1]), water.x0 + 300, water.x1 - 300);
      this.fish.push(new Fish(kind, x, world.bedY(x) - 60, null));
    }
    if (game.state === 'play') {
      this.snakeTimer -= dt;
      if (this.snakeTimer <= 0) {
        this.snakeTimer = this.snakeInterval;
        this.snakeInterval = Math.max(22, this.snakeInterval - 4);
        this.snakes.push(new Snake(Math.min(water.x1 - 100, bird.x + 1100), world));
        game.toast('Something is swimming toward the bank…', '#ffd27a');
      }
    }
    for (const s of this.snakes) s.update(dt, world, water, bird, game);
    this.snakes = this.snakes.filter((s) => s.alive);
    for (const f of this.frogs) f.update(dt, bird, water, game);
    for (const d of this.dragonflies) d.update(dt);
    this.egret.update(dt, bird, water, game);
  }

  // fish the bird can snatch right now
  tryCatch(bird, game) {
    if (bird.carrying || !bird.inWater || bird.speed < CONFIG.bird.catchSpeed || bird.blackout > 0) return;
    for (let i = 0; i < this.fish.length; i++) {
      const f = this.fish[i];
      if (dist(bird.x, bird.y, f.x, f.y) < bird.r + f.r) {
        this.fish.splice(i, 1);
        bird.carrying = f;
        game.fx.catchFx();
        game.toast(`${f.name}! Bring it to the nest`, '#9be7ff');
        game.particles.bubble(bird.x, bird.y, 4);
        return;
      }
    }
  }

  drawUnder(ctx, water, xa, xb) {
    for (const f of this.fish) if (f.x > xa - 40 && f.x < xb + 40 && f.y >= water.heightAt(f.x)) f.draw(ctx);
  }
  drawAbove(ctx, water, xa, xb, pal) {
    for (const f of this.fish) if (f.x > xa - 40 && f.x < xb + 40 && f.y < water.heightAt(f.x)) f.draw(ctx);
    for (const s of this.snakes) s.draw(ctx);
    for (const fr of this.frogs) if (fr.x > xa - 40 && fr.x < xb + 40) fr.draw(ctx);
    if (this.egret.x > xa - 200 && this.egret.x < xb + 200 && this.egret.state !== 'away') this.egret.draw(ctx, pal);
    for (const d of this.dragonflies) if (d.x > xa - 40 && d.x < xb + 40) d.draw(ctx);
  }
}
