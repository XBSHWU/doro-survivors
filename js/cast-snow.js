// ============================================================
// DORO SURVIVORS 2.0 — Paradise Frostlands: ice and momentum
// ============================================================

import { onScreen } from './cast-tools.js';
import { turnStep } from './sprites.js';
import { sound } from './audio.js';
import { COLORS, poly, line, paintHeart } from './cast-snow-boss.js';

const TAU = Math.PI * 2;
const { body: BODY, edge: EDGE, frost: FROST } = COLORS;

const SHELL = { from: 0.8, share: 0.14, ice: 0.58, shatter: 240 };

// ==================== ICE SHELL ====================
// The ice is the outer part of its health bar, so weapons get full credit for breaking it

/** 1 untouched, 0 gone */
const iceLeft = (e) => (e.own?.bare ? 0 : (e.hp - e.own.core) / (e.maxHp - e.own.core));

function breakIce(game, e) {
  e.own.bare = true;
  if (!onScreen(game, e.x, e.y)) return;
  game._burstParticles(e.x, e.y, 7, 70, 4, 0.4, ['#ffffff', FROST]);
  game.effects.ring(e.x, e.y, e.radius * 1.9, FROST, 0.3, 4);
  sound.playNoise(0.1, 0.05, 3200);
}

// ==================== PICTURES ====================
const BLOCK = [[-0.96, -0.6], [0.84, -0.68], [1.02, 0.5], [0.74, 0.86], [-0.76, 0.9], [-1.06, 0.52]];
const LID = [[-0.96, -0.6], [-0.52, -1.14], [0.5, -1.2], [0.84, -0.68]];
// Cracked: the upper right corner is gone
const CHIPPED = [
  [-0.96, -0.6], [0.02, -0.64], [0.2, -0.3], [0.5, -0.34], [0.62, 0.02],
  [0.96, 0.1], [1.02, 0.5], [0.74, 0.86], [-0.76, 0.9], [-1.06, 0.52],
];
const CHIPPED_LID = [[-0.96, -0.6], [-0.52, -1.14], [-0.06, -1.17], [0.02, -0.64]];
const CRACKS = [
  [[0.2, -0.3], [-0.02, 0.06], [0.14, 0.3], [-0.16, 0.86]],
  [[-0.02, 0.06], [-0.42, 0.18], [-0.6, 0.5], [-1.0, 0.56]],
  [[0.14, 0.3], [0.52, 0.42], [0.72, 0.8]],
  [[0.02, -0.64], [-0.3, -0.42], [-0.44, -0.08]],
];
const CHIPS = [[-1.1, 0.72, 0.26], [-0.78, 1.06, 0.2], [0.82, 1.02, 0.25], [1.16, 0.64, 0.18]];
const WHOLE = 0;
const CRACKED = 1;
const BARE = 2;

function paintIceShell(ctx, r, flash, { state, step }) {
  ctx.rotate(Math.sin(step) * 0.05);
  ctx.lineJoin = 'round';
  if (state === BARE) {
    ctx.fillStyle = '#9fd4fb';
    ctx.strokeStyle = '#eaf8ff';
    ctx.lineWidth = 1.2;
    for (const [x, y, s] of CHIPS) {
      poly(ctx, [[x - s, y + s * 0.5], [x - s * 0.3, y - s], [x + s, y - s * 0.1], [x + s * 0.5, y + s * 0.7]], r);
      ctx.fill(); ctx.stroke();
    }
  }
  paintWalker(ctx, r * (state === BARE ? 1.16 : 0.9), flash, step, state === BARE);
  if (state !== BARE) paintBlock(ctx, r, flash, state === CRACKED);
}

/** Heavy shoulders over a narrow waist: a wedge, unlike the round and six-sided foes */
function paintWalker(ctx, r, flash, step, bare) {
  ctx.fillStyle = flash ? '#ffffff' : BODY;
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = bare ? 2 : 1.6;
  const part = (pts) => { poly(ctx, pts, r); ctx.fill(); ctx.stroke(); };
  for (const s of [-1, 1]) {
    const y = 0.92 + Math.sin(step) * 0.1 * s;
    part([[s * 0.14, 0.3], [s * 0.42, 0.3], [s * 0.56, y], [s * 0.08, y]]);
  }
  part([[-0.52, -0.52], [0.52, -0.52], [0.32, 0.46], [-0.32, 0.46]]);
  for (const s of [-1, 1]) part([[s * 0.42, -0.62], [s * 0.84, -0.44], [s * 0.94, 0.16], [s * 0.6, 0.3], [s * 0.46, -0.08]]);
  part([[-0.24, -0.52], [-0.17, -0.84], [0.17, -0.84], [0.24, -0.52]]);
  paintHeart(ctx, 0, -0.12 * r, r * 0.21, bare ? 11 : 6);
  if (!bare) return;
  // Frost still clinging to the shoulders
  ctx.fillStyle = FROST;
  poly(ctx, [[-0.9, -0.42], [-0.72, -0.86], [-0.6, -0.56], [-0.46, -0.74], [-0.4, -0.5]], r); ctx.fill();
  poly(ctx, [[0.88, -0.4], [0.8, -0.72], [0.62, -0.5]], r); ctx.fill();
}

function paintBlock(ctx, r, flash, cracked) {
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, flash ? 'rgba(255, 255, 255, 0.95)' : 'rgba(170, 220, 255, 0.62)');
  g.addColorStop(0.5, flash ? 'rgba(255, 255, 255, 0.9)' : 'rgba(96, 160, 215, 0.36)');
  g.addColorStop(1, flash ? 'rgba(255, 255, 255, 0.95)' : 'rgba(120, 185, 240, 0.58)');
  ctx.strokeStyle = '#eaf8ff';
  ctx.lineWidth = 2.2;
  ctx.fillStyle = g;
  poly(ctx, cracked ? CHIPPED : BLOCK, r); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(226, 246, 255, 0.86)';
  poly(ctx, cracked ? CHIPPED_LID : LID, r); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2;
  line(ctx, [[-0.8, 0.02], [-0.5, -0.4]], r);
  line(ctx, [[-0.78, 0.32], [-0.62, 0.1]], r);
  if (!cracked) return;
  // Dark line under a white one, so the crack reads at any size
  for (const [color, w] of [['#0c1730', 3], ['#ffffff', 1.1]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    for (const c of CRACKS) line(ctx, c, r);
  }
  ctx.fillStyle = FROST;
  poly(ctx, [[0.86, -0.5], [1.12, -0.62], [1.08, -0.32]], r); ctx.fill();
  poly(ctx, [[0.5, -0.84], [0.72, -0.98], [0.76, -0.72]], r); ctx.fill();
}

// ==================== CAST ====================
export const snowCast = {
  boss: 'chatterbox',

  types: {
    iceShell: { hp: 112, speed: 50, damage: 15, radius: 21, xp: 9, mass: 2.8, tip: 'tipShell' },
  },

  painters: {
    iceShell: {
      reach: 1.4,
      pose(e, time) {
        const [frame, step] = turnStep(time * 5 + (e.seed || 0), 12);
        // Its death picture has no `own`: the ice is gone by then
        const ice = e.own?.core ? iceLeft(e) : 0;
        const state = ice <= 0 ? BARE : (ice <= 0.5 ? CRACKED : WHOLE);
        return [state * 12 + frame, { state, step }];
      },
      paint: paintIceShell,
    },
  },

  pick(minute) {
    const r = Math.random();
    if (minute >= SHELL.from && r < SHELL.share) return 'iceShell';
    return null;
  },

  spawned(game, e) {
    if (e.type === 'iceShell') Object.assign(e.own, { core: Math.round(e.maxHp * (1 - SHELL.ice)), bare: false });
  },

  move(game, e, dt, to) {
    e.vx = (to.dx / to.dist) * e.speed * to.slowMult;
    e.vy = (to.dy / to.dist) * e.speed * to.slowMult;
  },

  takeDamage(game, e, damage) {
    if (e.type === 'iceShell' && !e.own.bare && e.hp - damage <= e.own.core) breakIce(game, e);
    return damage;
  },

  propBroken(game, prop) {
    if (prop.kind !== 'crystal') return;
    for (const e of game.enemies) {
      if (e.type !== 'iceShell' || e.own.bare || Math.hypot(e.x - prop.x, e.y - prop.y) >= SHELL.shatter) continue;
      e.hp = Math.min(e.hp, e.own.core);
      breakIce(game, e);
    }
  },
};
