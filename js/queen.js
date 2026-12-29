// ============================================================
// DORO SURVIVORS 2.0 — Rapture Queen: a three-phase final boss
// ============================================================

import { sound } from './audio.js';

/** Share of HP at which phases 2 and 3 begin; the boss bar marks these too */
export const QUEEN_PHASE_AT = [0.6, 0.3];

const SHIFT_TIME = 1.2; // she cannot be hurt while changing phase
const BULLET_DAMAGE = 0.75;

const RING = { count: 14, speed: 225, every: 2.5 };

// Phase 2: a turning spiral, then a rest. Turn × distance is the space between
// neighbouring bullets, so it must stay wider than the player.
const SPIRAL = { arms: 3, every: 0.14, turn: 0.27, speed: 200, time: 2.6, rest: 1.7 };
const SUMMON = { every: 7, count: 5, maxAlive: 12, types: ['drone', 'spider', 'charger'] };

// Phase 3: dash, then rings with a wide opening that drifts a little each time
const DASH = { telegraph: 0.75, time: 0.6, speed: 3.4, rest: 0.45 };
const WAVES = { count: 22, volleys: 4, every: 0.5, speed: 235, opening: 1.0, drift: 0.24, rest: 0.9 };
const RAGE_SPEED = 1.25;

export function createQueenState() {
  return {
    phase: 1,
    shiftUntil: 0,
    mode: 'ring', // ring | spiral | aim | dash | waves
    timer: 1.4, // time left in this mode
    shotCd: 1.4,
    summonCd: 1.5,
    angle: Math.random() * Math.PI * 2,
    spin: 1,
    volleys: 0,
    dirX: 1,
    dirY: 0,
  };
}

export function isQueenShifting(game, e) {
  return game.time < e.queen.shiftUntil;
}

/** Damage she really takes: each phase ends exactly on its mark, so none is skipped */
export function limitQueenDamage(game, e, damage) {
  const q = e.queen;
  if (isQueenShifting(game, e)) return 0;
  const mark = q.phase <= QUEEN_PHASE_AT.length ? e.maxHp * QUEEN_PHASE_AT[q.phase - 1] : 0;
  if (mark === 0 || e.hp <= mark || e.hp - damage > mark) return damage;
  startPhase(game, e, q.phase + 1);
  return e.hp - mark;
}

function startPhase(game, e, phase) {
  const q = e.queen;
  q.phase = phase;
  q.shiftUntil = game.time + SHIFT_TIME;
  q.shotCd = 0;
  q.summonCd = 0.6;
  e.freezeTimer = 0;
  if (phase === 2) {
    q.mode = 'spiral';
    q.timer = SPIRAL.time;
  } else {
    aimDash(game, e);
  }

  // Clean slate: old bullets vanish as she erupts
  game.enemyBullets = [];
  const color = phase === 2 ? '#c77dff' : '#ff1744';
  game.effects.blast(e.x, e.y, e.radius * 3, color, 0.5);
  game.effects.ring(e.x, e.y, e.radius * 6, color, 0.8, 14);
  game.effects.ring(e.x, e.y, e.radius * 3.6, '#ffffff', 0.5, 7);
  game.shake = Math.max(game.shake, 15);
  game.slowMo = Math.max(game.slowMo, 0.7);
  game.zoomPunch = 1;
  game.screenFlash = 0.5;
  game.screenFlashColor = color;
  sound.playBossWarning();
  sound.playExplosion(true);
  game.cb.onBanner?.(phase === 2 ? 'queenPhase2' : 'queenPhase3', 'danger');
}

/** One step of movement and attacks. `room` is how many more enemies may exist */
export function updateQueen(game, e, dt, { dx, dy, dist, slowMult, room }) {
  const q = e.queen;
  if (isQueenShifting(game, e)) {
    e.vx = 0;
    e.vy = 0;
    return;
  }

  const speed = e.speed * slowMult * (q.phase === 3 ? RAGE_SPEED : 1);
  e.vx = (dx / dist) * speed;
  e.vy = (dy / dist) * speed;
  q.timer -= dt;
  q.shotCd -= dt;

  if (q.phase === 1) {
    if (q.shotCd <= 0) {
      q.shotCd = RING.every;
      fireRing(game, e, RING.count, game.time * 1.4, RING.speed);
    }
    return;
  }

  if (q.phase === 2) {
    updateSpiral(game, e);
    q.summonCd -= dt;
    if (q.summonCd <= 0) {
      q.summonCd = SUMMON.every;
      summonMinions(game, e, room);
    }
    return;
  }

  updateRage(game, e, speed);
}

function updateSpiral(game, e) {
  const q = e.queen;
  if (q.mode === 'spiral' && q.shotCd <= 0) {
    q.shotCd += SPIRAL.every;
    q.angle += SPIRAL.turn * q.spin;
    fireRing(game, e, SPIRAL.arms, q.angle, SPIRAL.speed);
  }
  if (q.timer > 0) return;
  if (q.mode === 'spiral') {
    q.mode = 'rest';
    q.timer = SPIRAL.rest;
  } else {
    q.mode = 'spiral';
    q.timer = SPIRAL.time;
    q.shotCd = 0;
    q.spin *= -1;
  }
}

function updateRage(game, e, speed) {
  const q = e.queen;
  if (q.mode === 'aim') {
    e.vx = 0;
    e.vy = 0;
    if (q.timer <= 0) {
      q.mode = 'dash';
      q.timer = DASH.time;
      sound.playExplosion(false);
    }
  } else if (q.mode === 'dash') {
    e.vx = q.dirX * speed * DASH.speed;
    e.vy = q.dirY * speed * DASH.speed;
    if (q.timer <= 0) {
      q.mode = 'waves';
      q.timer = DASH.rest + WAVES.volleys * WAVES.every + WAVES.rest;
      q.shotCd = DASH.rest;
      q.volleys = WAVES.volleys;
      q.spin = Math.random() < 0.5 ? -1 : 1;
      q.angle = null; // chosen when the first wave fires
    }
  } else {
    if (q.volleys > 0 && q.shotCd <= 0) {
      q.volleys -= 1;
      q.shotCd = WAVES.every;
      // The opening starts beside the player: a short step, not a sprint
      const p = game.player;
      if (q.angle === null) q.angle = Math.atan2(p.y - e.y, p.x - e.x) + q.spin * WAVES.opening * 0.45;
      fireRing(game, e, WAVES.count, q.angle + Math.PI / WAVES.count, WAVES.speed, q.angle, WAVES.opening);
      q.angle += q.spin * WAVES.drift;
    }
    if (q.timer <= 0) aimDash(game, e);
  }
}

function aimDash(game, e) {
  const q = e.queen;
  const dx = game.player.x - e.x;
  const dy = game.player.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  q.mode = 'aim';
  q.timer = DASH.telegraph;
  q.dirX = dx / d;
  q.dirY = dy / d;
}

/** Evenly spaced bullets, leaving out any inside the opening */
function fireRing(game, e, count, base, speed, openAt = 0, opening = 0) {
  for (let i = 0; i < count; i++) {
    const a = base + (i / count) * Math.PI * 2;
    const off = Math.atan2(Math.sin(a - openAt), Math.cos(a - openAt));
    if (Math.abs(off) < opening / 2) continue;
    game._spawnEnemyBullet(e.x, e.y, Math.cos(a) * speed, Math.sin(a) * speed, e.damage * BULLET_DAMAGE);
  }
}

function summonMinions(game, e, room) {
  const alive = game.enemies.filter((o) => o.summoned).length;
  const count = Math.min(SUMMON.count, SUMMON.maxAlive - alive, room);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + e.queen.angle;
    const x = e.x + Math.cos(a) * (e.radius + 45);
    const y = e.y + Math.sin(a) * (e.radius + 45);
    game._spawnEnemyAt(SUMMON.types[i % SUMMON.types.length], x, y);
    game.enemies[game.enemies.length - 1].summoned = true;
    game.effects.ring(x, y, 34, '#c77dff', 0.4, 5);
  }
}

/** How far the coming dash reaches, for the warning line */
export function queenDashLength(e) {
  return e.speed * RAGE_SPEED * DASH.speed * DASH.time;
}
