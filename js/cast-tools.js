// ============================================================
// DORO SURVIVORS 2.0 — Helpers shared by the three map casts
// ============================================================

import { isDashing } from './bursts.js';

/** Is this spot on screen, at least `margin` units from the edge? */
export function onScreen(game, x, y, margin = 0) {
  return Math.abs(x - game.camX) <= game.width / 2 - margin
    && Math.abs(y - game.camY) <= game.height / 2 - margin;
}

/** Another boss is charging, or about to */
function rivalCharging(game, boss) {
  return game.enemies.some((e) => e !== boss && e.isBoss
    && (e.telegraphTimer > 0 || e.chargeTimer > 0 || e.queen?.mode === 'aim' || e.queen?.mode === 'dash'));
}

/**
 * Big floor attacks take turns, so there is always somewhere to stand.
 * Ask before the warning starts; `seconds` covers the warning and the attack.
 */
export function claimFloor(game, seconds, boss = null) {
  if (game.time < game.floorBusyUntil || rivalCharging(game, boss)) return false;
  game.floorBusyUntil = game.time + seconds;
  return true;
}

/** For attacks whose length is not known: call every frame while they last */
export function holdFloor(game) {
  game.floorBusyUntil = Math.max(game.floorBusyUntil, game.time + 0.15);
}

/** Call when the attack is cut short (its boss died, or was stunned) */
export function releaseFloor(game) {
  game.floorBusyUntil = game.time;
}

/** Hazards hurt Doro like a touch does, so the orange dash runs through them */
export function hurtByHazard(game, damage) {
  if (!isDashing(game)) game._damagePlayer(damage);
}

/** Distance from a point to the segment a–b */
export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const k = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - dx * k, py - ay - dy * k);
}
