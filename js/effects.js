// ============================================================
// DORO SURVIVORS 2.0 — Visual effects only: nothing here changes the rules
// ============================================================

import { getEnemySprite, getGlowSprite } from './sprites.js';

const MAX_CORPSES = 70;
const MAX_FX = 70;

const CORPSE_TIME = { squash: 0.3, fly: 0.5, shatter: 0.5 };

export class Effects {
  constructor() {
    this.reset();
  }

  reset() {
    this.corpses = [];
    this.fx = [];
  }

  /** style: 'squash' | 'fly' | 'shatter'; angle: direction the final hit pushed */
  addCorpse(e, style, angle = 0, cells = 2) {
    if (this.corpses.length >= MAX_CORPSES) return;
    const life = CORPSE_TIME[style] * (e.isBoss ? 2 : 1);
    this.corpses.push({
      type: e.type,
      radius: e.radius,
      isBoss: e.isBoss,
      x: e.x,
      y: e.y,
      style,
      angle,
      cells,
      speed: 170 + Math.random() * 130,
      spin: (Math.random() < 0.5 ? -1 : 1) * (7 + Math.random() * 6),
      seed: Math.random() * 100,
      life,
      maxLife: life,
    });
  }

  ring(x, y, maxR, color, life = 0.45, width = 7) {
    if (this.fx.length < MAX_FX) this.fx.push({ kind: 'ring', x, y, maxR, color, width, life, maxLife: life });
  }

  blast(x, y, radius, color, life = 0.35) {
    if (this.fx.length < MAX_FX) this.fx.push({ kind: 'blast', x, y, maxR: radius, color, life, maxLife: life });
  }

  update(dt) {
    for (const list of [this.corpses, this.fx]) {
      for (let i = list.length - 1; i >= 0; i--) {
        list[i].life -= dt;
        if (list[i].life <= 0) list.splice(i, 1);
      }
    }
  }

  drawCorpses(ctx) {
    for (const c of this.corpses) {
      const k = 1 - c.life / c.maxLife;
      const sprite = getEnemySprite(c);
      const img = k < 0.16 ? sprite.white : sprite.normal;
      const half = sprite.half;

      ctx.save();
      ctx.translate(c.x, c.y);
      if (c.style === 'squash') {
        const press = Math.min(1, k / 0.45);
        ctx.globalAlpha = 1 - Math.max(0, (k - 0.45) / 0.55);
        ctx.translate(0, c.radius * 0.85);
        ctx.scale(1 + press * 0.6, 1 - press * 0.72);
        ctx.drawImage(img, -half, -half - c.radius * 0.85, half * 2, half * 2);
      } else if (c.style === 'fly') {
        const dist = c.speed * c.maxLife * (1 - (1 - k) * (1 - k));
        ctx.globalAlpha = Math.min(1, (1 - k) * 2.2);
        ctx.translate(Math.cos(c.angle) * dist, Math.sin(c.angle) * dist - Math.sin(k * Math.PI) * 30);
        ctx.rotate(c.spin * k * c.maxLife * 2);
        const s = 1 - k * 0.55;
        ctx.scale(s, s);
        ctx.drawImage(img, -half, -half, half * 2, half * 2);
      } else {
        this._drawShards(ctx, c, img, half, k);
      }
      ctx.restore();
    }
  }

  _drawShards(ctx, c, img, half, k) {
    const n = c.cells;
    const size = (half * 2) / n;
    const src = img.width / n;
    const reach = c.radius * (c.isBoss ? 3.2 : 2.4) * (1 - (1 - k) * (1 - k));
    ctx.globalAlpha = Math.min(1, (1 - k) * 1.8);
    for (let ix = 0; ix < n; ix++) {
      for (let iy = 0; iy < n; iy++) {
        const cx = (ix + 0.5) * size - half;
        const cy = (iy + 0.5) * size - half;
        const wobble = Math.sin(c.seed + ix * 12.9 + iy * 78.2);
        const a = Math.atan2(cy, cx) + wobble * 0.5;
        const d = reach * (0.75 + wobble * 0.25);
        ctx.save();
        ctx.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d + k * k * 34);
        ctx.rotate(wobble * k * 5);
        ctx.drawImage(img, ix * src, iy * src, src, src, -size / 2, -size / 2, size, size);
        ctx.restore();
      }
    }
  }

  drawFx(ctx) {
    for (const f of this.fx) {
      const k = 1 - f.life / f.maxLife;
      const grow = 1 - (1 - k) * (1 - k);
      ctx.globalAlpha = 1 - k;
      if (f.kind === 'ring') {
        ctx.strokeStyle = f.color;
        ctx.lineWidth = Math.max(0.5, f.width * (1 - k));
        ctx.beginPath();
        ctx.arc(f.x, f.y, Math.max(1, f.maxR * grow), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const r = f.maxR * (0.45 + grow * 0.55);
        ctx.drawImage(getGlowSprite(f.color, true), f.x - r, f.y - r, r * 2, r * 2);
      }
    }
    ctx.globalAlpha = 1;
  }
}

/** Letterbox bars and boss name, drawn over the frozen battlefield */
export function drawBossTitleCard(ctx, width, height, name, k) {
  const show = Math.min(1, Math.min(k / 0.16, (1 - k) / 0.16));
  const ease = 1 - (1 - show) * (1 - show);
  const bar = Math.min(84, height * 0.12) * ease;
  ctx.save();
  ctx.fillStyle = '#07030f';
  ctx.fillRect(0, 0, width, bar);
  ctx.fillRect(0, height - bar, width, bar);

  const y = height * 0.74;
  const size = Math.max(21, Math.min(50, width * 0.046));
  ctx.globalAlpha = ease;
  const band = ctx.createLinearGradient(0, 0, width, 0);
  band.addColorStop(0, 'rgba(255, 23, 68, 0)');
  band.addColorStop(0.5, 'rgba(70, 4, 26, 0.92)');
  band.addColorStop(1, 'rgba(255, 23, 68, 0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, y - size * 1.5, width, size * 2.5);

  const slide = (1 - ease) * -70 + (k - 0.5) * 16;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff5c7c';
  ctx.font = `900 ${Math.round(size * 0.36)}px "Inter", "Noto Sans TC", sans-serif`;
  ctx.fillText('⚠  W A R N I N G  ⚠', width / 2 - slide, y - size * 0.85, width * 0.9);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.round(size)}px "Inter", "Noto Sans TC", sans-serif`;
  ctx.fillText(name, width / 2 + slide, y + size * 0.15, width * 0.92);
  ctx.restore();
}
