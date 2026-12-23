// Screen-space UI: status panel, breath bar, toasts, overlays, touch buttons.
import { CONFIG } from './config.js';
import { TAU, clamp } from './util.js';
import { dayLabel } from './world.js';

export class HUD {
  constructor() { this.toasts = []; this.showHelp = false; }

  toast(text, color = '#ffffff') {
    const last = this.toasts[this.toasts.length - 1];
    if (last && last.text === text && last.t < 1.5) return;
    this.toasts.push({ text, color, t: 0 });
    if (this.toasts.length > 4) this.toasts.shift();
  }

  update(dt) {
    for (const t of this.toasts) t.t += dt;
    this.toasts = this.toasts.filter((t) => t.t < 2.8);
  }

  draw(ctx, W, H, game) {
    const { bird, world } = game;
    ctx.save();
    ctx.textBaseline = 'middle';

    // ---- status panel
    const pad = 14;
    ctx.fillStyle = 'rgba(5,15,22,0.55)';
    roundRect(ctx, pad, pad, 250, 70, 12); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '600 15px system-ui';
    ctx.textAlign = 'left';
    ctx.fillText(`Chicks fed  ${world.fed} / ${CONFIG.goal.feeds}`, pad + 14, pad + 20);
    // progress
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    roundRect(ctx, pad + 14, pad + 32, 222, 6, 3); ctx.fill();
    ctx.fillStyle = '#5ad1ff';
    roundRect(ctx, pad + 14, pad + 32, 222 * clamp(world.fed / CONFIG.goal.feeds, 0, 1), 6, 3); ctx.fill();
    // eggs
    for (let i = 0; i < CONFIG.goal.eggs; i++) {
      ctx.fillStyle = i < world.eggs ? '#f3efe6' : 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.ellipse(pad + 22 + i * 18, pad + 54, 5.5, 7, 0.2, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '13px system-ui';
    ctx.fillText(`eggs      score ${game.score}`, pad + 72, pad + 54);

    // ---- day / time
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(5,15,22,0.55)';
    roundRect(ctx, W - pad - 150, pad, 150, 34, 12); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '600 14px system-ui';
    ctx.fillText(`${dayLabel(game.dayT)} · ${Math.floor(game.time / 60)}:${String(Math.floor(game.time % 60)).padStart(2, '0')}`, W - pad - 14, pad + 17);

    // ---- carrying hint + nest arrow
    if (bird.carrying && game.state === 'play') {
      const sx = (world.nest.x - game.cam.x) + W / 2;
      if (sx < 40 || sx > W - 40) {
        const dir = sx < 40 ? -1 : 1;
        const ax = dir < 0 ? 40 : W - 40, ay = H / 2 - 40;
        ctx.fillStyle = '#9be7ff';
        ctx.beginPath(); ctx.moveTo(ax + dir * 14, ay); ctx.lineTo(ax - dir * 6, ay - 12); ctx.lineTo(ax - dir * 6, ay + 12); ctx.closePath(); ctx.fill();
        ctx.font = '600 13px system-ui'; ctx.textAlign = 'center';
        ctx.fillText('nest', ax, ay + 24);
      }
    }

    // ---- breath bar (follows the bird)
    if (bird.inWater || bird.breath < CONFIG.bird.breathSeconds - 0.1) {
      const sx = bird.x - game.cam.x + W / 2, sy = bird.y - game.cam.y + H / 2 - 36;
      const f = bird.breath / CONFIG.bird.breathSeconds;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      roundRect(ctx, sx - 24, sy - 4, 48, 8, 4); ctx.fill();
      ctx.fillStyle = f < 0.3 ? '#ff6a5a' : f < 0.6 ? '#ffd166' : '#7fe3ff';
      roundRect(ctx, sx - 23, sy - 3, 46 * f, 6, 3); ctx.fill();
    }

    // ---- toasts
    ctx.textAlign = 'center';
    ctx.font = '600 17px system-ui';
    this.toasts.forEach((t, i) => {
      const a = t.t < 0.2 ? t.t / 0.2 : t.t > 2.2 ? (2.8 - t.t) / 0.6 : 1;
      ctx.globalAlpha = clamp(a, 0, 1);
      const y = H * 0.22 + i * 28 - t.t * 6;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillText(t.text, W / 2 + 1, y + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, W / 2, y);
    });
    ctx.globalAlpha = 1;

    // ---- touch buttons
    game.input.buttons = [];
    if (game.input.touchSeen) {
      const r = Math.min(44, W * 0.06);
      const btns = [
        { action: 'left', x: pad + r + 6, y: H - pad - r - 6, label: '◀' },
        { action: 'right', x: pad + r * 3.4, y: H - pad - r - 6, label: '▶' },
        { action: 'dive', x: W - pad - r * 3.4, y: H - pad - r - 6, label: '▼' },
        { action: 'flap', x: W - pad - r - 6, y: H - pad - r - 6, label: '▲' },
      ];
      for (const b of btns) {
        b.r = r; game.input.buttons.push(b);
        ctx.fillStyle = game.input.held[b.action] ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.18)';
        ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = `600 ${r * 0.8}px system-ui`; ctx.textAlign = 'center';
        ctx.fillText(b.label, b.x, b.y + 2);
      }
    }

    // ---- overlays
    if (game.state === 'title') this.title(ctx, W, H, game);
    else if (game.state === 'paused') this.center(ctx, W, H, 'Paused', 'P to resume', '');
    else if (game.state === 'over') this.center(ctx, W, H, 'The nest was lost', `You fed the chicks ${world.fed} times. Score ${game.score}.`, 'Press R or tap to try again');
    else if (game.state === 'won') this.center(ctx, W, H, 'The chicks have fledged!', `Score ${game.score} · ${Math.floor(game.time)}s · eggs kept ${world.eggs}/${CONFIG.goal.eggs}`, 'Press R or tap to play again');
    else if (this.showHelp) this.help(ctx, W, H);
    else if (game.state === 'play' && game.time < 14) {
      ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '14px system-ui';
      ctx.fillText('← → fly · ↑ flap · hold ↓ to tuck and dive · H help', W / 2, H - 28);
    }
    ctx.restore();
  }

  title(ctx, W, H, game) {
    ctx.fillStyle = 'rgba(4,12,20,0.5)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.min(96, W * 0.12)}px system-ui`;
    ctx.fillText('PONMAN', W / 2, H * 0.3);
    ctx.font = `500 ${Math.min(30, W * 0.045)}px system-ui`;
    ctx.fillStyle = '#9be7ff';
    ctx.fillText('പൊന്മാൻ  ·  Kingfisher of the Backwaters', W / 2, H * 0.3 + 56);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '16px system-ui';
    const lines = [
      'Feed your chicks in the mud-bank nest. Dive for fish, hold your breath, come back up.',
      'Keelback snakes will climb the wall for the eggs — peck them off at speed.',
      '',
      '← → fly      ↑ / Space flap      hold ↓ / Shift tuck wings and dive like a dart',
      'Underwater: ← → ↑ paddle, ↓ stays streamlined.     Land softly to perch.',
      'P pause · M mute · H help',
    ];
    lines.forEach((l, i) => ctx.fillText(l, W / 2, H * 0.52 + i * 24));
    const pulse = 0.6 + 0.4 * Math.sin(game.wall * 4);
    ctx.fillStyle = `rgba(255,255,255,${pulse})`;
    ctx.font = '600 20px system-ui';
    ctx.fillText(game.input.touchSeen ? 'Tap to begin' : 'Press Enter or Space to begin', W / 2, H * 0.52 + 24 * 7.5);
  }

  help(ctx, W, H) {
    ctx.fillStyle = 'rgba(4,12,20,0.6)';
    roundRect(ctx, W / 2 - 260, H / 2 - 120, 520, 240, 16); ctx.fill();
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '600 20px system-ui';
    ctx.fillText('How to play', W / 2, H / 2 - 90);
    ctx.font = '15px system-ui';
    [
      '← → fly, ↑ flap. Hold ↓ to tuck your wings: you fall like a dart.',
      'A tucked, vertical entry keeps your speed and goes deep. A flat one belly-flops.',
      'Underwater you have ~5 s of breath. Snatch a fish by hitting it at speed.',
      'Fly into the hole in the mud wall to feed the chicks. Karimeen is worth more.',
      'Keelback snakes swim to the wall and climb. Dive onto them 3 times to drive them off.',
      'Land softly on a branch or bank to perch and dry your feathers. H to close.',
    ].forEach((l, i) => ctx.fillText(l, W / 2, H / 2 - 56 + i * 26));
  }

  center(ctx, W, H, big, small, hint) {
    ctx.fillStyle = 'rgba(4,12,20,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    ctx.font = `800 ${Math.min(56, W * 0.08)}px system-ui`;
    ctx.fillText(big, W / 2, H * 0.42);
    ctx.font = '18px system-ui'; ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText(small, W / 2, H * 0.42 + 44);
    ctx.font = '600 16px system-ui'; ctx.fillStyle = '#9be7ff';
    ctx.fillText(hint, W / 2, H * 0.42 + 80);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
