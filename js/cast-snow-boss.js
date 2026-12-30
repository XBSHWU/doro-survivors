// ============================================================
// DORO SURVIVORS 2.0 — Glacier Colossus, the boss of the Paradise Frostlands
// ============================================================

import { drawGlow } from './sprites.js';

const TAU = Math.PI * 2;
export const COLORS = {
  body: '#131c33', edge: '#bfe6ff', frost: '#d8f1ff', core: '#ff1e56', hot: '#ffd6e0',
  danger: '#ff2348', // solid edge: this will hurt you
};
const { core: CORE, hot: HOT } = COLORS;

export function line(ctx, pts, s = 1) {
  ctx.beginPath();
  for (const [x, y] of pts) ctx.lineTo(x * s, y * s);
  ctx.stroke();
}

export function poly(ctx, pts, s = 1) {
  ctx.beginPath();
  for (const [x, y] of pts) ctx.lineTo(x * s, y * s);
  ctx.closePath();
}

/** The red core every foe of this map carries */
export function paintHeart(ctx, x, y, r, glow) {
  drawGlow(ctx, x, y, r + glow, CORE);
  ctx.fillStyle = CORE;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.fillStyle = HOT;
  ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.42, 0, TAU); ctx.fill();
}
