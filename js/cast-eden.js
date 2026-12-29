// ============================================================
// DORO SURVIVORS 2.0 — Eden Sakura Plaza: things that grow and heal
// ============================================================

import { onScreen, hurtByHazard } from './cast-tools.js';
import { cachedSprite, stamp, turnStep, drawGlow } from './sprites.js';
import { sound } from './audio.js';

const TAU = Math.PI * 2;
const BODY = '#27142f';
const PINK = '#ff5c9a';
const CORE = '#ff1e6e';
const HOT = '#ffe9f1';
const STEM = '#58c98a';
const DANGER = '#ff2348'; // solid edge with teeth: this will hurt you

const BUD = { from: 0.7, share: 0.15 };
const SEED = { fuse: 1.05, radius: 56, max: 8 };

// ==================== SEEDS ====================
/** A bud fell: its seed stays. Burst skills and bombs clear the screen, so they leave none */
function dropSeed(game, e, weaponId) {
  const { seeds } = game.castState;
  if (!weaponId || weaponId === 'burst' || seeds.length >= SEED.max || !onScreen(game, e.x, e.y)) return;
  seeds.push({ x: e.x, y: e.y, t: 0, damage: e.damage });
}

function updateSeeds(game, dt) {
  const { seeds } = game.castState;
  const p = game.player;
  for (let i = seeds.length - 1; i >= 0; i--) {
    const s = seeds[i];
    s.t += dt;
    if (s.t < SEED.fuse) continue;
    seeds.splice(i, 1);
    game.effects.blast(s.x, s.y, SEED.radius, CORE, 0.35);
    game.effects.ring(s.x, s.y, SEED.radius, '#ffffff', 0.3, 5);
    game._burstParticles(s.x, s.y, 6, 60, 4, 0.4, ['#ffffff', '#ff6fa8']);
    sound.playExplosion(false);
    if (Math.hypot(s.x - p.x, s.y - p.y) < SEED.radius) hurtByHazard(game, s.damage);
  }
}

function drawSeedGround(ctx, s) {
  ctx.fillStyle = 'rgba(255, 35, 72, 0.17)';
  ctx.beginPath(); ctx.arc(s.x, s.y, SEED.radius, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255, 35, 72, 0.3)'; // reaches the edge exactly when it bursts
  ctx.beginPath(); ctx.arc(s.x, s.y, SEED.radius * Math.min(1, s.t / SEED.fuse), 0, TAU); ctx.fill();
}

function drawSeedEdge(ctx, s) {
  const late = s.t > SEED.fuse * 0.8;
  stamp(ctx, cachedSprite(`seedEdge|${late}`, SEED.radius + 3, (c) => {
    c.strokeStyle = c.fillStyle = late ? '#ffffff' : DANGER;
    c.lineWidth = 2.6;
    c.beginPath(); c.arc(0, 0, SEED.radius, 0, TAU); c.stroke();
    c.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      c.moveTo(Math.cos(a - 0.08) * SEED.radius, Math.sin(a - 0.08) * SEED.radius);
      c.lineTo(Math.cos(a) * (SEED.radius - 7), Math.sin(a) * (SEED.radius - 7));
      c.lineTo(Math.cos(a + 0.08) * SEED.radius, Math.sin(a + 0.08) * SEED.radius);
    }
    c.fill();
  }), s.x, s.y);

  const swell = Math.min(8, Math.floor((s.t / SEED.fuse) * 9));
  stamp(ctx, cachedSprite(`seed|${swell}`, 33, (c) => {
    const k = swell / 8;
    const r = 6 + k * 7;
    drawGlow(c, 0, 0, r * 2.4, CORE);
    c.fillStyle = BODY;
    c.strokeStyle = PINK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, -r * 1.3);
    c.quadraticCurveTo(r * 1.3, 0, 0, r);
    c.quadraticCurveTo(-r * 1.3, 0, 0, -r * 1.3);
    c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = HOT;
    c.lineWidth = 1 + k * 2.4;
    c.beginPath(); c.moveTo(0, -r * 0.7); c.lineTo(0, r * 0.45); c.stroke();
  }), s.x, s.y);
}

// ==================== PICTURES ====================
/** A pointed petal from 0,0 along +x */
function petalPath(ctx, len, wide) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.18, -wide * 1.1, len * 0.72, -wide * 1.05, len, 0);
  ctx.bezierCurveTo(len * 0.72, wide * 1.05, len * 0.18, wide * 1.1, 0, 0);
  ctx.closePath();
}

/** A pointed bulb on two root feet, its core seen through a slit */
function paintBud(ctx, r, flash, { tilt, step }) {
  ctx.lineJoin = ctx.lineCap = 'round';
  const stem = flash ? '#ffffff' : STEM;
  ctx.strokeStyle = stem;
  ctx.lineWidth = r * 0.2;
  for (const s of [-1, 1]) {
    const lift = Math.max(0, Math.sin(step) * -s) * r * 0.22;
    ctx.beginPath();
    ctx.moveTo(s * r * 0.3, r * 0.6);
    ctx.lineTo(s * r * 0.5, r * 1.02 - lift);
    ctx.lineTo(s * r * 0.92, r * 1.08 - lift);
    ctx.stroke();
  }

  ctx.rotate(tilt);
  ctx.fillStyle = flash ? '#ffffff' : '#1d3b31';
  ctx.lineWidth = 1.7;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * r * 0.3, r * 0.62);
    ctx.scale(s, 1);
    ctx.rotate(-0.5);
    petalPath(ctx, r, r * 0.3);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = flash ? '#ffffff' : BODY;
  ctx.strokeStyle = flash ? '#ffffff' : PINK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.24);
  ctx.bezierCurveTo(r * 0.3, -r * 0.72, r * 0.94, -r * 0.42, r * 0.8, r * 0.24);
  ctx.bezierCurveTo(r * 0.7, r * 0.86, -r * 0.7, r * 0.86, -r * 0.8, r * 0.24);
  ctx.bezierCurveTo(-r * 0.94, -r * 0.42, -r * 0.3, -r * 0.72, 0, -r * 1.24);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  if (flash) return;

  drawGlow(ctx, 0, r * 0.08, r * 0.8, CORE);
  ctx.fillStyle = CORE;
  ctx.beginPath(); ctx.ellipse(0, r * 0.06, r * 0.23, r * 0.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = HOT;
  ctx.beginPath(); ctx.ellipse(0, r * 0.06, r * 0.09, r * 0.28, 0, 0, TAU); ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const s of [-1, 1]) {
    ctx.moveTo(0, -r * 1.2);
    ctx.bezierCurveTo(s * r * 0.5, -r * 0.45, s * r * 0.42, r * 0.3, s * r * 0.1, r * 0.68);
  }
  ctx.stroke();
}

// ==================== CAST ====================
export const edenCast = {
  boss: 'chatterbox',

  types: {
    bud: { hp: 52, speed: 50, damage: 13, radius: 17, xp: 6, mass: 1.5, tip: 'tipBud' },
  },

  painters: {
    bud: {
      reach: 1.4,
      pose(e, time) {
        const [frame, turn] = turnStep(time * 5 + (e.seed || 0), 16);
        return [frame, { tilt: Math.sin(turn) * 0.09, step: turn }];
      },
      paint: paintBud,
    },
  },

  create: () => ({ seeds: [] }),

  pick(minute) {
    if (minute >= BUD.from && Math.random() < BUD.share) return 'bud';
    return null;
  },

  update(game, dt) {
    updateSeeds(game, dt);
  },

  move(game, e, dt, { dx, dy, dist, slowMult }) {
    e.vx = (dx / dist) * e.speed * slowMult;
    e.vy = (dy / dist) * e.speed * slowMult;
  },

  killed(game, e, weaponId) {
    if (e.type === 'bud') dropSeed(game, e, weaponId);
    else if (e.isFinalBoss) game.castState.seeds = [];
  },

  drawFloor(ctx, game) {
    for (const s of game.castState.seeds) drawSeedGround(ctx, s);
  },

  drawOver(ctx, game) {
    for (const s of game.castState.seeds) drawSeedEdge(ctx, s);
  },
};
