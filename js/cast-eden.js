// ============================================================
// DORO SURVIVORS 2.0 — Eden Sakura Plaza: things that grow and heal
// ============================================================

import { onScreen, hurtByHazard } from './cast-tools.js';
import { cachedSprite, stamp, turnStep, drawGlow } from './sprites.js';
import { sound } from './audio.js';
import {
  COLORS, petalPath, bossTypes, createBlossomState, calmBlossom, moveBlossom, movePod, clearLostPods,
  drawBlossomFloor, drawBlossomOver, paintBlossom, podPose, paintPod, paintPetal,
} from './cast-eden-boss.js';

const TAU = Math.PI * 2;
const { body: BODY, pink: PINK, core: CORE, hot: HOT, stem: STEM, leaf: LEAF, heal: HEAL, danger: DANGER } = COLORS;

const BUD = { from: 0.7, share: 0.15 };
const SEED = { fuse: 1.05, radius: 56, max: 8 };

const POLLINATOR = { from: 1.5, share: 0.05, max: 3, keep: 160 };
const PULSE = { every: 3.4, radius: 112, share: 0.2, targets: 8, shown: 0.5, drift: 1.3 };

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

// ==================== HEALING ====================
/** Holds its distance, then after each pulse drifts in, within reach of every weapon */
function movePollinator(game, e, dt, { dx, dy, dist, slowMult }) {
  const own = e.own;
  const speed = e.speed * slowMult;
  own.drift -= dt;
  if (own.drift > 0) {
    const pull = dist > 60 ? 0.8 : 0;
    e.vx = (dx / dist) * speed * pull;
    e.vy = (dy / dist) * speed * pull;
    return;
  }
  const pull = Math.max(-1, Math.min(1, (dist - POLLINATOR.keep) / 40));
  const side = own.side * 0.4 * (1 - Math.abs(pull));
  e.vx = ((dx / dist) * pull - (dy / dist) * side) * speed;
  e.vy = ((dy / dist) * pull + (dx / dist) * side) * speed;

  if (!onScreen(game, e.x, e.y)) return; // no healing where nobody can see it
  own.charge += dt / PULSE.every;
  if (own.charge < 1) return;
  own.charge = 0;
  own.drift = PULSE.drift;
  healAround(game, e);
}

function healAround(game, healer) {
  const { links } = game.castState;
  let left = PULSE.targets;
  for (const e of game.enemies) {
    if (left === 0) break;
    if (e.isBoss || e.elite || e.harmless || e.type === 'pollinator' || e.hp >= e.maxHp) continue;
    if (Math.hypot(e.x - healer.x, e.y - healer.y) > PULSE.radius) continue;
    e.hp = Math.min(e.maxHp, e.hp + e.maxHp * PULSE.share);
    links.push({ from: healer, to: e, t: 0 });
    left -= 1;
  }
  game.effects.ring(healer.x, healer.y, PULSE.radius, HEAL, 0.4, 5);
}

function updateLinks(game, dt) {
  const { links } = game.castState;
  for (let i = links.length - 1; i >= 0; i--) {
    links[i].t += dt;
    if (links[i].t >= PULSE.shown || links[i].to.hp <= 0) links.splice(i, 1);
  }
}

/** Petal-shaped edge, so it is never mistaken for a danger circle */
function drawHealRing(ctx, e) {
  const R = PULSE.radius;
  stamp(ctx, cachedSprite('healRing', R * 1.08, (c) => {
    c.fillStyle = 'rgba(170, 255, 60, 0.1)';
    c.strokeStyle = 'rgba(196, 255, 77, 0.8)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(R, 0);
    for (let i = 0; i < 14; i++) {
      const mid = ((i + 0.5) / 14) * TAU;
      const end = ((i + 1) / 14) * TAU;
      c.quadraticCurveTo(Math.cos(mid) * R * 1.12, Math.sin(mid) * R * 1.12, Math.cos(end) * R, Math.sin(end) * R);
    }
    c.closePath(); c.fill(); c.stroke();
  }), e.x, e.y);
  // Closes in as the next pulse charges
  ctx.strokeStyle = `rgba(196, 255, 77, ${0.25 + e.own.charge * 0.45})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(e.x, e.y, R * (1 - e.own.charge * 0.8), 0, TAU); ctx.stroke();
}

function drawLink(ctx, { from, to, t }) {
  const k = t / PULSE.shown;
  if (from.hp > 0) {
    ctx.strokeStyle = 'rgba(196, 255, 77, 0.6)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 2;
    ctx.setLineDash([1, 7]);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo((from.x + to.x) / 2, Math.min(from.y, to.y) - 16, to.x, to.y - to.radius * 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineCap = 'butt';
  }
  stamp(ctx, cachedSprite('healPlus', 10, (c) => {
    c.lineCap = 'round';
    for (const [w, color] of [[7.5, '#14210a'], [3.6, HEAL]]) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath(); c.moveTo(-5, 0); c.lineTo(5, 0); c.moveTo(0, -5); c.lineTo(0, 5); c.stroke();
    }
  }), to.x, to.y - to.radius - 13 - k * 8);
}

// ==================== PICTURES ====================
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
  ctx.fillStyle = flash ? '#ffffff' : LEAF;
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

/** Four swept wings round a thin body: the only wide outline in the crowd. step: wing beat */
function paintPollinator(ctx, r, flash, { step }) {
  const line = flash ? '#ffffff' : PINK;
  ctx.lineJoin = ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.scale(s * (0.86 + Math.sin(step) * 0.14), 1);
    ctx.fillStyle = flash ? '#ffffff' : BODY;
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(r * 0.14, r * 0.1);
    ctx.lineTo(r * 0.98, r * 0.32);
    ctx.lineTo(r * 0.76, r * 1.16);
    ctx.lineTo(r * 0.42, r * 0.78);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(r * 0.14, -r * 0.24);
    ctx.quadraticCurveTo(r * 0.7, -r * 1.12, r * 1.36, -r * 0.94);
    ctx.quadraticCurveTo(r * 1.34, -r * 0.1, r * 0.92, r * 0.28);
    ctx.lineTo(r * 0.14, r * 0.16);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Feeler, then the eye-spot on the wing
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(r * 0.08, -r * 0.6);
    ctx.quadraticCurveTo(r * 0.16, -r * 1.05, r * 0.46, -r * 1.24);
    ctx.stroke();
    if (!flash) {
      ctx.strokeStyle = 'rgba(196, 255, 77, 0.75)';
      ctx.beginPath(); ctx.arc(r * 0.9, -r * 0.42, r * 0.2, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  ctx.fillStyle = flash ? '#ffffff' : '#43204d';
  ctx.strokeStyle = line;
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(0, r * 0.12, r * 0.26, r * 0.86, 0, 0, TAU); ctx.fill(); ctx.stroke();
  if (flash) return;
  drawGlow(ctx, 0, -r * 0.08, r * 0.8, HEAL);
  ctx.fillStyle = HEAL;
  ctx.beginPath(); ctx.arc(0, -r * 0.08, r * 0.25, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, -r * 0.08, r * 0.11, 0, TAU); ctx.fill();
}

const isHealing = (e) => e.type === 'pollinator' && e.freezeTimer <= 0;

/** The queen fell: the field goes quiet for the victory */
function clearHazards(game) {
  game.castState.seeds = [];
  for (const e of game.enemies) {
    if (e.type === 'blossom') calmBlossom(game, e);
    else if (e.type === 'pod') e.own.from = { hp: 0 };
  }
}

// ==================== CAST ====================
export const edenCast = {
  boss: 'blossom',

  types: {
    bud: { hp: 58, speed: 52, damage: 15, radius: 17, xp: 6, mass: 1.5, tip: 'tipBud' },
    pollinator: { hp: 34, speed: 92, damage: 8, radius: 15, xp: 9, mass: 0.8, tip: 'tipPollinator' },
    ...bossTypes,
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
    pollinator: {
      reach: 1.5,
      pose(e, time) {
        const [frame, turn] = turnStep(time * 16 + (e.seed || 0), 10);
        return [frame, { step: turn }];
      },
      paint: paintPollinator,
    },
    pod: { reach: 1.7, pose: podPose, paint: paintPod },
    blossom: { reach: 2.2, paintBoss: paintBlossom },
  },

  create: () => ({ seeds: [], links: [] }),

  pick(minute, endless, game) {
    const r = Math.random();
    if (minute >= BUD.from && r < BUD.share) return 'bud';
    if (minute >= POLLINATOR.from && r > 1 - POLLINATOR.share
      && game.enemies.filter((e) => e.type === 'pollinator').length < POLLINATOR.max) return 'pollinator';
    return null;
  },

  spawned(game, e) {
    if (e.type === 'pollinator') Object.assign(e.own, { charge: 0, drift: 0, side: Math.random() < 0.5 ? -1 : 1 });
    else if (e.type === 'blossom') Object.assign(e.own, createBlossomState());
  },

  update(game, dt) {
    clearLostPods(game);
    updateSeeds(game, dt);
    updateLinks(game, dt);
  },

  move(game, e, dt, to) {
    if (e.type === 'blossom') moveBlossom(game, e, dt, to);
    else if (e.type === 'pollinator') movePollinator(game, e, dt, to);
    else if (e.type === 'pod') movePod(game, e, dt, to);
    else {
      e.vx = (to.dx / to.dist) * e.speed * to.slowMult;
      e.vy = (to.dy / to.dist) * e.speed * to.slowMult;
    }
  },

  killed(game, e, weaponId) {
    if (e.type === 'bud') dropSeed(game, e, weaponId);
    else if (e.type === 'blossom') calmBlossom(game, e);
    else if (e.isFinalBoss) clearHazards(game);
  },

  drawFloor(ctx, game) {
    for (const e of game.enemies) {
      if (e.type === 'blossom') drawBlossomFloor(ctx, e);
      else if (isHealing(e) && onScreen(game, e.x, e.y, -PULSE.radius)) drawHealRing(ctx, e);
    }
    for (const s of game.castState.seeds) drawSeedGround(ctx, s);
  },

  drawOver(ctx, game) {
    for (const e of game.enemies) if (e.type === 'blossom') drawBlossomOver(ctx, e);
    for (const b of game.enemyBullets) {
      if (b.petal === undefined) continue;
      const [step, angle] = turnStep(b.petal, 48);
      stamp(ctx, cachedSprite(`petal|${step}`, 21, (c) => paintPetal(c, angle)), b.x, b.y);
    }
    for (const link of game.castState.links) drawLink(ctx, link);
    for (const s of game.castState.seeds) drawSeedEdge(ctx, s);
  },
};
