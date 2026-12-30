// ============================================================
// DORO SURVIVORS 2.0 — Paradise Frostlands: ice and momentum
// ============================================================

import { onScreen } from './cast-tools.js';
import { cachedSprite, stamp, turnStep } from './sprites.js';
import { sound } from './audio.js';
import {
  COLORS, poly, line, paintHeart, bossTypes, createColossusState, calmColossus, moveColossus, platedDamage,
  updateCrystals, drawGrowing, drawCrystalCue, drawColossusFloor, drawColossusOver, paintColossus,
} from './cast-snow-boss.js';

const TAU = Math.PI * 2;
const { body: BODY, edge: EDGE, frost: FROST, danger: DANGER } = COLORS;

const SHELL = { from: 0.8, share: 0.14, ice: 0.58, shatter: 240 };
const SKATER = { from: 1.3, share: 0.08 };
const SKATE = { aim: 0.5, lock: 0.12, top: 420, turn: 1.25, drag: 0.62, stop: 95, push: 0.22 };
const TRAIL = { every: 0.06, life: 0.7, max: 140, half: 9 };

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

// ==================== SKATER ====================
/** Stands and aims, pushes off, then steers too weakly to follow: it slides past in a curve */
function moveSkater(game, e, dt, { dx, dy, slowMult }) {
  const own = e.own;
  // The engine skips `move` while it is frozen or recycled, so a gap in time means it lost its run
  const thrown = game.time - own.seen > dt * 1.5 || game.burst?.flung?.some((f) => f.e === e);
  own.seen = game.time;
  if (thrown) startAim(own);

  const want = Math.atan2(dy, dx);
  if (own.speed === 0) {
    e.vx = e.vy = 0;
    if (own.aim > SKATE.lock) own.angle = want; // the last moment is fixed, so sidestepping works
    own.aim -= dt * slowMult;
    if (own.aim > 0) return;
    own.speed = Math.min(e.speed, SKATE.top);
    own.slide = 0;
    return;
  }
  const off = Math.atan2(Math.sin(want - own.angle), Math.cos(want - own.angle));
  const turn = SKATE.turn * dt;
  own.angle += Math.max(-turn, Math.min(turn, off));
  own.slide += dt;
  own.speed *= Math.exp(-SKATE.drag * dt);
  e.vx = Math.cos(own.angle) * own.speed * slowMult;
  e.vy = Math.sin(own.angle) * own.speed * slowMult;
  leaveTrail(game, e, dt);
  if (own.speed < SKATE.stop) startAim(own);
}

function startAim(own) {
  own.speed = 0;
  own.aim = SKATE.aim;
  own.mark = null;
}

/** Grooves in the ice, only for the eye */
function leaveTrail(game, e, dt) {
  const { trail } = game.castState;
  const own = e.own;
  own.next -= dt;
  if (own.next > 0) return;
  own.next = TRAIL.every;
  if (!onScreen(game, e.x, e.y, -40)) { own.mark = null; return; }
  const mark = { x: e.x, y: e.y, sx: -Math.sin(own.angle) * TRAIL.half, sy: Math.cos(own.angle) * TRAIL.half };
  if (own.mark) trail.push({ a: own.mark, b: mark, t: 0 });
  own.mark = mark;
  if (trail.length > TRAIL.max) trail.shift();
}

function updateTrail(game, dt) {
  const { trail } = game.castState;
  for (const s of trail) s.t += dt;
  while (trail.length && trail[0].t >= TRAIL.life) trail.shift(); // oldest first
}

const FADES = 4;

function drawTrail(ctx, trail) {
  if (!trail.length) return;
  for (let f = 0; f < FADES; f++) {
    ctx.beginPath();
    for (const { a, b, t } of trail) {
      if (Math.floor((t / TRAIL.life) * FADES) !== f) continue;
      for (const s of [-1, 1]) {
        ctx.moveTo(a.x + a.sx * s, a.y + a.sy * s);
        ctx.lineTo(b.x + b.sx * s, b.y + b.sy * s);
      }
    }
    ctx.strokeStyle = `rgba(200, 234, 255, ${0.7 * (1 - f / FADES)})`;
    ctx.lineWidth = 2.4 - f * 0.4;
    ctx.stroke();
  }
}

/** Three arrowheads light up one by one, then it goes */
function drawAim(ctx, e) {
  const lit = Math.min(3, 1 + Math.floor((1 - e.own.aim / SKATE.aim) * 3));
  const [step, angle] = turnStep(e.own.angle, 48);
  stamp(ctx, cachedSprite(`skaterAim|${lit}|${step}`, 62, (c) => {
    c.rotate(angle);
    c.lineCap = c.lineJoin = 'round';
    for (let i = 0; i < lit; i++) {
      const d = 29 + i * 11;
      for (const [w, color] of [[6.5, '#0c1730'], [3.4, lit === 3 ? '#ffffff' : DANGER]]) {
        c.strokeStyle = color;
        c.lineWidth = w;
        line(c, [[d, -7], [d + 7, 0], [d, 7]]);
      }
    }
  }), e.x, e.y);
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

// [x, y, turn] of each runner
const BLADES = {
  aim: [[0.12, -0.74, 0.42], [0.12, 0.74, -0.42]],
  push: [[0.34, -0.6, -0.05], [-0.38, 0.66, -0.75]],
  glide: [[0.28, -0.76, -0.1], [-0.3, 0.8, -0.3]],
};
const SKATER_POSES = Object.keys(BLADES);
const SKATER_TURNS = 24;

/** Seen from above, turned to where it heads */
function paintSkater(ctx, r, flash, { pose, angle }) {
  const squat = pose === 'aim' ? 0.86 : 1.08;
  ctx.rotate(angle);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 2.6;
  for (const [x, y] of BLADES[pose]) line(ctx, [[-0.1, y * 0.2], [x * 0.35 - 0.14, y * 0.68], [x, y]], r);
  // Long runners with hooked tips
  BLADES[pose].forEach(([x, y, turn], i) => {
    const out = i ? 1 : -1;
    ctx.save();
    ctx.translate(x * r, y * r);
    ctx.rotate(turn);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#7cc8ff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-0.78 * r, 0);
    ctx.quadraticCurveTo(0.1 * r, out * 0.36 * r, 0.92 * r, -out * 0.2 * r);
    ctx.quadraticCurveTo(0.1 * r, out * 0.02 * r, -0.78 * r, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  });
  ctx.fillStyle = flash ? '#ffffff' : BODY;
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0.84 * squat * r, 0);
  ctx.quadraticCurveTo(0.2 * r, -0.5 * r, -0.5 * r, -0.24 * r);
  ctx.lineTo(-0.98 * squat * r, 0);
  ctx.lineTo(-0.5 * r, 0.24 * r);
  ctx.quadraticCurveTo(0.2 * r, 0.5 * r, 0.84 * squat * r, 0);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  paintHeart(ctx, 0.12 * r, 0, r * 0.21, pose === 'aim' ? 13 : 8);
}

// ==================== CAST ====================
export const snowCast = {
  boss: 'colossus',

  types: {
    iceShell: { hp: 112, speed: 50, damage: 15, radius: 21, xp: 9, mass: 2.8, tip: 'tipShell' },
    // speed: at the push, it fades while it slides
    skater: { hp: 50, speed: 325, damage: 13, radius: 16, xp: 8, mass: 1.2, tip: 'tipSkater' },
    ...bossTypes,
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
    skater: {
      reach: 1.6,
      pose(e) {
        const own = e.own;
        const pose = own?.speed === 0 ? 0 : (own?.slide < SKATE.push ? 1 : 2);
        const [turn, angle] = turnStep(own?.angle || 0, SKATER_TURNS);
        return [pose * SKATER_TURNS + turn, { pose: SKATER_POSES[pose], angle }];
      },
      paint: paintSkater,
    },
    colossus: { reach: 1.9, paintBoss: paintColossus },
  },

  create: () => ({ trail: [] }),

  pick(minute) {
    const r = Math.random();
    if (minute >= SHELL.from && r < SHELL.share) return 'iceShell';
    if (minute >= SKATER.from && r > 1 - SKATER.share) return 'skater';
    return null;
  },

  spawned(game, e) {
    if (e.type === 'iceShell') Object.assign(e.own, { core: Math.round(e.maxHp * (1 - SHELL.ice)), bare: false });
    else if (e.type === 'colossus') Object.assign(e.own, createColossusState());
    else if (e.type === 'skater') {
      Object.assign(e.own, { angle: 0, slide: 0, next: 0, seen: game.time });
      startAim(e.own);
    }
  },

  update(game, dt) {
    updateTrail(game, dt);
    updateCrystals(game, dt);
  },

  move(game, e, dt, to) {
    if (e.type === 'colossus') moveColossus(game, e, dt, to);
    else if (e.type === 'skater') moveSkater(game, e, dt, to);
    else {
      e.vx = (to.dx / to.dist) * e.speed * to.slowMult;
      e.vy = (to.dy / to.dist) * e.speed * to.slowMult;
    }
  },

  takeDamage(game, e, damage) {
    if (e.type === 'colossus') return platedDamage(e, damage);
    if (e.type === 'iceShell' && !e.own.bare && e.hp - damage <= e.own.core) breakIce(game, e);
    return damage;
  },

  killed(game, e) {
    if (e.type === 'colossus') calmColossus(game, e);
    // The queen fell: the field goes quiet for the victory
    else if (e.isFinalBoss) for (const o of game.enemies) if (o.type === 'colossus') calmColossus(game, o);
  },

  propBroken(game, prop) {
    if (prop.kind !== 'crystal') return;
    for (const e of game.enemies) {
      if (e.type !== 'iceShell' || e.own.bare || Math.hypot(e.x - prop.x, e.y - prop.y) >= SHELL.shatter) continue;
      e.hp = Math.min(e.hp, e.own.core);
      breakIce(game, e);
    }
  },

  drawFloor(ctx, game) {
    drawTrail(ctx, game.castState.trail);
    for (const pr of game.mapProps) if (pr.kind === 'growing') drawGrowing(ctx, pr);
    for (const e of game.enemies) if (e.type === 'colossus') drawColossusFloor(ctx, e);
  },

  drawOver(ctx, game) {
    for (const e of game.enemies) {
      if (e.type === 'skater' && e.own.speed === 0 && e.freezeTimer <= 0 && onScreen(game, e.x, e.y, -40)) drawAim(ctx, e);
      else if (e.type === 'colossus') drawColossusOver(ctx, e, game.time);
    }
    for (const pr of game.mapProps) if (pr.boss) drawCrystalCue(ctx, pr, game.time);
  },
};
