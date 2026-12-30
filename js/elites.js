// ============================================================
// DORO SURVIVORS 2.0 — Elites: an ordinary enemy with a crown and one trait
// ============================================================
// An elite is a common enemy with `e.elite` (its trait and state) and `e.steer` (its own way
// of moving). Traits that attack rest while a boss is alive, so nothing of theirs can add to
// a boss's attack; only guards and splitters arrive during those fights.

import { sound } from './audio.js';
import { onScreen, claimFloor, releaseFloor } from './cast-tools.js';
import { isDashing } from './bursts.js';
import { cachedSprite, stamp, drawEnemy, drawGlow, drawStar, paintEnemyShadow } from './sprites.js';

const TAU = Math.PI * 2;
const DARK = '#1a0f24';
const GOLD = '#ffd166';
const DANGER = '#ff2348'; // same as the casts: this will hurt you

const ARRIVE = { from: 50, every: 35, spread: 15, most: 2, mostEndless: 3 };

/** type: the common enemy underneath; hp, speed and damage multiply what it has at that minute */
const TRAITS = {
  guard: { type: 'shield', hp: 4.6, speed: 1.15, damage: 1.75, radius: 31, color: '#8fd3ff', nearBoss: true },
  splitter: { type: 'spider', hp: 16, speed: 0.85, damage: 2, radius: 29, color: '#5ff0b0', nearBoss: true },
  slime: { type: 'drone', hp: 32, speed: 1.55, damage: 2.4, radius: 27, color: '#c08bff' },
  lancer: { type: 'charger', hp: 13, speed: 0.65, damage: 2.2, radius: 27, color: '#ff8a3d' },
  herald: { type: 'artillery', hp: 7, speed: 1, damage: 1.6, radius: 29, color: '#ffe08a' },
};

const SHIELD = { half: 1.15, turn: 1, through: 0.2 };
// Falling from above, or already under its feet: the shield cannot be in the way
const OVER_THE_SHIELD = new Set(['beam', 'meteor', 'juice', 'burst']);
const SPLIT = { count: 4, radius: 13, hp: 0.8, fly: 0.75, speed: 190 };
const GOO = { every: 24, radius: 25, life: 5, max: 70, slow: 0.62 };
const LANCE = { rest: 2.4, reach: 380, aim: 0.85, time: 0.5, speed: 650, winded: 1.4 };
const STILL = 0.01;
const CRY = { every: 4.2, warn: 0.9, radius: 200, lasts: 2.6, faster: 1.4, top: 170 };
const REWARD = { chest: 0.5, gems: 8, levels: 0.4, coins: 4 };

export function createElites() {
  return {
    next: ARRIVE.from + Math.random() * 6,
    last: null, // never the same trait twice in a row
    alive: [],
    goo: [],
    births: [], // small ones on their way out of a splitter
    calm: false,
    slowed: false,
  };
}

// ==================== ARRIVAL ====================
/** A boss is attacking, or about to */
const bossAttacks = (game) => game.time < game.floorBusyUntil
  || game.enemies.some((e) => e.isBoss && (e.telegraphTimer > 0 || e.chargeTimer > 0));

function pickTrait(state) {
  const pool = Object.keys(TRAITS).filter((id) => id !== state.last && (!state.calm || TRAITS[id].nearBoss));
  return pool[Math.floor(Math.random() * pool.length)];
}

/** A full field must not keep elites out: the farthest plain enemy makes way */
function makeRoom(game) {
  if (game.enemyRoom > 0) return true;
  const p = game.player;
  let far = -1;
  let farD2 = 0;
  game.enemies.forEach((e, i) => {
    if (e.isBoss || e.isThief || e.own || e.elite || onScreen(game, e.x, e.y, -40)) return;
    const d2 = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d2 > farD2) { farD2 = d2; far = i; }
  });
  if (far === -1) return false;
  game.enemies.splice(far, 1);
  return true;
}

/** Also for tests: puts one elite at a place, or just outside the screen */
export function spawnElite(game, trait, x = null, y = null) {
  const def = TRAITS[trait];
  if (x === null) game._spawnEnemy(def.type);
  else game._spawnEnemyAt(def.type, x, y);
  const e = game.enemies[game.enemies.length - 1];
  // Harder levels already multiply every enemy; an elite's own extra on top shrinks there
  const { enemyHp, enemyDamage } = game.rules;
  e.hp = e.maxHp = Math.round((e.maxHp * def.hp) / Math.max(1, enemyHp) ** 0.7);
  e.speed *= def.speed;
  e.damage = Math.round(e.damage * (1 + (def.damage - 1) / Math.max(1, enemyDamage) ** 2));
  e.radius = def.radius;
  e.mass *= 5;
  e.ranged = false;
  e.noShadow = true; // painted fresh every frame: too few and too big to be worth cached pictures
  e.elite = {
    trait,
    mode: 'walk',
    timer: trait === 'lancer' ? 1.2 : CRY.every * 0.6,
    facing: Math.atan2(game.player.y - e.y, game.player.x - e.x),
    lane: null, // the marked way of a lancer's dash
    claim: 0,
    dropped: null, // where the last goo fell
    sparks: 0,
    flash: 0, // when it last turned white
  };
  e.steer = STEER[trait];
  return e;
}

function updateArrivals(game, state) {
  if (game.time < state.next) return;
  const most = game.endless ? ARRIVE.mostEndless : ARRIVE.most;
  if (state.alive.length >= most || game.victoryDelay > 0 || game.enemies.some((e) => e.queen) || bossAttacks(game)) return;
  if (!makeRoom(game)) return;
  state.next = game.time + ARRIVE.every + Math.random() * ARRIVE.spread;
  const trait = pickTrait(state);
  state.last = trait;
  state.alive.push(spawnElite(game, trait));
  sound.playEliteArrival();
  // The first of each kind brings a hint how to beat it
  const seen = `elite_${trait}`;
  if (game.eventsTriggered.has(seen)) return;
  game.eventsTriggered.add(seen);
  game.cb.onBanner?.(seen, 'pink');
}

/** Once a frame, before enemies move */
export function updateElites(game, dt) {
  const state = game.elites;
  state.alive = game.enemies.filter((e) => e.elite);
  state.calm = game.dyingBosses.length > 0 || game.victoryDelay > 0 || game.enemies.some((e) => e.isBoss);
  for (const e of state.alive) calmFlash(game, e);
  // Its dash was called off: a boss came, or it froze (its timers stand still then)
  for (const e of state.alive) if (e.elite.lane && (state.calm || e.freezeTimer > 0)) endDash(game, e, 'walk', LANCE.rest);
  updateArrivals(game, state);
  updateBirths(game, state);
  updateGoo(game, state, dt);
}

/** Big and always under fire: without pauses it would stay white and its look would be lost */
function calmFlash(game, e) {
  const since = game.time - e.elite.flash;
  if (since > 0.4 && e.hitFlash > 0) e.elite.flash = game.time;
  else if (since > 0.08) e.hitFlash = 0;
}

// ==================== MOVING ====================
function walk(e, { dx, dy, dist, slowMult }) {
  e.vx = (dx / dist) * e.speed * slowMult;
  e.vy = (dy / dist) * e.speed * slowMult;
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

const STEER = {
  splitter: (game, e, dt, to) => walk(e, to),

  guard(game, e, dt, to) {
    const own = e.elite;
    const off = wrap(Math.atan2(to.dy, to.dx) - own.facing);
    const step = SHIELD.turn * dt;
    own.facing += Math.max(-step, Math.min(step, off));
    own.sparks = Math.max(0, own.sparks - dt);
    walk(e, to);
  },

  /** Weaves, so its trail becomes a wall instead of a line */
  slime(game, e, dt, to) {
    const { dx, dy, dist, slowMult } = to;
    const a = Math.atan2(dy, dx) + Math.sin(game.time * 1.7 + e.seed) * 0.95;
    e.vx = Math.cos(a) * e.speed * slowMult;
    e.vy = Math.sin(a) * e.speed * slowMult;
    dropGoo(game, e, dist);
  },

  lancer(game, e, dt, to) {
    const own = e.elite;
    if (own.mode === 'walk') {
      walk(e, to);
      if (game.elites.calm) return;
      own.timer -= dt;
      if (own.timer <= 0 && to.dist < LANCE.reach && onScreen(game, e.x, e.y, 30)) startAim(game, e, to);
      return;
    }
    own.timer -= dt;
    // Stands still, but keeps the direction: its picture turns with it
    const v = Math.hypot(e.vx, e.vy) || 1;
    e.vx = (own.lane?.c ?? e.vx / v) * STILL;
    e.vy = (own.lane?.s ?? e.vy / v) * STILL;
    if (own.mode === 'aim' && own.timer <= 0) {
      own.mode = 'dash';
      own.timer = LANCE.time;
      sound.playExplosion(false);
    }
    if (own.mode === 'dash') {
      e.vx = own.lane.c * LANCE.speed;
      e.vy = own.lane.s * LANCE.speed;
      if (own.timer <= 0) endDash(game, e, 'winded', LANCE.winded);
    } else if (own.mode === 'winded' && own.timer <= 0) {
      own.mode = 'walk';
      own.timer = LANCE.rest;
    }
  },

  herald(game, e, dt, to) {
    const own = e.elite;
    walk(e, to);
    if (own.timer <= CRY.warn) {
      e.vx = 0;
      e.vy = 0;
    }
    // Rests during boss fights; a cry nobody can see would not be fair either
    if (game.elites.calm || (own.timer <= CRY.warn && !onScreen(game, e.x, e.y))) {
      own.timer = Math.max(own.timer, CRY.warn + 0.4);
      return;
    }
    own.timer -= dt;
    if (own.timer > 0) return;
    own.timer = CRY.every;
    for (const o of game.enemies) {
      if (o.isBoss || o.isThief || o.own || o.steer || Math.hypot(o.x - e.x, o.y - e.y) > CRY.radius) continue;
      o.rushUntil = game.time + CRY.lasts;
    }
    game.effects.ring(e.x, e.y, CRY.radius, TRAITS.herald.color, 0.45, 9);
    sound.playNova();
  },
};

/** Speed of a plain enemy after a herald's cry; never faster than Doro */
export function rushSpeed(game, e) {
  if (!(e.rushUntil > game.time) || game.elites.calm) return 1;
  return Math.max(1, Math.min(CRY.faster, (CRY.top * game.rules.moveSpeed) / e.speed));
}

// ==================== LANCER ====================
function startAim(game, e, { dx, dy, dist }) {
  if (!claimFloor(game, LANCE.aim + LANCE.time)) {
    e.elite.timer = 0.4;
    return;
  }
  Object.assign(e.elite, {
    mode: 'aim',
    timer: LANCE.aim,
    claim: game.floorBusyUntil,
    lane: { x: e.x, y: e.y, c: dx / dist, s: dy / dist, length: LANCE.speed * LANCE.time, half: e.radius + 2 },
  });
  e.ownTravel = true; // the crowd must not push it off the marked lane
  sound.playLanceWarning();
}

function endDash(game, e, mode, timer) {
  if (game.floorBusyUntil === e.elite.claim) releaseFloor(game);
  Object.assign(e.elite, { mode, timer, lane: null });
  e.ownTravel = false;
}

// ==================== GOO ====================
function dropGoo(game, e, dist) {
  const { goo, calm } = game.elites;
  const last = e.elite.dropped;
  if (calm || dist > 700 || (last && Math.hypot(e.x - last.x, e.y - last.y) < GOO.every)) return;
  if (goo.length >= GOO.max) goo.shift();
  e.elite.dropped = { x: e.x, y: e.y };
  goo.push({ x: e.x, y: e.y + e.radius * 0.5, life: GOO.life, look: Math.floor(Math.random() * 4) });
}

function updateGoo(game, state, dt) {
  const { goo } = state;
  const p = game.player;
  // Dries at once when its maker is gone or a boss is here
  const pace = !state.calm && state.alive.some((e) => e.elite.trait === 'slime') ? 1 : 6;
  state.slowed = false;
  for (let i = goo.length - 1; i >= 0; i--) {
    const spot = goo[i];
    spot.life -= dt * pace;
    if (spot.life <= 0) goo.splice(i, 1);
    else if (pace === 1 && Math.hypot(spot.x - p.x, spot.y - p.y - 12) < GOO.radius + 4) state.slowed = !isDashing(game);
  }
}

/** What Doro's speed is multiplied with */
export const gooSpeed = (game) => (game.elites.slowed ? GOO.slow : 1);

// ==================== BEING HIT ====================
/** angle: the way the hit pushes, or no knockback when it has no direction */
export function eliteDamage(game, e, damage, weaponId, knockback, angle) {
  const own = e.elite;
  if (own.trait !== 'guard' || knockback <= 0 || OVER_THE_SHIELD.has(weaponId)) return damage;
  if (Math.abs(wrap(angle + Math.PI - own.facing)) > SHIELD.half) return damage;
  own.sparks = 0.12;
  return Math.ceil(damage * SHIELD.through);
}

/** hit is missing when a bomb or a revive cleared the screen; nothing splits off then */
export function eliteKilled(game, e, hit) {
  if (e.elite.lane) endDash(game, e, 'walk', 0);
  game.elites.alive = game.elites.alive.filter((o) => o !== e);
  if (e.elite.trait === 'splitter' && hit?.weaponId) {
    const turn = Math.random() * TAU;
    for (let i = 0; i < SPLIT.count; i++) game.elites.births.push({ x: e.x, y: e.y, angle: turn + (i / SPLIT.count) * TAU });
  }

  const { color } = TRAITS[e.elite.trait];
  game._gainCoins(REWARD.coins * (game.feverTimer > 0 ? 2 : 1));
  game._freezeFrame(0.05);
  game.effects.blast(e.x, e.y, e.radius * 2.6, GOLD, 0.4);
  game.effects.ring(e.x, e.y, e.radius * 4, color, 0.5, 9);
  game._burstParticles(e.x, e.y, 16, 120, 5, 0.6, [GOLD, color, '#ffffff']);
  sound.playExplosion(false);

  if (Math.random() < REWARD.chest) {
    game._spawnGem(e.x, e.y + 26, e.xp);
    game.pickups.push({ kind: 'chest', x: e.x, y: e.y, bob: 0 });
    return;
  }
  // Worth almost half a level at any time of the run
  const value = Math.max(e.xp, Math.round((game.player.xpToNext * REWARD.levels) / REWARD.gems));
  for (let i = 0; i < REWARD.gems; i++) {
    const a = (i / REWARD.gems) * TAU;
    game._spawnGem(e.x + Math.cos(a) * 34, e.y + Math.sin(a) * 34, value);
  }
}

/** Small ones fly out first and cannot hurt until they land */
function updateBirths(game, state) {
  for (const { x, y, angle } of state.births.splice(0)) {
    if (game.enemyRoom < 1) return;
    game._spawnEnemyAt('spider', x, y);
    const e = game.enemies[game.enemies.length - 1];
    e.hp = e.maxHp = Math.max(1, Math.round(e.maxHp * SPLIT.hp));
    e.radius = SPLIT.radius;
    e.xp = 3;
    e.harmless = true;
    e.fly = { left: SPLIT.fly, c: Math.cos(angle), s: Math.sin(angle) };
    e.steer = flyOut;
  }
}

function flyOut(game, e, dt) {
  e.fly.left -= dt;
  const speed = SPLIT.speed * Math.max(0, e.fly.left / SPLIT.fly);
  e.vx = e.fly.c * speed;
  e.vy = e.fly.s * speed;
  if (e.fly.left > 0) return;
  e.harmless = false;
  e.fly = null;
  e.steer = null; // an ordinary enemy from here on
}

// ==================== PICTURES ====================
/** On the ground, below every enemy */
export function drawElitesFloor(ctx, game) {
  const { goo, alive } = game.elites;
  for (const spot of goo) {
    ctx.globalAlpha = Math.min(1, spot.life / 1.2) * 0.9;
    stamp(ctx, gooSprite(spot.look), spot.x, spot.y);
  }
  ctx.globalAlpha = 1;
  for (const e of alive) {
    if (e.hp <= 0 || !onScreen(game, e.x, e.y, -CRY.radius)) continue;
    if (e.elite.lane) drawLane(ctx, e.elite, e);
    if (e.elite.trait === 'herald') drawCryRing(ctx, e);
    drawAura(ctx, e, game.time);
  }
}

/** Above every enemy, below Doro */
export function drawElitesOver(ctx, game) {
  if (!game.elites.calm) {
    for (const e of game.enemies) if (e.rushUntil > game.time && onScreen(game, e.x, e.y, -20)) stamp(ctx, rushSprite(), e.x, e.y - e.radius - 9);
  }
  for (const e of game.enemies) if (e.fly) drawLanding(ctx, e);
  for (const e of game.elites.alive) {
    if (e.hp <= 0 || !onScreen(game, e.x, e.y, -80)) continue;
    drawGear(ctx, e, game.time);
    drawHealth(ctx, e);
  }
  if (game.elites.slowed) stamp(ctx, stuckSprite(), game.player.x, game.player.y + 14);
}

/** For the codex */
export function drawElitePortrait(ctx, e) {
  ctx.scale(0.7, 0.7);
  ctx.translate(0, e.radius * 0.2);
  drawAura(ctx, e, 0.4);
  drawEnemy(ctx, e, 0);
  drawGear(ctx, e, 0.4);
}

function drawAura(ctx, e, time) {
  const { color } = TRAITS[e.elite.trait];
  const r = e.radius * 1.55;
  ctx.save();
  ctx.translate(e.x, e.y);
  paintEnemyShadow(ctx, e.radius * 1.1);
  ctx.globalAlpha = 0.5;
  drawGlow(ctx, 0, 0, r * 1.5, color);
  ctx.globalAlpha = 1;
  // A slowly turning ring of spikes: no common enemy or danger circle looks like it
  ctx.rotate(time * 0.8);
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    ctx.moveTo(Math.cos(a - 0.12) * r, Math.sin(a - 0.12) * r);
    ctx.lineTo(Math.cos(a) * (r + 8), Math.sin(a) * (r + 8));
    ctx.lineTo(Math.cos(a + 0.12) * r, Math.sin(a + 0.12) * r);
  }
  ctx.fill();
  ctx.restore();
}

function drawGear(ctx, e, time) {
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.lineJoin = ctx.lineCap = 'round';
  GEAR[e.elite.trait](ctx, e, time);
  drawCrown(ctx, 0, -e.radius * 1.12, e.radius * 0.62);
  ctx.restore();
}

function drawCrown(ctx, x, y, w) {
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = DARK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.lineTo(x - w * 1.12, y - w * 0.95);
  ctx.lineTo(x - w * 0.5, y - w * 0.5);
  ctx.lineTo(x, y - w * 1.25);
  ctx.lineTo(x + w * 0.5, y - w * 0.5);
  ctx.lineTo(x + w * 1.12, y - w * 0.95);
  ctx.lineTo(x + w, y);
  ctx.closePath(); ctx.stroke(); ctx.fill();
  ctx.fillStyle = '#ff4d94';
  ctx.beginPath(); ctx.arc(x, y - w * 0.32, w * 0.17, 0, TAU); ctx.fill();
}

function drawHealth(ctx, e) {
  const w = e.radius * 2.3;
  const y = e.y + e.radius * 1.15 + 6;
  ctx.fillStyle = DARK;
  ctx.fillRect(e.x - w / 2 - 2, y - 2, w + 4, 9);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(e.x - w / 2 - 2, y - 2, w + 4, 9);
  ctx.fillStyle = '#ff3864';
  ctx.fillRect(e.x - w / 2, y, w * Math.max(0, e.hp / e.maxHp), 5);
}

const GEAR = {
  /** A thick curved plate in front, a bare glowing core behind */
  guard(ctx, e, time) {
    const { facing, sparks } = e.elite;
    const r = e.radius;
    ctx.save();
    ctx.rotate(facing);
    drawGlow(ctx, -r * 0.95, 0, r * (0.62 + Math.sin(time * 6) * 0.08), '#ff9f1c');
    ctx.fillStyle = '#ffe3b0';
    ctx.beginPath(); ctx.arc(-r * 0.95, 0, r * 0.2, 0, TAU); ctx.fill();
    for (const [width, color] of [[14, DARK], [9.5, sparks > 0 ? '#ffffff' : TRAITS.guard.color], [2.5, '#ffffff']]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.36, -SHIELD.half, SHIELD.half); ctx.stroke();
    }
    ctx.fillStyle = DARK; // rivets
    for (const a of [-0.9, -0.45, 0.45, 0.9]) {
      ctx.beginPath(); ctx.arc(Math.cos(a) * r * 1.36, Math.sin(a) * r * 1.36, 2.6, 0, TAU); ctx.fill();
    }
    ctx.restore();
  },

  /** Cracked down the middle, with the small ones already circling it */
  splitter(ctx, e, time) {
    const r = e.radius;
    ctx.strokeStyle = '#eafff5';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-r * 0.1, -r * 0.62);
    ctx.lineTo(r * 0.14, -r * 0.25); ctx.lineTo(-r * 0.14, r * 0.1); ctx.lineTo(r * 0.08, r * 0.62);
    ctx.moveTo(-r * 0.8, r * 0.12);
    ctx.lineTo(-r * 0.4, -r * 0.06); ctx.lineTo(-r * 0.1, r * 0.08); ctx.lineTo(r * 0.35, -r * 0.1); ctx.lineTo(r * 0.8, r * 0.06);
    ctx.stroke();
    for (let i = 0; i < SPLIT.count; i++) {
      const a = time * 1.5 + (i / SPLIT.count) * TAU;
      const x = Math.cos(a) * r * 1.55;
      const y = Math.sin(a) * r * 1.55;
      ctx.fillStyle = DARK;
      ctx.strokeStyle = TRAITS.splitter.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const s of [-1, 1]) {
        ctx.moveTo(x + s * 4, y - 2); ctx.lineTo(x + s * 11, y - 6);
        ctx.moveTo(x + s * 4, y + 2); ctx.lineTo(x + s * 11, y + 6);
      }
      ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 6.5, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff1744';
      ctx.beginPath(); ctx.arc(x, y, 2.4, 0, TAU); ctx.fill();
    }
  },

  /** Goo runs down its sides and drips */
  slime(ctx, e, time) {
    const r = e.radius;
    ctx.fillStyle = TRAITS.slime.color;
    ctx.strokeStyle = DARK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.98, Math.PI * 1.08, Math.PI * 1.92);
    let x = r * 0.93;
    for (let i = 0; i < 5; i++) { // drops of changing length along the lower edge
      const next = x - r * 0.372;
      const long = r * (0.32 + 0.2 * Math.sin(time * 3 + i * 2.1)) * (i % 2 ? 1.5 : 0.8);
      ctx.bezierCurveTo(x, long, next, long, next, -r * 0.24);
      x = next;
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f0e2ff';
    ctx.beginPath(); ctx.ellipse(-r * 0.4, -r * 0.62, r * 0.2, r * 0.1, -0.6, 0, TAU); ctx.fill();
  },

  /** A long lance: along its way, or raised while it catches its breath */
  lancer(ctx, e, time) {
    const { mode, lane } = e.elite;
    const r = e.radius;
    ctx.save();
    ctx.rotate(lane ? Math.atan2(lane.s, lane.c) : Math.atan2(e.vy, e.vx || 1));
    if (mode === 'aim') ctx.translate(-r * 0.25 + Math.sin(time * 60) * 1.5, 0);
    if (mode !== 'winded') {
      ctx.fillStyle = '#fff1df';
      ctx.strokeStyle = DARK;
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(r * 2.2, 0); ctx.lineTo(r * 0.75, -r * 0.3); ctx.lineTo(r * 0.75, r * 0.3); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = TRAITS.lancer.color;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(r * 0.75, -r * 0.5); ctx.lineTo(r * 0.75, r * 0.5); ctx.stroke();
    }
    ctx.restore();
    if (mode !== 'winded') return;
    ctx.fillStyle = '#ffffff'; // dizzy: a safe moment to hit it
    ctx.strokeStyle = DARK;
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const a = time * 5 + (i / 3) * TAU;
      drawStar(ctx, Math.cos(a) * r * 1.05, -r * 2.15 + Math.sin(a) * r * 0.25, 5, 8, 3.6);
      ctx.stroke(); ctx.fill();
    }
  },

  /** A tall flag on its back, raised for the cry */
  herald(ctx, e, time) {
    const r = e.radius;
    const crying = e.elite.timer <= CRY.warn;
    const top = -r * (crying ? 2.7 : 2.2);
    const wave = Math.sin(time * (crying ? 16 : 5)) * r * 0.12;
    ctx.strokeStyle = DARK;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(r * 0.75, r * 0.5); ctx.lineTo(r * 0.75, top); ctx.stroke();
    ctx.strokeStyle = '#e8d9c0';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#e63950';
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r * 0.75, top);
    ctx.quadraticCurveTo(r * 1.4, top - wave, r * 2.1, top + wave);
    ctx.lineTo(r * 1.75, top + r * 0.45 + wave);
    ctx.lineTo(r * 2.1, top + r * 0.9 + wave);
    ctx.quadraticCurveTo(r * 1.4, top + r * 0.9 - wave, r * 0.75, top + r * 0.9);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; // two arrows: faster
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (const x of [r * 1, r * 1.3]) {
      ctx.moveTo(x, top + r * 0.22); ctx.lineTo(x + r * 0.22, top + r * 0.45); ctx.lineTo(x, top + r * 0.68);
    }
    ctx.stroke();
  },
};

/** Red like every danger zone, filling up until the dash comes; arrows show the way */
function drawLane(ctx, { lane, mode, timer }) {
  const k = mode === 'aim' ? 1 - timer / LANCE.aim : 1;
  ctx.save();
  ctx.translate(lane.x, lane.y);
  ctx.transform(lane.c, lane.s, -lane.s, lane.c, 0, 0);
  ctx.fillStyle = 'rgba(255, 35, 72, 0.17)';
  ctx.fillRect(0, -lane.half, lane.length + lane.half, lane.half * 2);
  ctx.fillStyle = 'rgba(255, 35, 72, 0.28)';
  ctx.fillRect(0, -lane.half, (lane.length + lane.half) * Math.max(0, k), lane.half * 2);
  ctx.strokeStyle = k > 0.8 ? '#ffffff' : DANGER;
  ctx.lineWidth = 2.6;
  ctx.strokeRect(0, -lane.half, lane.length + lane.half, lane.half * 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let x = lane.half * 1.8; x < lane.length + lane.half * 0.6; x += 56) {
    ctx.moveTo(x, -lane.half * 0.45); ctx.lineTo(x + 14, 0); ctx.lineTo(x, lane.half * 0.45);
  }
  ctx.stroke();
  ctx.restore();
}

/** Dashed and golden, never mistaken for danger: how far the cry will reach */
function drawCryRing(ctx, e) {
  const { timer } = e.elite;
  ctx.strokeStyle = 'rgba(255, 224, 138, 0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 10]);
  ctx.beginPath(); ctx.arc(e.x, e.y, CRY.radius, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  if (timer > CRY.warn) return;
  const k = 1 - timer / CRY.warn;
  ctx.fillStyle = 'rgba(255, 224, 138, 0.13)';
  ctx.strokeStyle = 'rgba(255, 224, 138, 0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(e.x, e.y, Math.max(1, CRY.radius * k), 0, TAU); ctx.fill(); ctx.stroke();
}

function drawLanding(ctx, e) {
  ctx.strokeStyle = TRAITS.splitter.color;
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath(); ctx.arc(e.x, e.y, e.radius + 5 + 16 * (e.fly.left / SPLIT.fly), 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
}

function gooSprite(look) {
  return cachedSprite(`goo|${look}`, GOO.radius + 8, (c) => {
    c.fillStyle = 'rgba(150, 92, 235, 0.5)';
    c.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * TAU;
      const r = GOO.radius + Math.sin(a * 5 + look * 1.6) * 3 + Math.sin(a * 3 + look) * 2;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.82);
    }
    c.fill();
    c.strokeStyle = 'rgba(232, 214, 255, 0.85)'; // bubbles
    c.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const a = look * 2.3 + i * 2.2;
      c.beginPath(); c.arc(Math.cos(a) * 12, Math.sin(a) * 9, 2.4 + i, 0, TAU); c.stroke();
    }
  });
}

/** Two arrows over an enemy that was sped up */
function rushSprite() {
  return cachedSprite('rush', 11, (c) => {
    c.lineCap = c.lineJoin = 'round';
    for (const [w, color] of [[6, DARK], [2.8, '#ffe08a']]) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      for (const y of [1, -5]) { c.moveTo(-5, y + 4); c.lineTo(0, y); c.lineTo(5, y + 4); }
      c.stroke();
    }
  });
}

/** Around Doro's feet while she is stuck in goo */
function stuckSprite() {
  return cachedSprite('stuck', 34, (c) => {
    c.fillStyle = 'rgba(150, 92, 235, 0.75)';
    c.strokeStyle = '#efe2ff';
    c.lineWidth = 2;
    c.beginPath(); c.ellipse(0, 4, 27, 10, 0, 0, TAU); c.fill(); c.stroke();
    for (const x of [-22, 22]) { // arrows down: slower
      c.beginPath(); c.moveTo(x - 5, -10); c.lineTo(x, -5); c.lineTo(x + 5, -10); c.stroke();
    }
  });
}
