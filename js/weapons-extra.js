// ============================================================
// DORO SURVIVORS 2.0 — The peel boomerang: it flies out and comes back
// ============================================================

import { sound } from './audio.js';
import { onScreen } from './cast-tools.js';
import { cachedSprite, drawGlow, drawMandarin, stamp, turnStep } from './sprites.js';

const TAU = Math.PI * 2;

// One row per level. The level tips in config.js name every step between two rows.
export const PEEL_LEVELS = [
  { count: 1, damage: 44, radius: 19, reach: 220, cooldown: 1.5, homeBonus: 1 },
  { count: 1, damage: 57, radius: 19, reach: 220, cooldown: 1.5, homeBonus: 1 },
  { count: 2, damage: 57, radius: 19, reach: 220, cooldown: 1.5, homeBonus: 1 },
  { count: 2, damage: 57, radius: 23, reach: 260, cooldown: 1.5, homeBonus: 1 },
  { count: 2, damage: 57, radius: 23, reach: 260, cooldown: 1.5, homeBonus: 1.5 },
  { count: 3, damage: 57, radius: 23, reach: 260, cooldown: 1.5, homeBonus: 1.5 },
  { count: 3, damage: 71, radius: 23, reach: 260, cooldown: 1.2, homeBonus: 1.5 },
  { count: 4, damage: 71, radius: 23, reach: 260, cooldown: 1.2, homeBonus: 1.5 },
];
export const PEEL_EVOLVED = { count: 4, damage: 80, radius: 36, reach: 300, cooldown: 1.4, homeBonus: 1.5 };

const PEEL_OUT = 0.5; // seconds on the way out
const PEEL_GRIND = { time: 0.75, every: 0.15, chase: 260 }; // evolved rings cling to their target
const PEEL_CATCH = 26;
const MAX_PEELS = 28; // throwing waits while this many are in the air

/** Everything it keeps during a run */
export function createExtraWeapons() {
  return { peels: [] };
}

export function updateExtraWeapons(game, dt, stats) {
  const { peel } = game.player.weapons;
  if (peel) {
    peel.cd -= dt;
    if (peel.cd <= 0) {
      const lv = peel.evolved ? PEEL_EVOLVED : PEEL_LEVELS[peel.level - 1];
      if (throwPeels(game, lv, peel.evolved, stats)) peel.cd = lv.cooldown * stats.cooldownMult;
    }
  }
  updatePeels(game, dt);
}

export function drawExtraWeapons(ctx, game) {
  for (const p of game.extra.peels) drawPeel(ctx, p);
}

/** Nearest living enemy in range that is not in `skip` */
function nearestEnemy(game, x, y, range, skip = null) {
  let best = null;
  let bestD2 = range * range;
  for (const e of game.enemies) {
    const d2 = (e.x - x) ** 2 + (e.y - y) ** 2;
    if (d2 < bestD2 && e.hp > 0 && !skip?.has(e)) { bestD2 = d2; best = e; }
  }
  return best;
}

// ==================== PEEL BOOMERANG ====================
function throwPeels(game, lv, evolved, stats) {
  const { peels } = game.extra;
  if (peels.length + lv.count > MAX_PEELS) return false;
  const p = game.player;
  const reach = lv.reach * stats.area;
  const nearest = nearestEnemy(game, p.x, p.y, 620);
  const base = nearest ? Math.atan2(nearest.y - p.y, nearest.x - p.x) : (p.facing > 0 ? 0 : Math.PI);

  for (let i = 0; i < lv.count; i++) {
    let angle = base + (i - (lv.count - 1) / 2) * 0.34;
    let far = reach;
    let target = null;
    if (evolved) {
      target = i === 0 ? nearest : randomEnemyWithin(game, reach);
      if (target) {
        angle = Math.atan2(target.y - p.y, target.x - p.x);
        far = Math.min(reach, Math.max(70, Math.hypot(target.x - p.x, target.y - p.y)));
      }
    }
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    far = Math.min(far, distanceToEdge(game, dirX, dirY));
    peels.push({
      x: p.x, y: p.y, fromX: p.x, fromY: p.y, dirX, dirY,
      vx: 0, vy: 0, reach: far, phase: 'out', t: 0, tick: 0, speed: 0, side: i % 2 ? 1 : -1,
      radius: lv.radius * stats.area, damage: lv.damage * stats.might, homeBonus: lv.homeBonus,
      evolved, target, rot: Math.random() * TAU, hitSet: new Set(),
    });
  }
  sound.playThrow();
  return true;
}

/** Peels turn back before they leave a narrow screen */
function distanceToEdge(game, dirX, dirY) {
  const across = (game.width / 2 - 24) / Math.max(0.001, Math.abs(dirX));
  const down = (game.height / 2 - 24) / Math.max(0.001, Math.abs(dirY));
  return Math.min(across, down);
}

function randomEnemyWithin(game, range) {
  const { enemies, player } = game;
  if (enemies.length === 0) return null;
  const start = Math.floor(Math.random() * enemies.length);
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[(start + i) % enemies.length];
    if (Math.hypot(e.x - player.x, e.y - player.y) < range && onScreen(game, e.x, e.y)) return e;
  }
  return null;
}

/** A new part of the flight may hit everyone again */
function startPhase(peel, phase) {
  peel.phase = phase;
  peel.t = 0;
  peel.hitSet.clear();
}

function updatePeels(game, dt) {
  const { peels } = game.extra;
  const p = game.player;
  for (let i = peels.length - 1; i >= 0; i--) {
    const peel = peels[i];
    const wasX = peel.x;
    const wasY = peel.y;
    peel.t += dt;
    peel.rot += dt * (peel.phase === 'grind' ? 26 : 17);

    if (peel.phase === 'out') {
      const k = Math.min(1, peel.t / PEEL_OUT);
      const far = peel.reach * (1 - (1 - k) * (1 - k)); // slows down towards the turning point
      peel.x = peel.fromX + peel.dirX * far;
      peel.y = peel.fromY + peel.dirY * far;
      if (k >= 1) startPhase(peel, peel.evolved ? 'grind' : 'back');
    } else if (peel.phase === 'grind') {
      const { target } = peel;
      if (target?.hp > 0) {
        const dx = target.x - peel.x;
        const dy = target.y - peel.y;
        const step = Math.min(1, (PEEL_GRIND.chase * dt) / (Math.hypot(dx, dy) || 1));
        peel.x += dx * step;
        peel.y += dy * step;
      }
      peel.tick -= dt;
      if (peel.tick <= 0) {
        peel.tick += PEEL_GRIND.every;
        peel.hitSet.clear();
      }
      if (peel.t >= PEEL_GRIND.time) startPhase(peel, 'back');
    } else {
      const dx = p.x - peel.x;
      const dy = p.y - peel.y;
      const dist = Math.hypot(dx, dy) || 1;
      peel.speed += 1300 * dt; // always ends up faster than Doro
      const step = peel.speed * dt;
      if (dist <= Math.max(PEEL_CATCH, step)) {
        peels.splice(i, 1);
        game._spawnParticle(p.x, p.y - 6, 0, -40, '#ffd166', 4, 0.25);
        continue;
      }
      const swing = peel.side * Math.max(0, 0.9 - peel.t * 1.6); // comes home in a curve
      peel.x += (dx / dist - (dy / dist) * swing) * step;
      peel.y += (dy / dist + (dx / dist) * swing) * step;
    }
    peel.vx = (peel.x - wasX) / dt;
    peel.vy = (peel.y - wasY) / dt;
    if (peel.evolved && Math.random() < dt * 16) {
      const a = Math.random() * TAU;
      game._spawnParticle(peel.x + Math.cos(a) * peel.radius, peel.y + Math.sin(a) * peel.radius, -Math.sin(a) * 90, Math.cos(a) * 90, '#ffd166', 3, 0.3);
    }
    hitWithPeel(game, peel);
  }
}

function hitWithPeel(game, peel) {
  const damage = peel.damage * (peel.phase === 'back' ? peel.homeBonus : 1);
  const push = peel.phase === 'grind' ? 0 : 70;
  const angle = Math.atan2(peel.vy, peel.vx);
  game._hitMapPropsInRadius(peel.x, peel.y, peel.radius, damage * 0.3);
  for (let j = game.enemies.length - 1; j >= 0; j--) {
    const e = game.enemies[j];
    if (!e || peel.hitSet.has(e.id)) continue; // one death can take others along
    const rr = peel.radius + e.radius;
    const dx = e.x - peel.x;
    const dy = e.y - peel.y;
    if (dx * dx + dy * dy > rr * rr) continue;
    peel.hitSet.add(e.id);
    game._damageEnemy(e, damage, 'peel', push, angle);
  }
}

/** The ordinary peel: a thick crescent, orange outside and white inside */
function paintPeel(c, r) {
  c.lineJoin = 'round';
  c.beginPath();
  c.arc(0, 0, r, -2.5, 0.95);
  c.quadraticCurveTo(r * 0.42, r * 0.42, r * 0.36, 0);
  c.arc(-r * 0.02, r * 0.02, r * 0.4, -0.1, -2.3, true);
  c.quadraticCurveTo(-r * 0.62, -r * 0.42, Math.cos(-2.5) * r, Math.sin(-2.5) * r);
  c.closePath();
  const skin = c.createRadialGradient(0, 0, r * 0.35, 0, 0, r);
  skin.addColorStop(0, '#fff3d6');
  skin.addColorStop(0.36, '#ffe3a8');
  skin.addColorStop(0.44, '#ffb84d');
  skin.addColorStop(0.8, '#ff9f1c');
  skin.addColorStop(1, '#f07000');
  c.fillStyle = skin;
  c.fill();
  c.strokeStyle = '#7f2b00';
  c.lineWidth = 1.8;
  c.stroke();
  c.fillStyle = 'rgba(190, 74, 0, 0.6)'; // pores
  for (let i = 0; i < 6; i++) {
    const a = -2.1 + i * 0.52;
    c.beginPath(); c.arc(Math.cos(a) * r * (i % 2 ? 0.86 : 0.72), Math.sin(a) * r * (i % 2 ? 0.86 : 0.72), r * 0.05, 0, TAU); c.fill();
  }
  c.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  c.lineWidth = r * 0.09;
  c.lineCap = 'round';
  c.beginPath(); c.arc(0, 0, r * 0.84, -1.5, -0.7); c.stroke();
  // The leaf that is still hanging on
  c.fillStyle = '#40c057';
  c.strokeStyle = '#1b5e20';
  c.lineWidth = 1.2;
  c.beginPath(); c.ellipse(-r * 0.86, -r * 0.78, r * 0.3, r * 0.15, 0.75, 0, TAU); c.fill(); c.stroke();
}

/** Evolved: a little golden planet inside a spinning band of peel */
function paintSaturn(c, r, scale) {
  const band = r * 0.3;
  c.save();
  c.shadowColor = '#ff9f1c';
  c.shadowBlur = 12 * scale; // blur ignores the context scale
  c.strokeStyle = '#ff9f1c';
  c.lineWidth = band;
  c.beginPath(); c.arc(0, 0, r - band / 2, 0, TAU); c.stroke();
  c.restore();
  c.strokeStyle = '#fff0c2';
  c.lineWidth = band * 0.28;
  c.beginPath(); c.arc(0, 0, r - band, 0, TAU); c.stroke();
  c.strokeStyle = '#ff6eb4';
  c.lineWidth = band * 0.22;
  c.beginPath(); c.arc(0, 0, r - band * 0.3, 0, TAU); c.stroke();
  // Three teeth of peel show which way it turns
  c.fillStyle = '#ffd166';
  c.strokeStyle = '#a34700';
  c.lineWidth = 1.4;
  for (let i = 0; i < 3; i++) {
    c.save();
    c.rotate((i / 3) * TAU);
    c.beginPath();
    c.arc(0, 0, r * 1.02, 0, 0.75);
    c.quadraticCurveTo(r * 1.08, r * 0.72, r * 1.3, r * 0.2);
    c.quadraticCurveTo(r * 1.16, r * 0.06, r * 1.02, 0);
    c.closePath(); c.fill(); c.stroke();
    c.restore();
  }
}

function drawPeel(ctx, peel) {
  const r = Math.max(4, Math.round(peel.radius));
  // The saturn ring looks the same every third of a turn
  const [step, angle] = peel.evolved ? turnStep(peel.rot, 16, TAU / 3) : turnStep(peel.rot, 32);
  const sprite = cachedSprite(`peel|${peel.evolved}|${r}|${step}`, r * 1.35 + (peel.evolved ? 14 : 4), (c, scale) => {
    c.rotate(angle);
    if (peel.evolved) paintSaturn(c, r, scale);
    else paintPeel(c, r);
  });
  for (let g = 2; g > 0; g--) { // afterimages along its path
    ctx.globalAlpha = 0.34 - g * 0.1;
    stamp(ctx, sprite, peel.x - peel.vx * 0.026 * g, peel.y - peel.vy * 0.026 * g);
  }
  ctx.globalAlpha = 1;
  if (peel.evolved) {
    if (peel.phase === 'grind') {
      ctx.globalAlpha = 0.45;
      drawGlow(ctx, peel.x, peel.y, peel.radius * 1.7, '#ffd166');
      ctx.globalAlpha = 1;
    }
    stamp(ctx, sprite, peel.x, peel.y);
    drawMandarin(ctx, peel.x, peel.y, peel.radius * 0.42, -peel.rot * 0.4, false);
  } else {
    stamp(ctx, sprite, peel.x, peel.y);
  }
}
