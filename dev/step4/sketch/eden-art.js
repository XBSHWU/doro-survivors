// Concept art only: Eden map enemies "bud" and "pollinator", boss "rampant blossom".
// Painters draw around (0, 0) and stay inside the boxes the sprite cache already uses
// (enemy: r * 1.4 + 3, boss still picture: r * 2.2 + 8). Ground marks take world positions.
import { getGlowSprite } from './sprites.js';

const TAU = Math.PI * 2;
const BODY = '#27142f';
const BODY_LIGHT = '#43204d';
const PINK = '#ff5c9a';
const CORE = '#ff1e6e';
const HOT = '#ffe9f1';
const STEM = '#58c98a';
const HEAL = '#c4ff4d'; // enemy healing: yellower than the green XP gem, never used for danger
const DANGER = '#ff2348'; // solid edge + teeth = will hurt you (friendly targets are dashed)

const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (k) => Math.max(0, Math.min(1, k));

function glow(ctx, x, y, r, color) {
  ctx.drawImage(getGlowSprite(color), x - r, y - r, r * 2, r * 2);
}

function dot(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

/** A pointed petal from (0, 0) along +x */
function petalPath(ctx, len, wide) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.18, -wide * 1.1, len * 0.72, -wide * 1.05, len, 0);
  ctx.bezierCurveTo(len * 0.72, wide * 1.05, len * 0.18, wide * 1.1, 0, 0);
  ctx.closePath();
}

// ==================== ENEMY 1: BUD (radius 17) ====================
/** tilt: body sway; step: walk phase. A pointed bulb on two root feet, core seen through a slit */
export function paintBud(ctx, r, flash, { tilt = 0, step = 0 } = {}) {
  const line = flash ? '#ffffff' : PINK;
  ctx.lineJoin = ctx.lineCap = 'round';

  // Two stubby root feet, lifted in turn
  ctx.strokeStyle = flash ? '#ffffff' : STEM;
  ctx.lineWidth = r * 0.2;
  for (const s of [-1, 1]) {
    const lift = Math.max(0, Math.sin(step + (s > 0 ? Math.PI : 0))) * r * 0.22;
    ctx.beginPath();
    ctx.moveTo(s * r * 0.3, r * 0.6);
    ctx.lineTo(s * r * 0.5, r * 1.02 - lift);
    ctx.lineTo(s * r * 0.92, r * 1.08 - lift);
    ctx.stroke();
  }

  ctx.save();
  ctx.rotate(tilt);
  // Leaves at the base, spread like a collar
  ctx.fillStyle = flash ? '#ffffff' : '#1d3b31';
  ctx.strokeStyle = flash ? '#ffffff' : STEM;
  ctx.lineWidth = 1.7;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * r * 0.3, r * 0.62);
    ctx.scale(s, 1);
    ctx.rotate(-0.5);
    petalPath(ctx, r * 1.0, r * 0.3);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // Bulb: wide at the bottom, sharp at the top
  ctx.fillStyle = flash ? '#ffffff' : BODY;
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.24);
  ctx.bezierCurveTo(r * 0.3, -r * 0.72, r * 0.94, -r * 0.42, r * 0.8, r * 0.24);
  ctx.bezierCurveTo(r * 0.7, r * 0.86, -r * 0.7, r * 0.86, -r * 0.8, r * 0.24);
  ctx.bezierCurveTo(-r * 0.94, -r * 0.42, -r * 0.3, -r * 0.72, 0, -r * 1.24);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Two outer petals fold over the core and leave a slit
  if (!flash) {
    glow(ctx, 0, r * 0.08, r * 0.8, CORE);
    ctx.fillStyle = CORE;
    ctx.beginPath(); ctx.ellipse(0, r * 0.06, r * 0.23, r * 0.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = HOT;
    ctx.beginPath(); ctx.ellipse(0, r * 0.06, r * 0.09, r * 0.28, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = PINK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.2);
    ctx.bezierCurveTo(-r * 0.5, -r * 0.45, -r * 0.42, r * 0.3, -r * 0.1, r * 0.68);
    ctx.moveTo(0, -r * 1.2);
    ctx.bezierCurveTo(r * 0.5, -r * 0.45, r * 0.42, r * 0.3, r * 0.1, r * 0.68);
    ctx.stroke();
  }
  ctx.restore();
}

// ==================== ENEMY 2: POLLINATOR (radius 15) ====================
/** step: wing beat. Four swept wings around a thin body: the only wide, winged outline in the crowd */
export function paintPollinator(ctx, r, flash, { tilt = 0, step = 0 } = {}) {
  ctx.save();
  ctx.rotate(tilt);
  ctx.lineJoin = ctx.lineCap = 'round';
  const beat = 0.86 + Math.sin(step) * 0.14;

  for (const s of [-1, 1]) {
    ctx.save();
    ctx.scale(s * beat, 1);
    ctx.fillStyle = flash ? '#ffffff' : BODY;
    ctx.strokeStyle = flash ? '#ffffff' : PINK;
    ctx.lineWidth = 1.9;
    // Lower wing first, then the large upper one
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
    if (!flash) {
      ctx.strokeStyle = 'rgba(196, 255, 77, 0.75)';
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(r * 0.9, -r * 0.42, r * 0.2, 0, TAU); ctx.stroke();
    }
    // Feeler
    ctx.strokeStyle = flash ? '#ffffff' : PINK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(r * 0.08, -r * 0.6);
    ctx.quadraticCurveTo(r * 0.16, -r * 1.05, r * 0.46, -r * 1.24);
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = flash ? '#ffffff' : BODY_LIGHT;
  ctx.strokeStyle = flash ? '#ffffff' : PINK;
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(0, r * 0.12, r * 0.26, r * 0.86, 0, 0, TAU); ctx.fill(); ctx.stroke();
  if (!flash) {
    glow(ctx, 0, -r * 0.08, r * 0.8, HEAL);
    dot(ctx, 0, -r * 0.08, r * 0.25, HEAL);
    dot(ctx, 0, -r * 0.08, r * 0.11, '#ffffff');
  }
  ctx.restore();
}

// ==================== BOSS: RAMPANT BLOSSOM (radius 48) ====================
const PETALS = 9;

/** e.bloom = { open: 0..1, walk }; without it (shards of the dead boss) she is drawn open */
export function drawRampantBlossom(ctx, e, time, flash) {
  const r = e.radius;
  const open = clamp(e.bloom?.open ?? 1);
  const walk = e.bloom?.walk ?? time * 4;
  const rage = e.maxHp && e.hp < e.maxHp / 2;
  const line = flash ? '#ffffff' : (rage ? '#ff3b5c' : PINK);
  const dark = flash ? '#ffffff' : BODY;
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';

  // Six jointed root legs: knee up, claw down
  for (let i = 0; i < 6; i++) {
    const s = i < 3 ? -1 : 1;
    const n = i % 3;
    const lift = Math.max(0, Math.sin(walk + n * 2.1 + (s > 0 ? Math.PI : 0))) * r * 0.13 * (1 - open);
    const hip = [s * r * 0.3, r * (0.42 + n * 0.08)];
    const knee = [s * r * [1.34, 1.14, 0.62][n], r * [0.06, 0.52, 0.8][n] - lift * 1.4];
    const foot = [s * r * [1.86, 1.6, 0.92][n], r * [0.78, 1.2, 1.46][n] - lift];
    for (const [w, c] of [[0.23, flash ? '#ffffff' : STEM], [0.23 - 0.085, dark]]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = r * w;
      ctx.beginPath(); ctx.moveTo(...hip); ctx.lineTo(...knee); ctx.stroke();
      ctx.lineWidth = r * w * 0.8;
      ctx.beginPath(); ctx.moveTo(...knee); ctx.lineTo(...foot); ctx.stroke();
    }
    dot(ctx, knee[0], knee[1], r * 0.085, flash ? '#ffffff' : STEM);
  }

  const cy = lerp(r * 0.34, -r * 0.08, open); // the head rises as it opens
  const petal = (i, front) => {
    // Closed: all point up and overlap. Open: evenly round the core
    const off = (i > PETALS / 2 ? i - PETALS : i) / (PETALS / 2); // -1..1, so each side swings its own way
    const around = off * Math.PI - Math.PI / 2;
    const a = lerp(-Math.PI / 2 + off * 0.62, around, open);
    const len = r * lerp(front ? 1.34 : 1.5, 1.5, open);
    const wide = r * lerp(0.46, 0.36, open);
    const from = r * 0.24 * open;
    ctx.save();
    ctx.translate(Math.cos(around) * r * 0.42 * (1 - open), cy);
    ctx.rotate(a);
    ctx.translate(from, 0);
    ctx.fillStyle = flash ? '#ffffff' : (front ? '#341a3d' : BODY);
    ctx.strokeStyle = line;
    ctx.lineWidth = 3;
    petalPath(ctx, len - from, wide);
    ctx.fill(); ctx.stroke();
    if (!flash) {
      // Plate seam, launch slot and rivet: a machine, not a plant
      ctx.strokeStyle = 'rgba(255, 92, 154, 0.5)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(len * 0.62, -wide * 0.62); ctx.lineTo(len * 0.5, 0); ctx.lineTo(len * 0.62, wide * 0.62);
      ctx.stroke();
      ctx.strokeStyle = open > 0.6 ? HOT : 'rgba(255, 92, 154, 0.5)';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(len * 0.6, 0); ctx.lineTo(len * 0.73, 0); ctx.stroke();
    }
    ctx.restore();
  };

  const order = [...Array(PETALS).keys()].sort((a, b) => Math.sin((a / PETALS) * TAU - Math.PI / 2) - Math.sin((b / PETALS) * TAU - Math.PI / 2));
  for (const i of order.slice(0, 5)) petal(i, false);

  const core = () => {
    ctx.fillStyle = dark;
    ctx.strokeStyle = flash ? '#ffffff' : STEM;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, cy, r * 0.48, 0, TAU); ctx.fill(); ctx.stroke();
    if (flash) return;
    const pulse = 1 + Math.sin(time * 6) * 0.05;
    glow(ctx, 0, cy, r * 0.95 * pulse, CORE);
    dot(ctx, 0, cy, r * 0.3 * pulse, CORE);
    dot(ctx, 0, cy, r * 0.15, HOT);
    // Stamens double as aiming lamps
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + time * 0.6;
      dot(ctx, Math.cos(a) * r * 0.39, cy + Math.sin(a) * r * 0.39, r * 0.042, HEAL);
    }
  };
  if (open < 0.5) {
    if (!flash) glow(ctx, 0, cy - r * 0.1, r * 0.72, CORE);
    if (open > 0.2) core();
  }
  for (const i of order.slice(5)) petal(i, true);
  if (open >= 0.5) core();

  if (open < 0.5) {
    // Clamp collar that holds the closed petals
    ctx.fillStyle = flash ? '#ffffff' : '#1d3b31';
    ctx.strokeStyle = flash ? '#ffffff' : STEM;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, r * 0.32);
    for (const [x, y] of [[-0.36, 0.1], [-0.18, 0.4], [0, 0.06], [0.18, 0.4], [0.36, 0.1], [0.62, 0.32], [0.4, 0.74], [-0.4, 0.74]]) ctx.lineTo(x * r, y * r);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    if (!flash) { glow(ctx, 0, r * 0.55, r * 0.26, CORE); dot(ctx, 0, r * 0.55, r * 0.075, HOT); }
  }
  ctx.restore();
}

// ==================== DANGER MARKS ====================
/**
 * Seed left by a bud. t: 0..1 of its one-second fuse.
 * layer 'ground' goes under the enemies, layer 'edge' over them, so a crowd cannot hide the circle.
 */
export function drawSeed(ctx, x, y, radius, t, layer = 'both') {
  ctx.save();
  ctx.translate(x, y);
  if (layer !== 'edge') {
    ctx.fillStyle = 'rgba(255, 35, 72, 0.17)';
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255, 35, 72, 0.3)'; // fills to the edge exactly when it bursts
    ctx.beginPath(); ctx.arc(0, 0, radius * t, 0, TAU); ctx.fill();
  }
  if (layer !== 'ground') {
    ctx.strokeStyle = ctx.fillStyle = t > 0.8 ? '#ffffff' : DANGER;
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, TAU); ctx.stroke();
    teeth(ctx, radius, 12, 7);
    // The seed swells and splits
    const s = 6 + t * 7;
    glow(ctx, 0, 0, s * 2.4, CORE);
    ctx.fillStyle = BODY;
    ctx.strokeStyle = PINK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.3);
    ctx.quadraticCurveTo(s * 1.3, 0, 0, s);
    ctx.quadraticCurveTo(-s * 1.3, 0, 0, -s * 1.3);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = HOT;
    ctx.lineWidth = 1 + t * 2.4;
    ctx.beginPath(); ctx.moveTo(0, -s * 0.7); ctx.lineTo(0, s * 0.45); ctx.stroke();
  }
  ctx.restore();
}

function teeth(ctx, radius, count, size) {
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU;
    const half = size * 0.62 / radius;
    ctx.moveTo(Math.cos(a - half) * radius, Math.sin(a - half) * radius);
    ctx.lineTo(Math.cos(a) * (radius - size), Math.sin(a) * (radius - size));
    ctx.lineTo(Math.cos(a + half) * radius, Math.sin(a + half) * radius);
  }
  ctx.fill();
}

/** k: 0..1 of the burst */
export function drawSeedBurst(ctx, x, y, radius, k) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = 1 - k * k * k;
  glow(ctx, 0, 0, radius * 0.95, CORE);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5 * (1 - k);
  ctx.beginPath(); ctx.arc(0, 0, radius * (0.6 + k * 0.4), 0, TAU); ctx.stroke();
  for (let i = 0; i < 10; i++) {
    ctx.save();
    ctx.rotate((i / 10) * TAU + k * 0.8);
    ctx.translate(radius * (0.2 + k * 0.42), 0);
    ctx.fillStyle = i % 2 ? '#ffffff' : '#ff6fa8';
    petalPath(ctx, radius * 0.36, radius * 0.11);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** Boss petal shot. Hit circle stays 7, like every enemy bullet; dark rim keeps it off decor petals */
export function paintPetalBullet(ctx, angle) {
  glow(ctx, 0, 0, 17, '#ff0a54');
  ctx.save();
  ctx.rotate(angle);
  ctx.translate(-11, 0);
  ctx.fillStyle = '#ff0a54';
  petalPath(ctx, 24, 7.6); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.translate(6, 0);
  ctx.fillStyle = HOT;
  petalPath(ctx, 11, 3); ctx.fill();
  ctx.restore();
}

/**
 * Where the coming volley goes: one short lane per petal group; the dark spaces are the safe gaps.
 * groups: [[from, to], ...] in radians; spin: which way the fan turns
 */
export function drawFanWarning(ctx, x, y, r, groups, spin) {
  ctx.save();
  ctx.translate(x, y);
  const near = r * 1.95;
  const far = r * 2.75;
  ctx.lineWidth = 2.6;
  for (const [a, b] of groups) {
    ctx.fillStyle = 'rgba(255, 35, 72, 0.3)';
    ctx.strokeStyle = DANGER;
    ctx.beginPath();
    ctx.arc(0, 0, far, a, b);
    ctx.arc(0, 0, near, b, a, true);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Arrowheads show the turn
    ctx.fillStyle = '#ffffff';
    const mid = (near + far) / 2;
    const n = Math.max(1, Math.round((b - a) / 0.2));
    for (let i = 0; i < n; i++) {
      ctx.save();
      ctx.rotate(lerp(a, b, (i + 0.5) / n));
      ctx.translate(mid, 0);
      ctx.scale(1, spin);
      ctx.beginPath(); ctx.moveTo(0, 7); ctx.lineTo(-7, -4); ctx.lineTo(0, -1); ctx.lineTo(7, -4); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

/** Root line. run: 0..1 how far the mound has travelled; burst: 0..1 how far the spikes are up */
export function drawRootLine(ctx, x, y, angle, from, to, half, run, burst = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const len = to - from;
  ctx.fillStyle = 'rgba(255, 35, 72, 0.17)';
  ctx.fillRect(from, -half, len, half * 2);
  ctx.fillStyle = 'rgba(255, 35, 72, 0.3)';
  ctx.fillRect(from, -half, len * run, half * 2);
  ctx.strokeStyle = DANGER;
  ctx.lineWidth = 2.6;
  ctx.strokeRect(from, -half, len, half * 2);
  ctx.fillStyle = DANGER;
  for (let d = from + 14; d < to - 6; d += 28) {
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(d - 5, s * half); ctx.lineTo(d + 5, s * half); ctx.lineTo(d + 3, s * (half - 8)); ctx.closePath(); ctx.fill();
    }
  }
  // The root under the ground: a cracked, wavy ridge up to where it has got to
  const head = from + len * run;
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [w, c] of [[11, '#0d0716'], [6, STEM], [2.4, BODY]]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    for (let d = from; d <= head; d += 6) {
      const wy = Math.sin(d * 0.075) * 6;
      if (d === from) ctx.moveTo(d, wy); else ctx.lineTo(d, wy);
    }
    ctx.stroke();
  }
  if (burst <= 0) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(head + 13, 0); ctx.lineTo(head - 4, -9); ctx.lineTo(head + 1, 0); ctx.lineTo(head - 4, 9); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  if (burst <= 0) return;
  // Spikes stand upright on screen whatever way the line runs; far ones first
  const spots = [];
  for (let d = from + 14; d < to - 4; d += 27) {
    const n = spots.length;
    const side = (n % 2 ? 1 : -1) * half * 0.36;
    spots.push([x + Math.cos(angle) * d - Math.sin(angle) * side, y + Math.sin(angle) * d + Math.cos(angle) * side, n]);
  }
  spots.sort((a, b) => a[1] - b[1]);
  ctx.save();
  ctx.lineJoin = 'round';
  for (const [sx, sy, n] of spots) {
    const h = (38 + (n % 3) * 9) * burst;
    const lean = (n % 2 ? 1 : -1) * 8;
    ctx.fillStyle = 'rgba(13, 7, 22, 0.85)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 2, 14, 6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = BODY;
    ctx.strokeStyle = PINK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(sx - 9, sy + 3);
    ctx.quadraticCurveTo(sx - 7, sy - h * 0.6, sx + lean, sy - h);
    ctx.quadraticCurveTo(sx + 6, sy - h * 0.45, sx + 9, sy + 3);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = HOT;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(sx + lean * 0.35, sy - h * 0.62); ctx.lineTo(sx + lean * 0.9, sy - h * 0.92); ctx.stroke();
  }
  ctx.restore();
}

/** Seed pod thrown below half health. hatch: 0..1; the shell cracks and the outer arc runs out */
export function paintPod(ctx, r, flash, hatch = 0) {
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = flash ? '#ffffff' : STEM;
  ctx.lineWidth = 2.4;
  for (const a of [0.35, 1.1, 2.04, 2.8]) {
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.6); ctx.lineTo(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.02); ctx.stroke();
  }
  ctx.fillStyle = flash ? '#ffffff' : BODY;
  ctx.strokeStyle = flash ? '#ffffff' : PINK;
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(0, 0, r * 1.02, r * 0.8, 0, 0, TAU); ctx.fill(); ctx.stroke();
  if (flash) return;
  glow(ctx, 0, 0, r * 0.95, CORE);
  ctx.strokeStyle = HOT;
  ctx.lineWidth = 1.4 + hatch * 1.6;
  ctx.beginPath();
  ctx.moveTo(-r * 0.66, -r * 0.06); ctx.lineTo(-r * 0.34, r * 0.18); ctx.lineTo(-r * 0.06, -r * 0.2); ctx.lineTo(r * 0.26, r * 0.16); ctx.lineTo(r * 0.64, -r * 0.1);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(0, 0, r * 1.55, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - hatch)); ctx.stroke();
}

// ==================== HEALING ====================
/** The pollinator's reach. k: 0..1 until its next pulse; the thin inner ring closes in as it charges */
export function drawHealRing(ctx, x, y, radius, k) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(170, 255, 60, 0.1)';
  ctx.strokeStyle = 'rgba(196, 255, 77, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  // Scalloped edge: a flower outline, so it can never be read as a danger circle
  const lobes = 14;
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * TAU;
    const b = ((i + 1) / lobes) * TAU;
    const m = (a + b) / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * radius, Math.sin(a) * radius);
    ctx.quadraticCurveTo(Math.cos(m) * radius * 1.12, Math.sin(m) * radius * 1.12, Math.cos(b) * radius, Math.sin(b) * radius);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.globalAlpha = 0.25 + k * 0.4;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, radius * (1 - k * 0.8), 0, TAU); ctx.stroke();
  ctx.restore();
}

/** Link from healer to the healed, with a plus above the target. k: 0..1 of the pulse */
export function drawHealLink(ctx, x0, y0, x1, y1, r1, k = 0.5) {
  ctx.save();
  ctx.strokeStyle = HEAL;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  ctx.setLineDash([1, 7]);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - 16, x1, y1 - r1 * 0.5);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  const py = y1 - r1 - 13 - k * 6;
  for (const [w, c] of [[7.5, '#14210a'], [3.6, HEAL]]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x1 - 5, py); ctx.lineTo(x1 + 5, py); ctx.moveTo(x1, py - 5); ctx.lineTo(x1, py + 5); ctx.stroke();
  }
  ctx.restore();
}
